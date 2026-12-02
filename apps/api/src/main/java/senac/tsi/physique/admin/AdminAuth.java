package senac.tsi.physique.admin;

import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import senac.tsi.physique.services.PasswordService;

@Service @ConditionalOnProperty(name="physique.admin.enabled",havingValue="true")
public class AdminAuth {
    public record Identity(long id,String nome,long versao){}
    private final JdbcTemplate db;private final PasswordService passwords;private final byte[] key;private final String dummy;
    public AdminAuth(JdbcTemplate db,PasswordService passwords,@Value("${physique.admin.secret-key-file}") String file){
        this.db=db;this.passwords=passwords;key=AdminCrypto.key(file);dummy=passwords.encode(UUID.randomUUID().toString());
        db.queryForObject("select id from admin_fila_controle where id=1",Integer.class);
    }
    @Transactional
    public Identity login(String email,String password,String otp){
        var rows=db.queryForList("select * from admin_usuario where email=? for update",email.strip().toLowerCase(Locale.ROOT));
        if(rows.isEmpty()){passwords.matches(password,dummy);throw denied();}
        var row=rows.getFirst();
        if(!passwords.matches(password,(String)row.get("senha_hash"))||!active(row.get("ativo")))throw denied();
        long step=AdminCrypto.verify(AdminCrypto.decrypt((String)row.get("totp_cifrado"),key),otp,Instant.now(),((Number)row.get("ultimo_passo")).longValue());
        if(step<0)throw denied();
        db.update("update admin_usuario set ultimo_passo=? where id=?",step,row.get("id"));
        return new Identity(((Number)row.get("id")).longValue(),(String)row.get("nome"),((Number)row.get("sessao_versao")).longValue());
    }
    public Identity identity(long id,long epoch){
        var list=db.query("select id,nome,sessao_versao from admin_usuario where id=? and ativo=true and sessao_versao=?",
            (r,n)->new Identity(r.getLong(1),r.getString(2),r.getLong(3)),id,epoch);
        if(list.isEmpty())throw denied();return list.getFirst();
    }
    static boolean active(Object value){return Boolean.TRUE.equals(value)||value instanceof Number n&&n.intValue()!=0;}
    static ResponseStatusException denied(){return new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Entre como administrador com senha e código válidos");}
}
