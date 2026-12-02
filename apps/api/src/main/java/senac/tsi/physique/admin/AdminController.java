package senac.tsi.physique.admin;

import com.fasterxml.jackson.databind.*;
import jakarta.servlet.http.*;
import java.io.IOException;import java.util.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.*;import org.springframework.web.bind.annotation.*;import org.springframework.web.server.ResponseStatusException;
import senac.tsi.physique.auth.LoginProtection;

@RestController @RequestMapping("/profissional/admin")
@ConditionalOnProperty(name="physique.admin.enabled",havingValue="true")
public class AdminController {
    private final AdminAuth auth;private final AdminCatalog catalog;private final AdminLimits limits;private final ObjectMapper json;private final LoginProtection login;
    public AdminController(AdminAuth auth,AdminCatalog catalog,AdminLimits limits,ObjectMapper json,LoginProtection login){this.auth=auth;this.catalog=catalog;this.limits=limits;this.json=json;this.login=login;}
    private <T>T body(HttpServletRequest r,Class<T> type,int limit)throws IOException{
        if(r.getContentType()==null||!r.getContentType().toLowerCase(Locale.ROOT).startsWith("application/json"))throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,"Envie JSON");
        byte[] bytes=r.getInputStream().readNBytes(limit+1);if(bytes.length>limit)throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,"Corpo acima do limite");
        try{return json.readValue(bytes,type);}catch(Exception e){throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"JSON inválido");}
    }
    private long actor(HttpServletRequest r){return ((AdminAuth.Identity)r.getAttribute(AdminFilter.ID)).id();}
    @GetMapping("/sessao") public Map<String,Object> session(HttpServletRequest r){
        var session=r.getSession(true);AdminAuth.Identity identity=null;
        if(session.getAttribute(AdminFilter.ID) instanceof Long id&&session.getAttribute(AdminFilter.EPOCH) instanceof Long epoch)
            try{identity=auth.identity(id,epoch);}catch(ResponseStatusException e){session.removeAttribute(AdminFilter.ID);session.removeAttribute(AdminFilter.EPOCH);}
        var result=new LinkedHashMap<String,Object>();result.put("admin",identity==null?null:Map.of("id",identity.id(),"nome",identity.nome()));
        result.put("csrfToken",AdminFilter.csrf(session));if(identity!=null)result.put("limites",limits);return result;
    }
    public record Credentials(String email,String senha,String codigo){}
    @PostMapping("/login") public Map<String,Object> enter(HttpServletRequest r)throws IOException{
        var c=body(r,Credentials.class,2048);
        if(c==null||c.email()==null||c.email().length()>160||c.senha()==null||c.senha().length()>200||c.codigo()==null||c.codigo().length()!=6)throw AdminAuth.denied();
        var identity=login.execute(r.getRemoteAddr(),"admin",c.email(),()->auth.login(c.email(),c.senha(),c.codigo()));
        r.getSession().invalidate();var s=r.getSession(true);s.setMaxInactiveInterval(900);
        s.setAttribute(AdminFilter.ID,identity.id());s.setAttribute(AdminFilter.EPOCH,identity.versao());return session(r);
    }
    @PostMapping("/logout") @ResponseStatus(HttpStatus.NO_CONTENT) public void leave(HttpServletRequest r){r.getSession().invalidate();}
    @GetMapping("/catalogo") public Object list(@RequestParam(defaultValue="") String q,@RequestParam(defaultValue="TODOS") String estado,@RequestParam(defaultValue="0") int page){return catalog.list(q,estado,page);}
    @GetMapping("/classificacoes") public Object classes(){return catalog.classifications();}
    public record Csv(String csv){}
    @PostMapping("/previa") public Object preview(HttpServletRequest r)throws IOException{var csv=body(r,Csv.class,limits.bytes());if(csv==null)throw new ResponseStatusException(HttpStatus.BAD_REQUEST);return catalog.preview(csv.csv());}
    @GetMapping("/trabalhos") public Object jobs(HttpServletRequest r){return catalog.jobs(actor(r));}
    @PostMapping("/trabalhos") public ResponseEntity<?> enqueue(HttpServletRequest r)throws IOException{return ResponseEntity.accepted().body(catalog.enqueue(actor(r),body(r,AdminCatalog.Command.class,limits.bytes())));}
    @GetMapping("/trabalhos/{id}") public Object detail(HttpServletRequest r,@PathVariable long id,@RequestParam(defaultValue="0")int page){return catalog.detail(actor(r),id,page);}
    @PostMapping("/trabalhos/{id}/cancelar") public Object cancel(HttpServletRequest r,@PathVariable long id){return catalog.cancel(actor(r),id);}
    public record Pause(Boolean pausada){}
    @PutMapping("/fila") public Object pause(HttpServletRequest r)throws IOException{var pause=body(r,Pause.class,1024);if(pause==null||pause.pausada()==null)throw new ResponseStatusException(HttpStatus.BAD_REQUEST);catalog.pause(actor(r),pause.pausada());return catalog.jobs(actor(r));}
    @ExceptionHandler(AdminCatalog.Busy.class) public ResponseEntity<?> busy(AdminCatalog.Busy error){return ResponseEntity.status(error.status).header("Retry-After",Long.toString(error.retry))
        .header("Cache-Control","no-store").body(Map.of("message",error.getMessage(),"retryAfterSeconds",error.retry,"code",error.status==429?"ADMIN_RATE_LIMIT":"ADMIN_QUEUE_FULL"));}
}
