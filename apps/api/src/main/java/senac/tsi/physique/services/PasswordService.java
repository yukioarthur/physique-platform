package senac.tsi.physique.services;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;

/** Versioned PBKDF2 using the JDK provider; fits the existing varchar(120) column. */
@Service
public class PasswordService {
    private static final String PREFIX = "pbkdf2-sha256$";
    private static final int ITERATIONS = 600_000;
    private static final int SALT_BYTES = 16;
    private static final int HASH_BYTES = 32;
    private final SecureRandom random = new SecureRandom();
    private final boolean allowLegacyPasswords;

    public PasswordService(@Value("${physique.security.allow-legacy-passwords:false}") boolean allowLegacyPasswords) {
        this.allowLegacyPasswords = allowLegacyPasswords;
    }

    public String encode(String rawPassword) {
        if (rawPassword == null || rawPassword.isBlank()) {
            throw new IllegalArgumentException("A senha é obrigatória");
        }
        byte[] salt = new byte[SALT_BYTES];
        random.nextBytes(salt);
        var base64 = Base64.getEncoder().withoutPadding();
        return PREFIX + ITERATIONS + "$" + base64.encodeToString(salt) + "$"
                + base64.encodeToString(derive(rawPassword, salt));
    }

    public boolean isEncoded(String storedPassword) {
        return storedPassword != null && storedPassword.startsWith(PREFIX);
    }

    public boolean matches(String rawPassword, String storedPassword) {
        if (rawPassword == null || storedPassword == null) {
            return false;
        }
        if (!isEncoded(storedPassword)) {
            // Legacy plaintext is a temporary, explicit operator opt-in. Unknown encoded formats fail closed.
            return allowLegacyPasswords && !storedPassword.startsWith("{") && !storedPassword.startsWith("$")
                    && !storedPassword.startsWith("pbkdf2-")
                    && MessageDigest.isEqual(rawPassword.getBytes(StandardCharsets.UTF_8), storedPassword.getBytes(StandardCharsets.UTF_8));
        }
        try {
            String[] parts = storedPassword.split("\\$", -1);
            if (parts.length != 4 || !parts[1].equals(Integer.toString(ITERATIONS))) {
                return false;
            }
            byte[] salt = Base64.getDecoder().decode(parts[2]);
            byte[] expected = Base64.getDecoder().decode(parts[3]);
            return salt.length == SALT_BYTES && expected.length == HASH_BYTES
                    && MessageDigest.isEqual(derive(rawPassword, salt), expected);
        } catch (IllegalArgumentException invalidEncoding) {
            return false;
        }
    }

    private byte[] derive(String password, byte[] salt) {
        char[] chars = password.toCharArray();
        PBEKeySpec spec = new PBEKeySpec(chars, salt, ITERATIONS, HASH_BYTES * 8);
        Arrays.fill(chars, '\0');
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } catch (GeneralSecurityException unavailableAlgorithm) {
            throw new IllegalStateException("Password hashing is unavailable", unavailableAlgorithm);
        } finally {
            spec.clearPassword();
        }
    }
}
