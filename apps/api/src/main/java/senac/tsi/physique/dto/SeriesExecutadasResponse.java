package senac.tsi.physique.dto;

import org.springframework.data.domain.Page;
import senac.tsi.physique.entities.SerieExecutada;
import java.util.List;

public record SeriesExecutadasResponse(List<Item> items, int page, int totalPages, long totalElements) {
    public record Item(Long id, Long exercicioId, String exercicio, Integer numeroSerie, Integer repeticoes, Double peso,
                       Integer rirExecutado, java.math.BigDecimal rpeExecutado) {}
    public static SeriesExecutadasResponse from(Page<SerieExecutada> source) {
        return new SeriesExecutadasResponse(source.map(s -> new Item(s.getId(), s.getExercicio().getId(),
            s.getExercicio().getNome(), s.getNumeroSerie(), s.getRepeticoes(), s.getPeso(), s.getRirExecutado(), s.getRpeExecutado())).getContent(),
            source.getNumber(), source.getTotalPages(), source.getTotalElements());
    }
}
