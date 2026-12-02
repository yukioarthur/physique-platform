package senac.tsi.physique.admin;

import jakarta.servlet.*;import jakarta.servlet.http.*;
import java.io.*;import java.nio.charset.StandardCharsets;import java.security.*;import java.util.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.Ordered;import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.server.ResponseStatusException;
import senac.tsi.physique.exceptions.ApiErrorWriter;

@Component @Order(Ordered.HIGHEST_PRECEDENCE+3)
@ConditionalOnProperty(name="physique.admin.enabled",havingValue="true")
public class AdminFilter extends OncePerRequestFilter {
    static final String PREFIX="/profissional/admin",ID="physique.admin.id",EPOCH="physique.admin.epoch",CSRF="physique.admin.csrf";
    private final AdminAuth auth;private final Map<String,long[]> windows=new HashMap<>();
    public AdminFilter(AdminAuth auth){this.auth=auth;}
    private synchronized boolean admit(String peer){
        long now=System.nanoTime(),minute=60_000_000_000L;
        if(windows.size()>=2048){windows.entrySet().removeIf(e->now-e.getValue()[0]>=minute);if(!windows.containsKey(peer)&&windows.size()>=2048)return false;}
        var w=windows.computeIfAbsent(peer,k->new long[]{now,0});if(now-w[0]>=minute){w[0]=now;w[1]=0;}return ++w[1]<=120;
    }
    static String csrf(HttpSession session){
        synchronized(session){if(!(session.getAttribute(CSRF) instanceof String)){byte[] bytes=new byte[32];new SecureRandom().nextBytes(bytes);session.setAttribute(CSRF,Base64.getUrlEncoder().withoutPadding().encodeToString(bytes));}
            return (String)session.getAttribute(CSRF);}
    }
    @Override protected void doFilterInternal(HttpServletRequest request,HttpServletResponse response,FilterChain chain)throws IOException,ServletException{
        String path=org.springframework.web.util.UrlPathHelper.defaultInstance.getPathWithinApplication(request);
        boolean write=!Set.of("GET","HEAD","OPTIONS").contains(request.getMethod());
        if(write&&path.matches("/(exercicios|musculos|grupos-musculares)(/.*)?")){
            ApiErrorWriter.write(request,response,410,"Gone","Use a fila administrativa para alterar a biblioteca");return;
        }
        if(!path.equals(PREFIX)&&!path.startsWith(PREFIX+"/")){chain.doFilter(request,response);return;}
        response.setHeader("Cache-Control","no-store");response.setHeader("X-Content-Type-Options","nosniff");
        if(request.getMethod().equals("OPTIONS")){chain.doFilter(request,response);return;}
        if(!admit(request.getRemoteAddr())){response.setHeader("Retry-After","60");ApiErrorWriter.write(request,response,429,"Too Many Requests","Aguarde antes de consultar novamente");return;}
        if(write){HttpSession s=request.getSession(false);String supplied=request.getHeader("X-CSRF-Token");Object expected=s==null?null:s.getAttribute(CSRF);
            if(!(expected instanceof String value)||supplied==null||supplied.length()>128||!MessageDigest.isEqual(value.getBytes(StandardCharsets.UTF_8),supplied.getBytes(StandardCharsets.UTF_8))){
                ApiErrorWriter.write(request,response,403,"Forbidden","Atualize a sessão antes de enviar");return;}}
        if(!(path.equals(PREFIX+"/sessao")&&request.getMethod().equals("GET"))&&!(path.equals(PREFIX+"/login")&&request.getMethod().equals("POST"))){
            try{var s=request.getSession(false);if(s==null||!(s.getAttribute(ID) instanceof Long id)||!(s.getAttribute(EPOCH) instanceof Long epoch))throw AdminAuth.denied();
                request.setAttribute(ID,auth.identity(id,epoch));
            }catch(ResponseStatusException e){ApiErrorWriter.write(request,response,401,"Unauthorized","Entre novamente na administração");return;}
        }
        chain.doFilter(request,response);
    }
}
