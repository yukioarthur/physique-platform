package senac.tsi.physique.profissional;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;
import java.sql.*;
import java.time.*;
import java.util.*;
import static senac.tsi.physique.profissional.CarteiraPainelService.*;

@Repository
class CarteiraPainelRepository {
    private final NamedParameterJdbcTemplate jdbc;
    CarteiraPainelRepository(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }
    // Only metadata is selected: draft/anamnesis bodies never enter this projection.
    // Derived tables keep repeated reads sensitive to changed period/reference-date parameters.
    private static final String CARTEIRA = """
        select v.id vinculo_id, v.usuario_id, v.criado_em, u.nome, u.objetivo
          from profissional_aluno v join usuario u on u.id=v.usuario_id
          where v.profissional_id=:personal and v.ativo=true
        """;
    private static final String EXECUCOES = """
        select r.usuario_id,
            sum(case when r.data between :inicio and :fim then 1 else 0 end) treinos,
            count(distinct case when r.data between :inicio and :fim then r.data end) dias,
            max(case when r.data<=:hoje then r.data end) ultimo_treino
          from resultado_treino r join (%s) c on c.usuario_id=r.usuario_id
          where r.status='FINALIZADO' and r.data<=:limiteConsulta group by r.usuario_id
        """.formatted(CARTEIRA);
    private static final String ULTIMA = """
        select p.vinculo_id, max(p.id) id from publicacao_prescricao p
          join (%s) c on c.vinculo_id=p.vinculo_id group by p.vinculo_id
        """.formatted(CARTEIRA);
    private static final String SINAIS = """
        select c.*, coalesce(e.treinos,0) treinos, coalesce(e.dias,0) dias, e.ultimo_treino,
            case when p.id is null then 1 else 0 end sem_publicacao,
            case when d.versao is not null and (p.id is null or d.versao>p.versao) then 1 else 0 end rascunho,
            case when p.id is not null and lower(trim(pl.objetivo))<>lower(trim(c.objetivo)) then 1 else 0 end objetivo_alterado,
            case when c.criado_em<:limiteVinculo and (e.ultimo_treino is null or e.ultimo_treino<=:limiteRegistro) then 1 else 0 end sem_registro,
            p.vigencia_inicio, p.vigencia_fim, p.aviso_dias,
            case when p.vigencia_fim<:hoje then 1 else 0 end vencido,
            case when p.vigencia_inicio<=:hoje and p.vigencia_fim>=:hoje
              and timestampdiff(day,:hoje,p.vigencia_fim)<=p.aviso_dias then 1 else 0 end a_vencer,
            case when exists(select t.id from financeiro_lancamento t where t.vinculo_id=c.vinculo_id and t.profissional_id=:personal
              and t.vencimento<:hoje and t.valor>t.recebido+t.cancelado) then 1 else 0 end financeiro
          from (%s) c left join (%s) e on e.usuario_id=c.usuario_id
          left join rascunho_prescricao d on d.vinculo_id=c.vinculo_id
          left join (%s) up on up.vinculo_id=c.vinculo_id
          left join publicacao_prescricao p on p.id=up.id
          left join plano_treino pl on pl.id=p.plano_id
        """.formatted(CARTEIRA,EXECUCOES,ULTIMA);
    private static final String QUADRO = """
        select sinais.*,
            case when vencido=1 or a_vencer=1 or rascunho=1 or objetivo_alterado=1 or sem_registro=1 or financeiro=1 then 'ATENCAO'
              when sem_publicacao=1 then 'PREPARAR' else 'EM_DIA' end situacao,
            case when vencido=1 then 0 when rascunho=1 or objetivo_alterado=1 then 1
              when a_vencer=1 then 2 when sem_registro=1 then 3 when sem_publicacao=1 then 4 else 5 end prioridade
          from (%s) sinais
        """.formatted(SINAIS);

    ProfissionalService.Pagina<Aluno> carteira(Long personal, LocalDate inicio, LocalDate fim, LocalDate hoje,
            int page, int size, String q, Situacao situacao, Codigo etiqueta, Ordem ordem, boolean pendencias) {
        var params = params(personal, inicio, fim, page, size)
            .addValue("hoje", java.sql.Date.valueOf(hoje))
            .addValue("limiteConsulta", java.sql.Date.valueOf(hoje.isAfter(fim) ? hoje : fim))
            .addValue("limiteVinculo", Timestamp.from(hoje.minusDays(6).atStartOfDay(ZoneId.of("America/Sao_Paulo")).toInstant()))
            .addValue("limiteRegistro", java.sql.Date.valueOf(hoje.minusDays(7)));
        String where = " where 1=1";
        if (!q.isBlank()) {
            where += " and (lower(nome) like :q escape '!' or lower(objetivo) like :q escape '!')";
            params.addValue("q", "%" + q.strip().toLowerCase(Locale.ROOT).replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%");
        }
        if (situacao != null) { where += " and situacao=:situacao"; params.addValue("situacao", situacao.name()); }
        if (etiqueta != null) where += " and " + switch (etiqueta) {
            case RASCUNHO -> "rascunho=1"; case SEM_PUBLICACAO -> "sem_publicacao=1";
            case OBJETIVO -> "objetivo_alterado=1"; case SEM_REGISTRO -> "sem_registro=1";
            case VENCIDO -> "vencido=1"; case A_VENCER -> "a_vencer=1";
            case FINANCEIRO -> "financeiro=1";
        };
        if (pendencias) where += " and (vencido=1 or a_vencer=1 or rascunho=1 or sem_publicacao=1 or objetivo_alterado=1)";
        long count = jdbc.queryForObject("select count(*) from (" + QUADRO + ") quadro" + where, params, Long.class);
        String order = ordem == Ordem.NOME ? "lower(nome), usuario_id" : "prioridade, case when vencido=1 or a_vencer=1 then vigencia_fim end, lower(nome), usuario_id";
        var rows = jdbc.query("select * from (" + QUADRO + ") quadro" + where + " order by " + order + " limit :size offset :offset", params, (r, n) -> {
            var tags = new ArrayList<Etiqueta>();
            if(r.getInt("financeiro")==1)tags.add(new Etiqueta(Codigo.FINANCEIRO,"Saldo em atraso","ATENCAO"));
            var until=r.getDate("vigencia_fim");
            var from=r.getDate("vigencia_inicio");
            var validity=from==null?null:new PrescricaoService.Vigencia(from.toLocalDate(),until.toLocalDate(),r.getInt("aviso_dias"));
            if(r.getInt("vencido")==1) {
                long days=java.time.temporal.ChronoUnit.DAYS.between(until.toLocalDate(),hoje);
                tags.add(new Etiqueta(Codigo.VENCIDO,"Vencido há "+days+(days==1?" dia":" dias"),"CRITICO"));
            }
            if(r.getInt("a_vencer")==1) {
                long days=java.time.temporal.ChronoUnit.DAYS.between(hoje,until.toLocalDate());
                tags.add(new Etiqueta(Codigo.A_VENCER,days==0?"Vence hoje":days==1?"Vence amanhã":"Vence em "+days+" dias","ATENCAO"));
            }
            if (r.getInt("rascunho") == 1) tags.add(new Etiqueta(Codigo.RASCUNHO, "Rascunho a publicar", "ATENCAO"));
            if (r.getInt("sem_publicacao") == 1) tags.add(new Etiqueta(Codigo.SEM_PUBLICACAO, "Sem publicação registrada", "INFO"));
            if (r.getInt("objetivo_alterado") == 1) tags.add(new Etiqueta(Codigo.OBJETIVO, "Objetivo atualizado", "ATENCAO"));
            if (r.getInt("sem_registro") == 1) tags.add(new Etiqueta(Codigo.SEM_REGISTRO, "Sem registro há 7 dias", "ATENCAO"));
            var date = r.getDate("ultimo_treino");
            return new Aluno(r.getLong("usuario_id"), r.getString("nome"), r.getString("objetivo"),
                date == null ? null : date.toLocalDate(), r.getLong("treinos"), r.getLong("dias"),
                Situacao.valueOf(r.getString("situacao")), List.copyOf(tags),validity);
        });
        return new ProfissionalService.Pagina<>(rows, page, pages(count, size), count);
    }

    private static final String RESULTADOS = """
        from resultado_treino r join usuario u on u.id=r.usuario_id
        join profissional_aluno v on v.usuario_id=u.id and v.profissional_id=:personal and v.ativo=true
        where r.status='FINALIZADO' and r.data between :inicio and :fim
        """;

    ProfissionalService.Pagina<Posicao> ranking(Long personal, LocalDate inicio, LocalDate fim, int page, int size, Metrica metrica) {
        var params = params(personal, inicio, fim, page, size);
        long count = jdbc.queryForObject("select count(distinct u.id) " + RESULTADOS, params, Long.class);
        String order = metrica == Metrica.DIAS ? "dias" : "treinos";
        var rows = jdbc.query("select u.id, u.nome, count(*) treinos, count(distinct r.data) dias " + RESULTADOS
            + " group by u.id,u.nome order by " + order + " desc, lower(u.nome), u.id limit :size offset :offset", params,
            (r, n) -> new Posicao((long) page * size + n + 1, r.getLong("id"), r.getString("nome"), r.getLong("treinos"), r.getLong("dias")));
        return new ProfissionalService.Pagina<>(rows, page, pages(count, size), count);
    }

    ProfissionalService.Pagina<Recente> recentes(Long personal, LocalDate inicio, LocalDate fim, int page, int size) {
        var params = params(personal, inicio, fim, page, size);
        long count = jdbc.queryForObject("select count(*) " + RESULTADOS, params, Long.class);
        var rows = jdbc.query("select r.id, u.id aluno_id, u.nome, t.nome treino, r.data, r.realizado_em, r.fuso_horario "
            + "from treino t join resultado_treino r on r.treino_id=t.id join usuario u on u.id=r.usuario_id "
            + "join profissional_aluno v on v.usuario_id=u.id and v.profissional_id=:personal and v.ativo=true "
            + "where r.status='FINALIZADO' and r.data between :inicio and :fim "
            + "order by r.data desc, r.realizado_em desc, r.id desc limit :size offset :offset", params, (r, n) -> {
                var instant = r.getTimestamp("realizado_em");
                return new Recente(r.getLong("id"), r.getLong("aluno_id"), r.getString("nome"), r.getString("treino"),
                    r.getDate("data").toLocalDate(), instant == null ? null : instant.toInstant(), r.getString("fuso_horario"));
            });
        return new ProfissionalService.Pagina<>(rows, page, pages(count, size), count);
    }

    private MapSqlParameterSource params(Long personal, LocalDate inicio, LocalDate fim, int page, int size) {
        return new MapSqlParameterSource("personal", personal).addValue("inicio", java.sql.Date.valueOf(inicio))
            .addValue("fim", java.sql.Date.valueOf(fim)).addValue("size", size).addValue("offset", (long) page * size);
    }
    private int pages(long count, int size) { return (int) ((count + size - 1) / size); }
}
