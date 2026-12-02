package senac.tsi.physique.profissional;

import org.springframework.stereotype.Repository;
import org.springframework.jdbc.core.namedparam.*;
import java.math.*;
import java.time.*;
import java.sql.ResultSet;
import java.sql.SQLException;

@Repository
class FinanceiroPainelRepository {
    public record Resumo(BigDecimal recebido,BigDecimal aReceber,BigDecimal cancelado,long alunosRecebido,long alunosAReceber,long alunosCancelado,
                          BigDecimal emitidoAcumulado,BigDecimal recebidoAcumulado,BigDecimal canceladoAcumulado){}
    public record Comparado(Resumo atual,Resumo anterior){}
    private final NamedParameterJdbcTemplate jdbc;
    FinanceiroPainelRepository(NamedParameterJdbcTemplate jdbc){this.jdbc=jdbc;}
    Comparado consultar(Long personal,LocalDate start,LocalDate end,LocalDate beforeStart,LocalDate beforeEnd){
        var params=new MapSqlParameterSource("personal",personal).addValue("ai",java.sql.Date.valueOf(start)).addValue("af",java.sql.Date.valueOf(end))
            .addValue("bi",java.sql.Date.valueOf(beforeStart)).addValue("bf",java.sql.Date.valueOf(beforeEnd));
        StringBuilder inner=new StringBuilder("select t.id,t.emissao,t.valor,v.usuario_id");
        StringBuilder outer=new StringBuilder("select ");
        for(String p:new String[]{"a","b"}){
            inner.append(",coalesce(sum(case when m.tipo='RECEBIMENTO' and m.data between :"+p+"i and :"+p+"f then m.valor else 0 end),0) "+p+"r");
            inner.append(",coalesce(sum(case when m.tipo='CANCELAMENTO' and m.data between :"+p+"i and :"+p+"f then m.valor else 0 end),0) "+p+"c");
            inner.append(",coalesce(sum(case when m.tipo='RECEBIMENTO' and m.data<=:"+p+"f then m.valor else 0 end),0) "+p+"ra");
            inner.append(",coalesce(sum(case when m.tipo='CANCELAMENTO' and m.data<=:"+p+"f then m.valor else 0 end),0) "+p+"ca");
            String balance="case when emissao<=:"+p+"f then valor-"+p+"ra-"+p+"ca else 0 end";
            if(p.equals("b"))outer.append(",");
            outer.append("coalesce(sum("+p+"r),0) "+p+"r,coalesce(sum("+p+"c),0) "+p+"c,coalesce(sum("+balance+"),0) "+p+"saldo,");
            outer.append("count(distinct case when "+p+"r>0 then usuario_id end) "+p+"nr,count(distinct case when "+p+"c>0 then usuario_id end) "+p+"nc,");
            outer.append("count(distinct case when ("+balance+")>0 then usuario_id end) "+p+"ns,");
            outer.append("coalesce(sum(case when emissao<=:"+p+"f then valor else 0 end),0) "+p+"e,coalesce(sum("+p+"ra),0) "+p+"ra,coalesce(sum("+p+"ca),0) "+p+"ca");
        }
        inner.append(" from financeiro_lancamento t join profissional_aluno v on v.id=t.vinculo_id and v.profissional_id=t.profissional_id left join financeiro_movimento m on m.lancamento_id=t.id where t.profissional_id=:personal group by t.id,t.emissao,t.valor,v.usuario_id");
        return jdbc.queryForObject(outer+" from ("+inner+") titulos",params,(r,n)->new Comparado(summary(r,"a"),summary(r,"b")));
    }
    private Resumo summary(ResultSet r,String p)throws SQLException{return new Resumo(money(r,p+"r"),money(r,p+"saldo"),money(r,p+"c"),r.getLong(p+"nr"),r.getLong(p+"ns"),r.getLong(p+"nc"),money(r,p+"e"),money(r,p+"ra"),money(r,p+"ca"));}
    private BigDecimal money(ResultSet r,String name)throws SQLException{return r.getBigDecimal(name).setScale(2,RoundingMode.UNNECESSARY);}
}
