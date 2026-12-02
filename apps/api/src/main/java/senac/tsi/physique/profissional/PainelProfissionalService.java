package senac.tsi.physique.profissional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import senac.tsi.physique.repositories.ResultadoTreinoRepository;
import java.math.BigDecimal;
import java.time.*;
import java.time.temporal.*;
import java.util.*;

@Service
public class PainelProfissionalService {
    public enum Comparacao { INTERVALO, MENSAL, SEMANAL }
    public enum Agrupamento { DIA, SEMANA, MES, ANO }
    public record Indicadores(long alunos, long treinosConcluidos, long semRegistro,
                              Long fila, BigDecimal recebido, BigDecimal aReceber, BigDecimal cancelado,
                              FinanceiroPainelRepository.Resumo financeiro,FluxoAlunosRepository.Fluxo fluxoAlunos) {}
    public record Periodo(LocalDate inicio, LocalDate fim, Indicadores indicadores) {}
    public record Ponto(LocalDate inicio, LocalDate fim, long treinos, boolean parcial,long novosAlunos,long alunosPerdidos) {
        Ponto(LocalDate inicio,LocalDate fim,long treinos,boolean parcial){this(inicio,fim,treinos,parcial,0,0);}
    }
    public record Painel(LocalDate hoje, LocalDate primeiroRegistro, Periodo atual, Periodo anterior,
                         Agrupamento agrupamento, List<Ponto> evolucao,LocalDate primeiroVinculo) {}
    private static final ZoneId ZONE = ZoneId.of("America/Sao_Paulo");
    private final ProfissionalService professionals;
    private final VinculoProfissionalAlunoRepository links;
    private final ResultadoTreinoRepository results;
    private final Clock clock;
    private final PropostaAlunoRepository proposals;
    private final FinanceiroPainelRepository financial;private final FluxoAlunosRepository flow;

    public PainelProfissionalService(ProfissionalService professionals, VinculoProfissionalAlunoRepository links,
            ResultadoTreinoRepository results, Clock clock, PropostaAlunoRepository proposals,FinanceiroPainelRepository financial,FluxoAlunosRepository flow) {
        this.professionals = professionals;
        this.links = links;
        this.results = results;
        this.clock = clock;
        this.proposals = proposals;
        this.financial=financial;this.flow=flow;
    }

    @Transactional(readOnly = true)
    public Painel consultar(Long personal, LocalDate inicio, LocalDate fim, Comparacao comparacao) {
        professionals.identidade(personal);
        if (inicio.isAfter(fim)) throw badRange();
        try {
            LocalDate anteriorInicio;
            LocalDate anteriorFim;
            if (comparacao == Comparacao.MENSAL) {
                if (inicio.getDayOfMonth() != 1 || !YearMonth.from(inicio).equals(YearMonth.from(fim))) throw badRange();
                anteriorInicio = inicio.minusMonths(1);
                var month = YearMonth.from(anteriorInicio);
                anteriorFim = fim.equals(YearMonth.from(fim).atEndOfMonth()) ? month.atEndOfMonth()
                    : month.atDay(Math.min(fim.getDayOfMonth(), month.lengthOfMonth()));
            } else if (comparacao == Comparacao.SEMANAL) {
                if (inicio.getDayOfWeek() != DayOfWeek.MONDAY || ChronoUnit.DAYS.between(inicio, fim) > 6) throw badRange();
                anteriorInicio = inicio.minusWeeks(1);
                anteriorFim = fim.minusWeeks(1);
            } else {
                anteriorFim = inicio.minusDays(1);
                anteriorInicio = inicio.minusDays(ChronoUnit.DAYS.between(inicio, fim) + 1);
            }
            var days = new TreeMap<LocalDate, Long>();
            for (var row : results.painelPorDia(personal, anteriorInicio, fim)) days.put(row.getData(), row.getTreinos());
            long length = ChronoUnit.DAYS.between(inicio, fim) + 1;
            Agrupamento group = length <= 14 ? Agrupamento.DIA : length <= 120 ? Agrupamento.SEMANA
                : length <= 730 ? Agrupamento.MES : Agrupamento.ANO;
            LocalDate hoje = LocalDate.now(clock.withZone(ZONE));
            var queue = proposals.filaComparada(personal, fim.plusDays(1).atStartOfDay(ZONE).toInstant(), anteriorFim.plusDays(1).atStartOfDay(ZONE).toInstant());
            var points=buckets(inicio,fim,group,days);
            var finance=financial.consultar(personal,inicio,fim,anteriorInicio,anteriorFim);
            var students=flow.consultar(personal,inicio,fim,anteriorInicio,anteriorFim,points);
            var completePoints=new ArrayList<Ponto>();
            for(int i=0;i<points.size();i++){var p=points.get(i);completePoints.add(new Ponto(p.inicio(),p.fim(),p.treinos(),p.parcial(),students.novos().get(i),students.perdidos().get(i)));}
            return new Painel(hoje, results.primeiroRegistroPainel(personal, hoje),
                period(personal, inicio, fim, days, queue.getAtual(),finance.atual(),students.atual()), period(personal, anteriorInicio, anteriorFim, days, queue.getAnterior(),finance.anterior(),students.anterior()),
                group,List.copyOf(completePoints),students.primeiroVinculo());
        } catch (DateTimeException | ArithmeticException error) { throw badRange(); }
    }

    private Periodo period(Long personal, LocalDate inicio, LocalDate fim, NavigableMap<LocalDate, Long> days, long fila,FinanceiroPainelRepository.Resumo finance,FluxoAlunosRepository.Fluxo studentsFlow) {
        long count = sum(days, inicio, fim);
        long students = links.contarNoFechamento(personal, fim.plusDays(1).atStartOfDay(ZONE).toInstant());
        var threshold = fim.minusDays(7);
        long noRecord = links.contarSemRegistro(personal, threshold.plusDays(1).atStartOfDay(ZONE).toInstant(), threshold, fim);
        return new Periodo(inicio, fim, new Indicadores(students, count, noRecord, fila,finance.recebido(),finance.aReceber(),finance.cancelado(),finance,studentsFlow));
    }

    private long sum(NavigableMap<LocalDate, Long> days, LocalDate start, LocalDate end) {
        return days.subMap(start, true, end, true).values().stream().mapToLong(Long::longValue).sum();
    }

    private List<Ponto> buckets(LocalDate start, LocalDate end, Agrupamento group, NavigableMap<LocalDate, Long> days) {
        LocalDate cursor = switch (group) {
            case DIA -> start;
            case SEMANA -> start.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            case MES -> start.withDayOfMonth(1);
            case ANO -> start.withDayOfYear(1);
        };
        long years = (long) end.getYear() - start.getYear() + 1;
        long yearStep = Math.max(1, (years + 59) / 60);
        var points = new ArrayList<Ponto>();
        while (!cursor.isAfter(end)) {
            LocalDate boundary = switch (group) {
                case DIA -> cursor;
                case SEMANA -> cursor.plusDays(6);
                case MES -> cursor.plusMonths(1).minusDays(1);
                case ANO -> cursor.plusYears(yearStep).minusDays(1);
            };
            LocalDate from = cursor.isBefore(start) ? start : cursor;
            LocalDate until = boundary.isAfter(end) ? end : boundary;
            points.add(new Ponto(from, until, sum(days, from, until), !from.equals(cursor) || !until.equals(boundary)));
            if (until.equals(end)) break;
            cursor = boundary.plusDays(1);
        }
        return List.copyOf(points);
    }

    private ResponseStatusException badRange() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe um intervalo válido para a comparação selecionada.");
    }
}
