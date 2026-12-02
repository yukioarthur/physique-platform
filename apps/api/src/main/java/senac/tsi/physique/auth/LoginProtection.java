package senac.tsi.physique.auth;

import io.github.bucket4j.TimeMeter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.function.Supplier;

/** Local-instance protection. No passwords or raw account identifiers are retained. */
@Service
public class LoginProtection {
    private static final long MINUTE = Duration.ofMinutes(1).toNanos();
    private static final long WINDOW = Duration.ofMinutes(15).toNanos();
    private static final int CAPACITY = 10_000;
    private record Peer(long start, int count) {}
    private static class Attempt {
        long start, blockedUntil;
        int failures;
        boolean inFlight;
        Attempt(long start) { this.start = start; }
    }
    private final Map<String, Peer> peers = new HashMap<>();
    private final Map<String, Attempt> attempts = new HashMap<>();
    private final byte[] salt = new byte[32];
    private final TimeMeter time;
    private final int peerLimit, failureLimit, cooldown;

    public LoginProtection(TimeMeter time,
            @Value("${physique.security.login.requests-per-minute:10}") int peerLimit,
            @Value("${physique.security.login.failure-threshold:5}") int failureLimit,
            @Value("${physique.security.login.cooldown-seconds:30}") int cooldown) {
        if (peerLimit < 1 || failureLimit < 1 || cooldown < 1 || cooldown > 900) throw new IllegalArgumentException("Invalid login protection configuration");
        this.time = time; this.peerLimit = peerLimit; this.failureLimit = failureLimit; this.cooldown = cooldown;
        new SecureRandom().nextBytes(salt);
    }

    public <T> T execute(String peer, String realm, String email, Supplier<T> authentication) {
        String key = identifier(peer, realm, email);
        Attempt attempt = admit(peer, key);
        try {
            T result = authentication.get();
            synchronized (this) { attempts.remove(key, attempt); }
            return result;
        } catch (ResponseStatusException error) {
            if (error.getStatusCode().value() == 401) {
                synchronized (this) {
                    attempt.failures++;
                    if (attempt.failures >= failureLimit) {
                        long seconds = Math.min(900L, (long) cooldown << Math.min(5, attempt.failures - failureLimit));
                        attempt.blockedUntil = time.currentTimeNanos() + Duration.ofSeconds(seconds).toNanos();
                        throw new LoginThrottledException(seconds);
                    }
                }
            }
            throw error;
        } finally {
            synchronized (this) { attempt.inFlight = false; }
        }
    }

    private synchronized Attempt admit(String peer, String key) {
        long now = time.currentTimeNanos();
        Peer window = peers.get(peer);
        Attempt current = attempts.get(key);
        if (peers.size() + attempts.size() >= CAPACITY) {
            peers.entrySet().removeIf(e -> now - e.getValue().start >= MINUTE);
            attempts.entrySet().removeIf(e -> !e.getValue().inFlight && now - e.getValue().start >= WINDOW);
            window = peers.get(peer); current = attempts.get(key);
            if (peers.size() + attempts.size() + (window == null ? 1 : 0) + (current == null ? 1 : 0) > CAPACITY) throw new LoginThrottledException(60);
        }
        if (window == null || now - window.start >= MINUTE) window = new Peer(now, 0);
        if (window.count >= peerLimit) throw new LoginThrottledException(seconds(window.start + MINUTE - now));
        peers.put(peer, new Peer(window.start, window.count + 1));
        if (current != null && current.inFlight) throw new LoginThrottledException(1);
        if (current == null || now - current.start >= WINDOW) {
            current = new Attempt(now); attempts.put(key, current);
        }
        if (current.blockedUntil > now) throw new LoginThrottledException(seconds(current.blockedUntil - now));
        current.inFlight = true;
        return current;
    }

    private long seconds(long nanos) { return Math.max(1, (nanos + 999_999_999L) / 1_000_000_000L); }
    private String identifier(String peer, String realm, String email) {
        try {
            var digest = MessageDigest.getInstance("SHA-256"); digest.update(salt);
            return HexFormat.of().formatHex(digest.digest((peer + "\0" + realm + "\0" + email.trim().toLowerCase(Locale.ROOT)).getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
}
