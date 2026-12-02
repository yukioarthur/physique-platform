package senac.tsi.physique.services;

import java.time.*;
import org.springframework.stereotype.Service;
import senac.tsi.physique.dto.FinalizarTreinoRequest;
import senac.tsi.physique.repositories.ResultadoTreinoRepository;

/** Civil day belongs to the event's declared zone; historical unknowns stay unknown. */
@Service
public class TempoAlunoService {
    private final Clock clock;
    private final ResultadoTreinoRepository resultados;
    public TempoAlunoService(Clock clock, ResultadoTreinoRepository resultados) {
        this.clock = clock; this.resultados = resultados;
    }
    public record Registro(LocalDate data, Instant realizadoEm, String fusoHorario) {}
    public Registro validar(FinalizarTreinoRequest request) {
        var instant = request.getRealizadoEm(); var zone = request.getFusoHorario();
        if (instant == null && zone == null) {
            var day = request.getData() == null ? LocalDate.now(clock) : request.getData();
            if (day.isAfter(LocalDate.now(clock))) throw new IllegalArgumentException("A data do treino não pode ser futura");
            return new Registro(day, null, null);
        }
        if (instant == null || zone == null || !ZoneId.getAvailableZoneIds().contains(zone))
            throw new IllegalArgumentException("Informe o instante e um fuso horário reconhecido juntos");
        if (instant.isAfter(clock.instant().plusSeconds(300)))
            throw new IllegalArgumentException("O instante do treino não pode ser futuro; confira o relógio do aparelho");
        var day = instant.atZone(ZoneId.of(zone)).toLocalDate();
        if (request.getData() != null && !request.getData().equals(day))
            throw new IllegalArgumentException("A data não corresponde ao instante no fuso informado");
        return new Registro(day, instant, zone);
    }
    public LocalDate hoje(Long usuarioId) {
        var zone = resultados.findFirstByUsuarioIdAndFusoHorarioIsNotNullAndStatusOrderByRealizadoEmDescIdDesc(usuarioId, "FINALIZADO")
            .map(r -> ZoneId.of(r.getFusoHorario())).orElse(clock.getZone());
        return LocalDate.now(clock.withZone(zone));
    }
}
