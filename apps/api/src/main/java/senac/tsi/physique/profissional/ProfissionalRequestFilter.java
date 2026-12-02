package senac.tsi.physique.profissional;

import io.github.bucket4j.TimeMeter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import senac.tsi.physique.exceptions.ApiErrorWriter;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 5)
public class ProfissionalRequestFilter extends OncePerRequestFilter {
    private record Window(long start, int count) {}
    private final Map<String, Window> windows = new HashMap<>();
    private final TimeMeter time;
    private final AutenticacaoMobile mobile;
    public ProfissionalRequestFilter(TimeMeter time, AutenticacaoMobile mobile) { this.time = time; this.mobile=mobile; }
    private synchronized boolean allowed(String key, int limit) {
        long now = time.currentTimeNanos(), duration = TimeUnit.MINUTES.toNanos(1);
        var w = windows.get(key);
        if (w == null || now - w.start() >= duration) {
            if (windows.size() >= 10000) windows.entrySet().removeIf(e -> now - e.getValue().start() >= duration);
            if (windows.size() >= 10000 && w == null) return false;
            windows.put(key, new Window(now, 1)); return true;
        }
        if (w.count() >= limit) return false;
        windows.put(key, new Window(w.start(), w.count() + 1)); return true;
    }
    private synchronized long retryAfter(String key) {
        var window = windows.get(key);
        if (window == null) return 60;
        long remaining = TimeUnit.MINUTES.toNanos(1) - (time.currentTimeNanos() - window.start());
        return Math.max(1, (remaining + 999_999_999L) / 1_000_000_000L);
    }
    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
        // Match the decoded application path, as MVC does, including encoded characters/matrix parameters.
        String path = org.springframework.web.util.UrlPathHelper.defaultInstance.getPathWithinApplication(request);
        if (!path.startsWith("/profissional/")) { chain.doFilter(request, response); return; }
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("X-Content-Type-Options", "nosniff");
        // Use the actual peer address. Never trust arbitrary X-Forwarded-For headers.
        String peer = request.getRemoteAddr();
        String deniedKey = !allowed("all:" + peer, 120) ? "all:" + peer : null;
        if (deniedKey == null && request.getMethod().equals("POST") && (path.equals("/profissional/auth/login") || path.equals("/profissional/mobile/login")) && !allowed("login:" + peer, 10)) deniedKey = "login:" + peer;
        if (deniedKey != null) {
            response.setHeader("Retry-After", Long.toString(retryAfter(deniedKey)));
            ApiErrorWriter.write(request, response, 429, "Too Many Requests", "Muitas solicitações. Aguarde antes de tentar novamente."); return;
        }
        String auth=request.getHeader("Authorization");
        if (auth!=null && !path.equals("/profissional/mobile/login")) {
            try {
                if (!auth.startsWith("Bearer ") || auth.length()!=50) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.UNAUTHORIZED);
                String token=auth.substring(7);
                request.setAttribute(AutenticacaoMobile.ATOR,mobile.autenticar(token));
                request.setAttribute(AutenticacaoMobile.HASH,AutenticacaoMobile.hash(token));
            } catch (org.springframework.web.server.ResponseStatusException e) {
                ApiErrorWriter.write(request,response,401,"Unauthorized","Seu acesso de personal expirou. Entre novamente."); return;
            }
        }
        chain.doFilter(request, response);
    }
}
