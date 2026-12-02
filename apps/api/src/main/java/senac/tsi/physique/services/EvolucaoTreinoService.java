package senac.tsi.physique.services;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import senac.tsi.physique.dto.EvolucaoTreinoResponse;
import senac.tsi.physique.repositories.ResultadoTreinoRepository;
import senac.tsi.physique.repositories.UsuarioRepository;
import senac.tsi.physique.exceptions.UsuarioNotFoundException;

@Service
public class EvolucaoTreinoService {
    private final ResultadoTreinoRepository resultados;
    private final UsuarioRepository usuarios;
    private final TempoAlunoService tempoAluno;
    public EvolucaoTreinoService(ResultadoTreinoRepository resultados, UsuarioRepository usuarios, TempoAlunoService tempoAluno) {
        this.resultados = resultados; this.usuarios = usuarios; this.tempoAluno = tempoAluno;
    }
    private static double arredondar(double value) {
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP).doubleValue();
    }
    @Transactional(readOnly = true)
    public EvolucaoTreinoResponse consultar(Long usuarioId, int semanas) {
        if (semanas < 1 || semanas > 26) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe de 1 a 26 semanas");
        if (!usuarios.existsById(usuarioId)) throw new UsuarioNotFoundException(usuarioId);
        var hoje = tempoAluno.hoje(usuarioId);
        var inicio = hoje.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).minusWeeks(semanas - 1L);
        var dias = resultados.evolucaoPorDia(usuarioId, inicio, hoje);
        var lista = new ArrayList<EvolucaoTreinoResponse.Semana>();
        long totalTreinos = 0, totalDias = 0, totalSeries = 0, totalReps = 0, totalSem = 0;
        double totalVolume = 0;
        for (int i = 0; i < semanas; i++) {
            var de = inicio.plusWeeks(i);
            var ate = de.plusDays(6).isAfter(hoje) ? hoje : de.plusDays(6);
            long treinos = 0, quantidadeDias = 0, series = 0, reps = 0, sem = 0;
            double volume = 0;
            for (var dia : dias) {
                if (dia.getData().isBefore(de) || dia.getData().isAfter(ate)) continue;
                quantidadeDias++; treinos += dia.getTreinos(); series += dia.getSeries();
                reps += dia.getRepeticoes(); volume += dia.getVolume(); sem += dia.getSemDetalhes();
            }
            lista.add(new EvolucaoTreinoResponse.Semana(de, ate, treinos, quantidadeDias, series, reps, arredondar(volume), sem));
            totalTreinos += treinos; totalDias += quantidadeDias; totalSeries += series; totalReps += reps;
            totalVolume += volume; totalSem += sem;
        }
        return new EvolucaoTreinoResponse(inicio, hoje, new EvolucaoTreinoResponse.Totais(totalTreinos, totalDias,
            totalSeries, totalReps, arredondar(totalVolume), totalSem), lista);
    }
}
