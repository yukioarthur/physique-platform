package senac.tsi.physique.profissional;
import org.springframework.stereotype.Repository;
import org.springframework.jdbc.core.namedparam.*;
import java.math.*;
import java.time.*;
import java.sql.*;
import java.util.*;
@Repository
class FluxoAlunosRepository {
    public record Fluxo(long novos,long perdidos,Long baseInicial,long perdidosDaBase,BigDecimal churnPercentual,boolean historicoCompleto){}
    public record Comparado(Fluxo atual,Fluxo anterior,LocalDate primeiroVinculo,List<Long> novos,List<Long> perdidos){}
    private final NamedParameterJdbcTemplate jdbc;
    private static final ZoneId ZONE=ZoneId.of("America/Sao_Paulo");
    FluxoAlunosRepository(NamedParameterJdbcTemplate jdbc){this.jdbc=jdbc;}
    Comparado consultar(Long personal,LocalDate start,LocalDate end,LocalDate priorStart,LocalDate priorEnd,List<PainelProfissionalService.Ponto> buckets){
        var params=new MapSqlParameterSource("personal",personal);var sql=new StringBuilder("select min(criado_em) primeiro");
        period(sql,params,"a",start,end,true);period(sql,params,"b",priorStart,priorEnd,true);
        for(int i=0;i<buckets.size();i++)period(sql,params,"p"+i,buckets.get(i).inicio(),buckets.get(i).fim(),false);
        sql.append(" from profissional_aluno where profissional_id=:personal");
        return jdbc.queryForObject(sql.toString(),params,(r,n)->{
            var first=r.getTimestamp("primeiro");var newcomers=new ArrayList<Long>();var losses=new ArrayList<Long>();
            for(int i=0;i<buckets.size();i++){newcomers.add(r.getLong("p"+i+"novos"));losses.add(r.getLong("p"+i+"perdidos"));}
            return new Comparado(summary(r,"a"),summary(r,"b"),first==null?null:first.toInstant().atZone(ZONE).toLocalDate(),List.copyOf(newcomers),List.copyOf(losses));
        });
    }
    private void period(StringBuilder sql,MapSqlParameterSource params,String p,LocalDate start,LocalDate end,boolean full){
        params.addValue(p+"i",Timestamp.from(start.atStartOfDay(ZONE).toInstant())).addValue(p+"f",Timestamp.from(end.plusDays(1).atStartOfDay(ZONE).toInstant()));
        count(sql,p+"novos","criado_em>=:"+p+"i and criado_em<:"+p+"f");
        count(sql,p+"perdidos","encerrado_em>=:"+p+"i and encerrado_em<:"+p+"f");
        if(full){
            count(sql,p+"base","criado_em<:"+p+"i and ((ativo=true and encerrado_em is null) or encerrado_em>=:"+p+"i)");
            count(sql,p+"basePerdida","criado_em<:"+p+"i and encerrado_em>=:"+p+"i and encerrado_em<:"+p+"f");
            count(sql,p+"desconhecidos","ativo=false and encerrado_em is null and criado_em<:"+p+"f");
        }
    }
    private void count(StringBuilder sql,String name,String condition){sql.append(",count(distinct case when ").append(condition).append(" then usuario_id end) ").append(name);}
    private Fluxo summary(ResultSet r,String p)throws SQLException{
        long base=r.getLong(p+"base"),lost=r.getLong(p+"basePerdida");boolean complete=r.getLong(p+"desconhecidos")==0;
        BigDecimal churn=complete&&base>0?BigDecimal.valueOf(lost).multiply(BigDecimal.valueOf(100)).divide(BigDecimal.valueOf(base),2,RoundingMode.HALF_UP):null;
        return new Fluxo(r.getLong(p+"novos"),r.getLong(p+"perdidos"),complete?base:null,lost,churn,complete);
    }
}
