package senac.tsi.physique.services;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.*;
import java.time.temporal.*;
import java.util.*;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly=true)
public class DetalheEvolucaoService {
    public enum Agrupamento { EXERCICIO, GRUPO, METODOLOGIA }
    public record Item(String chave,String nome,long treinos,long dias,long series,long repeticoes,
                       double volumeRegistrado,Double cargaMaxima,double volumeAnterior,Double variacaoVolumePercentual) {}
    public record Resposta(LocalDate inicio,LocalDate fim,LocalDate anteriorInicio,LocalDate anteriorFim,Agrupamento agruparPor,
                           List<Item> items,int page,int totalPages,long totalElements,long semDetalhamentoAtual,long semDetalhamentoAnterior) {}
    private final NamedParameterJdbcTemplate jdbc;
    private final TempoAlunoService tempo;
    public DetalheEvolucaoService(NamedParameterJdbcTemplate jdbc,TempoAlunoService tempo){this.jdbc=jdbc;this.tempo=tempo;}
    private static double round(double value){return BigDecimal.valueOf(value).setScale(2,RoundingMode.HALF_UP).doubleValue();}
    public Resposta consultar(Long usuario,int semanas,Agrupamento modo,int page){
        if(semanas<1||semanas>26||page<0||page>100000||modo==null)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Período ou página inválidos.");
        var fim=tempo.hoje(usuario);var inicio=fim.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).minusWeeks(semanas-1L);
        var anteriorFim=inicio.minusDays(1);var anteriorInicio=inicio.minusDays(ChronoUnit.DAYS.between(inicio,fim)+1);
        var params=new HashMap<String,Object>();params.put("usuario",usuario);params.put("inicio",java.sql.Date.valueOf(inicio));
        params.put("fim",java.sql.Date.valueOf(fim));params.put("anterior",java.sql.Date.valueOf(anteriorInicio));params.put("offset",page*10);
        String chave=switch(modo){case EXERCICIO->"e.id";case GRUPO->"g.id";case METODOLOGIA->"coalesce(nullif(trim(t.metodologia),''),'Não registrada')";};
        String nome=switch(modo){case EXERCICIO->"e.nome";case GRUPO->"g.nome";case METODOLOGIA->chave;};
        // Identifiers are chosen exclusively from the enum above; all values are bound parameters.
        String from="""
            from resultado_treino r join serie_executada s on s.resultado_treino_id=r.id
            join exercicio e on e.id=s.exercicio_id join grupo_muscular g on g.id=e.grupo_muscular_id
            join treino t on t.id=r.treino_id
            where r.usuario_id=:usuario and r.status='FINALIZADO' and r.data between :anterior and :fim
            """;
        String group=" group by "+chave+(nome.equals(chave)?"":", "+nome);
        Long total=jdbc.queryForObject("select count(*) from (select "+chave+" "+from+group+") agrupados",params,Long.class);
        String sql="select "+chave+" as chave, "+nome+" as nome, "+"""
            count(distinct case when r.data>=:inicio then r.id else null end) as treinos,
            count(distinct case when r.data>=:inicio then r.data else null end) as dias,
            sum(case when r.data>=:inicio then 1 else 0 end) as series,
            sum(case when r.data>=:inicio then s.repeticoes else 0 end) as reps,
            sum(case when r.data>=:inicio then s.peso*s.repeticoes else 0 end) as volume,
            max(case when r.data>=:inicio then s.peso else null end) as carga,
            sum(case when r.data<:inicio then s.peso*s.repeticoes else 0 end) as anterior
            """+from+group+" order by nome, chave limit 10 offset :offset";
        var items=jdbc.query(sql,params,(rs,n)->{
            double volume=rs.getDouble("volume"),old=rs.getDouble("anterior");
            Double carga=rs.getObject("carga")==null?null:rs.getDouble("carga");
            return new Item(rs.getString("chave"),rs.getString("nome"),rs.getLong("treinos"),rs.getLong("dias"),rs.getLong("series"),rs.getLong("reps"),
                round(volume),carga,round(old),old==0?null:round((volume-old)/old*100));
        });
        var legacy=jdbc.queryForMap("""
            select coalesce(sum(case when r.data>=:inicio then 1 else 0 end),0) as atual,
                   coalesce(sum(case when r.data<:inicio then 1 else 0 end),0) as anterior
            from resultado_treino r where r.usuario_id=:usuario and r.status='FINALIZADO'
              and r.data between :anterior and :fim
              and not exists(select 1 from serie_executada s where s.resultado_treino_id=r.id)
            """,params);
        long count=total==null?0:total;
        return new Resposta(inicio,fim,anteriorInicio,anteriorFim,modo,items,page,(int)((count+9)/10),count,
            ((Number)legacy.get("atual")).longValue(),((Number)legacy.get("anterior")).longValue());
    }
}
