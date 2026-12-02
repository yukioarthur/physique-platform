package senac.tsi.physique.services;

import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import senac.tsi.physique.dto.SeriesExecutadasResponse;
import senac.tsi.physique.repositories.ResultadoTreinoRepository;
import senac.tsi.physique.repositories.SerieExecutadaRepository;

@Service
public class HistoricoSeriesService {
    private final ResultadoTreinoRepository resultados;
    private final SerieExecutadaRepository series;
    public HistoricoSeriesService(ResultadoTreinoRepository resultados, SerieExecutadaRepository series) {
        this.resultados = resultados; this.series = series;
    }
    @Transactional(readOnly = true)
    public SeriesExecutadasResponse listar(Long usuarioId, Long resultadoId, int page) {
        var resultado = resultados.findById(resultadoId).filter(r -> r.getUsuario().getId().equals(usuarioId))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Execução não encontrada para este aluno"));
        return SeriesExecutadasResponse.from(series.findByResultadoTreinoIdOrderByIdAsc(resultado.getId(), PageRequest.of(page, 50)));
    }
}
