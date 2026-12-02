package senac.tsi.physique.admin;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.*;import java.time.*;import java.util.*;import java.util.concurrent.atomic.AtomicLong;
import java.nio.charset.StandardCharsets;import java.security.MessageDigest;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;import org.springframework.transaction.*;import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.annotation.*;import org.springframework.http.HttpStatus;import org.springframework.web.server.ResponseStatusException;

@Service @ConditionalOnProperty(name="physique.admin.enabled",havingValue="true")
public class AdminCatalog {
    public record Entry(String codigo,long versao,String estado,CatalogInput item,Long exercicioId,boolean alteracaoPendente){}
    public record Preview(int linha,String tipo,CatalogInput item,List<String> erros){}
    public record Command(UUID operacao,String acao,List<CatalogInput> itens){}
    public record Job(long id,String acao,String estado,int total,int processados,int falhas,Instant criadoEm){}
    public record Page<T>(List<T> items,int page,int totalPages,long totalElements){}
    public static class Busy extends RuntimeException {
        public final int status;public final long retry;
        Busy(int status,long retry,String message){super(message);this.status=status;this.retry=Math.max(1,retry);}
    }
    private final JdbcTemplate db;private final ObjectMapper json;private final AdminLimits limits;private final TransactionTemplate tx;
    public AdminCatalog(JdbcTemplate db,ObjectMapper json,AdminLimits limits,PlatformTransactionManager manager){
        this.db=db;this.json=json;this.limits=limits;tx=new TransactionTemplate(manager);tx.setIsolationLevel(TransactionDefinition.ISOLATION_READ_COMMITTED);tx.setTimeout(5);
    }
    private String encode(Object item){try{return json.writeValueAsString(item);}catch(Exception e){throw new IllegalArgumentException("Conteúdo inválido");}}
    private CatalogInput decode(String item){try{return json.readValue(item,CatalogInput.class);}catch(Exception e){throw new IllegalStateException("Registro administrativo inválido");}}
    private static Timestamp time(Instant t){return Timestamp.from(t);}
    private Instant databaseNow(){return Objects.requireNonNull(db.queryForObject("select current_timestamp(6)",Timestamp.class)).toInstant();}
    private static ResponseStatusException bad(String text){return new ResponseStatusException(HttpStatus.BAD_REQUEST,text);}
    private static ResponseStatusException missing(){return new ResponseStatusException(HttpStatus.NOT_FOUND,"Registro indisponível");}
    private void page(int p){if(p<0||p>10000)throw bad("Página inválida");}
    private long insert(String sql,Object... values){var key=new GeneratedKeyHolder();db.update(c->{var s=c.prepareStatement(sql,Statement.RETURN_GENERATED_KEYS);
        for(int i=0;i<values.length;i++)s.setObject(i+1,values[i]);return s;},key);return Objects.requireNonNull(key.getKey()).longValue();}
    private Entry entry(java.sql.ResultSet r,int ignored)throws SQLException{
        String draft=r.getString("rascunho"),published=r.getString("publicado");long exercise=r.getLong("exercicio_id");boolean absent=r.wasNull();
        return new Entry(r.getString("codigo"),r.getLong("versao"),r.getString("estado"),decode(draft),absent?null:exercise,!Objects.equals(draft,published));
    }
    private Entry find(String code){var list=db.query("select * from admin_catalogo where codigo=?",this::entry,code);return list.isEmpty()?null:list.getFirst();}
    public Page<Entry> list(String q,String state,int p){
        page(p);if(q==null)q="";if(q.length()>120||!Set.of("TODOS","RASCUNHO","PUBLICADO","INATIVO").contains(state))throw bad("Filtro inválido");
        String filter=" where (?='TODOS' or estado=?) and (lower(codigo) like ? or lower(rascunho) like ?)";
        String pattern="%"+q.toLowerCase(Locale.ROOT).replace("!","!!").replace("%","!%").replace("_","!_")+"%";
        // Explicit ESCAPE also works when MySQL's NO_BACKSLASH_ESCAPES mode is enabled.
        filter=" where (?='TODOS' or estado=?) and (lower(codigo) like ? escape '!' or lower(rascunho) like ? escape '!')";
        long total=db.queryForObject("select count(*) from admin_catalogo"+filter,Long.class,state,state,pattern,pattern);
        var items=db.query("select * from admin_catalogo"+filter+" order by codigo limit 20 offset ?",this::entry,state,state,pattern,pattern,p*20);
        return new Page<>(items,p,(int)((total+19)/20),total);
    }
    public List<Map<String,Object>> classifications(){return db.queryForList("select g.nome as grupo,m.nome as musculo from musculo m join grupo_muscular g on g.id=m.grupo_muscular_id order by g.nome,m.nome limit 200");}
    public List<Preview> preview(String csv){
        if(csv==null||csv.getBytes(StandardCharsets.UTF_8).length>limits.bytes())throw bad("CSV fora do limite");
        var inputs=CatalogCsv.parse(csv,limits.linhas());var seen=new HashSet<String>();var codes=inputs.stream().map(CatalogInput::codigo).toList();
        String slots=String.join(",",Collections.nCopies(codes.size(),"?"));var existing=new HashMap<String,Entry>();
        db.query("select * from admin_catalogo where codigo in ("+slots+")",this::entry,codes.toArray()).forEach(e->existing.put(e.codigo(),e));
        var result=new ArrayList<Preview>();int line=2;
        for(var input:inputs){var errors=input.errors(true);if(!seen.add(input.codigo()))errors.add("Código repetido neste lote");var previous=existing.get(input.codigo());
            var item=new CatalogInput(input.codigo(),previous==null?null:previous.versao(),input.nome(),input.grupo(),input.musculo(),input.descricao(),input.video(),input.fonte(),input.usoConfirmado());
            String type=previous==null?"NOVO":errors.isEmpty()&&encode(input.content()).equals(encode(previous.item()))?"REPETIDO":"ALTERADO";
            result.add(new Preview(line++,type,item,List.copyOf(errors)));}
        return result;
    }
    private Job job(ResultSet r,int n)throws SQLException{return new Job(r.getLong("id"),r.getString("acao"),r.getString("estado"),r.getInt("total"),r.getInt("processados"),r.getInt("falhas"),r.getTimestamp("criado_em").toInstant());}
    private Job owned(long actor,long id){var list=db.query("select * from admin_trabalho where id=? and admin_id=?",this::job,id,actor);if(list.isEmpty())throw missing();return list.getFirst();}
    public Map<String,Object> jobs(long actor){return Map.of("items",db.query("select * from admin_trabalho where admin_id=? order by id desc limit 10",this::job,actor),
        "pausada",Boolean.TRUE.equals(db.queryForObject("select pausada from admin_fila_controle where id=1",Boolean.class)),"limites",limits);}
    public Map<String,Object> detail(long actor,long id,int p){page(p);Job job=owned(actor,id);
        var rows=db.queryForList("select numero,codigo,estado,erro,tentativas from admin_trabalho_item where trabalho_id=? order by numero limit 20 offset ?",id,p*20);
        return Map.of("trabalho",job,"items",rows,"page",p,"totalPages",(job.total()+19)/20);
    }
    private Map<String,Object> lock(){return db.queryForMap("select * from admin_fila_controle where id=1 for update");}
    @Transactional(isolation=Isolation.READ_COMMITTED,timeout=5)
    public Job enqueue(long actor,Command command){
        if(command==null||command.operacao()==null||command.acao()==null||!Set.of("SALVAR","PUBLICAR","INATIVAR").contains(command.acao())
            ||command.itens()==null||command.itens().isEmpty()||command.itens().size()>limits.linhas())throw bad("Trabalho inválido ou acima do limite de itens");
        var codes=new HashSet<String>();
        for(var item:command.itens())if(item==null||!item.errors(command.acao().equals("SALVAR")).isEmpty()||!codes.add(item.codigo()))throw bad("Corrija os campos e códigos repetidos antes de enfileirar");
        String serialized=encode(command);if(serialized.getBytes(StandardCharsets.UTF_8).length>limits.bytes())throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,"Trabalho excede limite de bytes");
        String hash;try{hash=HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(serialized.getBytes(StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}
        var control=lock();var previous=db.queryForList("select id,corpo_hash from admin_trabalho where admin_id=? and operacao=?",actor,command.operacao().toString());
        if(!previous.isEmpty()){
            if(!hash.equals(previous.getFirst().get("corpo_hash")))throw new ResponseStatusException(HttpStatus.CONFLICT,"Operação usada com conteúdo diferente");
            return owned(actor,((Number)previous.getFirst().get("id")).longValue());}
        Instant now=databaseNow();Instant window=((Timestamp)control.get("janela_em")).toInstant();int admitted=((Number)control.get("admissoes")).intValue();
        if(!now.isBefore(window.plusSeconds(60))){window=now;admitted=0;}
        if(admitted>=limits.globalMinuto())throw new Busy(429,Duration.between(now,window.plusSeconds(60)).toSeconds()+1,"Limite global de alterações; aguarde para repetir");
        long recent=db.queryForObject("select count(*) from admin_trabalho where admin_id=? and criado_em>?",Long.class,actor,time(now.minusSeconds(60)));
        if(recent>=limits.atorMinuto())throw new Busy(429,60,"Limite de alterações deste administrador");
        var load=db.queryForMap("select count(*) as trabalhos,coalesce(sum(total-processados),0) as itens from admin_trabalho where estado='AGUARDANDO'");
        if(((Number)load.get("trabalhos")).intValue()>=limits.trabalhos()||((Number)load.get("itens")).intValue()+command.itens().size()>limits.pendentes())
            throw new Busy(503,30,"Fila cheia; preserve o trabalho e tente novamente");
        long id=insert("insert into admin_trabalho(admin_id,operacao,corpo_hash,acao,estado,total,criado_em,atualizado_em) values(?,?,?,?,'AGUARDANDO',?,?,?)",
            actor,command.operacao().toString(),hash,command.acao(),command.itens().size(),time(now),time(now));
        int row=0;for(var item:command.itens())db.update("insert into admin_trabalho_item(trabalho_id,numero,codigo,conteudo,estado) values(?,?,?,?,'AGUARDANDO')",id,++row,item.codigo(),encode(item));
        db.update("update admin_fila_controle set janela_em=?,admissoes=? where id=1",time(window),admitted+1);
        audit(actor,id,null,"ENFILEIRAR",null,null);return owned(actor,id);
    }
    @Transactional(isolation=Isolation.READ_COMMITTED,timeout=5)
    public Job cancel(long actor,long id){lock();Job job=owned(actor,id);if(job.estado().equals("AGUARDANDO")){
        db.update("update admin_trabalho set estado='CANCELADO',atualizado_em=? where id=?",time(Instant.now()),id);audit(actor,id,null,"CANCELAR_RESTANTES",null,null);}return owned(actor,id);}
    @Transactional(isolation=Isolation.READ_COMMITTED,timeout=5)
    public void pause(long actor,boolean pause){lock();db.update("update admin_fila_controle set pausada=? where id=1",pause);audit(actor,null,null,pause?"PAUSAR":"RETOMAR",null,null);}
    private void audit(long actor,Long job,String code,String action,Long old,Long next){db.update("insert into admin_catalogo_auditoria(admin_id,trabalho_id,codigo,acao,versao_anterior,versao_nova,criado_em) values(?,?,?,?,?,?,?)",actor,job,code,action,old,next,time(Instant.now()));}
    public boolean tick(){
        var itemId=new AtomicLong();
        try{return Boolean.TRUE.equals(tx.execute(status->work(itemId)));}
        catch(org.springframework.dao.DataAccessException error){
            if(itemId.get()!=0)tx.executeWithoutResult(status->{lock();var rows=db.queryForList("select trabalho_id,tentativas from admin_trabalho_item where id=? and estado='AGUARDANDO'",itemId.get());
                if(rows.isEmpty())return;var row=rows.getFirst();int attempts=((Number)row.get("tentativas")).intValue()+1;
                db.update("update admin_trabalho_item set tentativas=? where id=?",attempts,itemId.get());
                if(attempts>=3)finish(((Number)row.get("trabalho_id")).longValue(),itemId.get(),"FALHA_TEMPORARIA_ESGOTADA");
                db.update("update admin_fila_controle set proximo_em=? where id=1",time(databaseNow().plusSeconds(5)));});
            return false;
        }
    }
    private boolean work(AtomicLong selected){
        var control=lock();Instant now=databaseNow();
        if(AdminAuth.active(control.get("pausada"))||now.isBefore(((Timestamp)control.get("proximo_em")).toInstant()))return false;
        var jobs=db.queryForList("select * from admin_trabalho where estado='AGUARDANDO' order by id limit 1");if(jobs.isEmpty())return false;
        var job=jobs.getFirst();long id=((Number)job.get("id")).longValue(),actor=((Number)job.get("admin_id")).longValue();
        if(db.queryForObject("select count(*) from admin_usuario where id=? and ativo=true",Integer.class,actor)!=1){db.update("update admin_trabalho set estado='CANCELADO',atualizado_em=? where id=?",time(now),id);return false;}
        var items=db.queryForList("select id,conteudo from admin_trabalho_item where trabalho_id=? and estado='AGUARDANDO' order by numero limit 1",id);
        if(items.isEmpty())throw new IllegalStateException("Fila inconsistente");
        var row=items.getFirst();long item=((Number)row.get("id")).longValue();selected.set(item);
        CatalogInput input=decode((String)row.get("conteudo"));String error=apply(actor,id,(String)job.get("acao"),input);
        finish(id,item,error);db.update("update admin_fila_controle set proximo_em=? where id=1",time(databaseNow().plusMillis(limits.intervaloMs())));
        return true;
    }
    private void finish(long job,long item,String error){
        db.update("update admin_trabalho_item set estado=?,erro=? where id=?",error==null?"OK":"ERRO",error,item);
        db.update("update admin_trabalho set processados=processados+1,falhas=falhas+?,atualizado_em=? where id=?",error==null?0:1,time(Instant.now()),job);
        db.update("update admin_trabalho set estado=case when falhas=0 then 'CONCLUIDO' else 'CONCLUIDO_COM_ERROS' end where id=? and processados=total",job);
    }
    private String apply(long actor,long job,String action,CatalogInput input){
        Entry existing=find(input.codigo());if(!Objects.equals(existing==null?null:existing.versao(),input.versao()))return "VERSAO_DIVERGENTE_RECARREGUE";
        if(!action.equals("SALVAR")&&existing==null)return "EXERCICIO_INDISPONIVEL";
        long version=existing==null?0:existing.versao()+1;
        if(action.equals("SALVAR")){
            String value=encode(input.content());
            if(existing!=null&&value.equals(encode(existing.item())))return null;
            if(existing==null)db.update("insert into admin_catalogo(codigo,versao,estado,rascunho,atualizado_em,autor_id) values(?,0,'RASCUNHO',?,?,?)",input.codigo(),value,time(Instant.now()),actor);
            else db.update("update admin_catalogo set versao=?,rascunho=?,atualizado_em=?,autor_id=? where codigo=?",version,value,time(Instant.now()),actor,input.codigo());
        }else if(action.equals("PUBLICAR")){
            var content=existing.item();if(!content.errors(true).isEmpty()||!content.video().isBlank()&&(content.fonte().isBlank()||!content.usoConfirmado()))return "REVISE_CONTEUDO_FONTE_E_USO_DO_VIDEO";
            long exercise;
            if(!existing.alteracaoPendente()&&existing.exercicioId()!=null)exercise=existing.exercicioId();
            else{
                var groups=db.queryForList("select id from grupo_muscular where lower(nome)=lower(?) order by id limit 1",content.grupo());
                long group=groups.isEmpty()?insert("insert into grupo_muscular(nome) values(?)",content.grupo()):((Number)groups.getFirst().get("id")).longValue();
                var muscles=db.queryForList("select id from musculo where grupo_muscular_id=? and lower(nome)=lower(?) order by id limit 1",group,content.musculo());
                long muscle=muscles.isEmpty()?insert("insert into musculo(grupo_muscular_id,nome) values(?,?)",group,content.musculo()):((Number)muscles.getFirst().get("id")).longValue();
                // Legacy non-null defaults are compatibility fields, not prescription rules.
                exercise=insert("insert into exercicio(nome,descricao,video,grupo_muscular_id,musculo_id,quantidade_series,repeticoes,catalogo_disponivel) values(?,?,?,?,?,1,1,true)",content.nome(),content.descricao(),content.video(),group,muscle);
                if(existing.exercicioId()!=null)db.update("update exercicio set catalogo_disponivel=false where id=?",existing.exercicioId());
            }
            db.update("update exercicio set catalogo_disponivel=true where id=?",exercise);
            db.update("update admin_catalogo set versao=?,estado='PUBLICADO',publicado=rascunho,exercicio_id=?,atualizado_em=?,autor_id=? where codigo=?",version,exercise,time(Instant.now()),actor,input.codigo());
        }else{
            if(existing.exercicioId()!=null)db.update("update exercicio set catalogo_disponivel=false where id=?",existing.exercicioId());
            db.update("update admin_catalogo set versao=?,estado='INATIVO',atualizado_em=?,autor_id=? where codigo=?",version,time(Instant.now()),actor,input.codigo());
        }
        audit(actor,job,input.codigo(),action,existing==null?null:existing.versao(),version);return null;
    }
}
