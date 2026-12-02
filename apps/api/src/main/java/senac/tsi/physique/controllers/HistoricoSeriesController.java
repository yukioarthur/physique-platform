package senac.tsi.physique.controllers;

import jakarta.validation.constraints.*;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import senac.tsi.physique.apikey.*;
import senac.tsi.physique.dto.SeriesExecutadasResponse;
import senac.tsi.physique.services.HistoricoSeriesService;

@RestController
@Validated
public class HistoricoSeriesController {
    private final HistoricoSeriesService service;
    private final ResourceAccessPolicy access;
    public HistoricoSeriesController(HistoricoSeriesService service, ResourceAccessPolicy access) { this.service = service; this.access = access; }
    @GetMapping("/usuarios/{usuarioId}/resultados/{resultadoId}/series")
    @RequireApiKey(minPlan = ApiAccessPlan.ALUNO)
    public SeriesExecutadasResponse listar(@PathVariable @Positive Long usuarioId, @PathVariable @Positive Long resultadoId,
            @RequestParam(defaultValue="0") @Min(0) @Max(100000) int page) {
        access.requireUsuario(usuarioId);
        return service.listar(usuarioId, resultadoId, page);
    }
}
