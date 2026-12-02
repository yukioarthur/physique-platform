package senac.tsi.physique.controllers;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.*;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import senac.tsi.physique.apikey.*;
import senac.tsi.physique.dto.EvolucaoTreinoResponse;
import senac.tsi.physique.profissional.ProfissionalController;
import senac.tsi.physique.profissional.ProfissionalService;
import senac.tsi.physique.services.EvolucaoTreinoService;

@RestController
@Validated
public class EvolucaoTreinoController {
    @ModelAttribute public void privateResponse(jakarta.servlet.http.HttpServletResponse response){response.setHeader("Cache-Control","no-store");}
    private final EvolucaoTreinoService service;
    private final ResourceAccessPolicy access;
    private final ProfissionalController profissional;
    private final ProfissionalService vinculos;
    private final senac.tsi.physique.services.DetalheEvolucaoService detalhes;
    public EvolucaoTreinoController(EvolucaoTreinoService service, ResourceAccessPolicy access,
                                   ProfissionalController profissional, ProfissionalService vinculos, senac.tsi.physique.services.DetalheEvolucaoService detalhes) {
        this.service = service; this.access = access; this.profissional = profissional; this.vinculos = vinculos;
        this.detalhes=detalhes;
    }
    @GetMapping("/usuarios/{usuarioId}/evolucao")
    @RequireApiKey(minPlan = ApiAccessPlan.ALUNO)
    public EvolucaoTreinoResponse aluno(@PathVariable @Positive Long usuarioId,
            @RequestParam(defaultValue="8") @Min(1) @Max(26) int semanas) {
        access.requireUsuario(usuarioId);
        return service.consultar(usuarioId, semanas);
    }
    @GetMapping("/profissional/alunos/{usuarioId}/evolucao")
    public EvolucaoTreinoResponse personal(HttpServletRequest request, @PathVariable @Positive Long usuarioId,
            @RequestParam(defaultValue="8") @Min(1) @Max(26) int semanas) {
        vinculos.aluno(profissional.actor(request), usuarioId);
        return service.consultar(usuarioId, semanas);
    }
    @GetMapping("/usuarios/{usuarioId}/evolucao/detalhes")
    @RequireApiKey(minPlan=ApiAccessPlan.ALUNO)
    public Object detalheAluno(@PathVariable @Positive Long usuarioId,@RequestParam(defaultValue="8") int semanas,
            @RequestParam(defaultValue="EXERCICIO") senac.tsi.physique.services.DetalheEvolucaoService.Agrupamento agruparPor,@RequestParam(defaultValue="0") int page){
        access.requireUsuario(usuarioId);return detalhes.consultar(usuarioId,semanas,agruparPor,page);
    }
    @GetMapping("/profissional/alunos/{usuarioId}/evolucao/detalhes")
    public Object detalhePersonal(HttpServletRequest request,@PathVariable @Positive Long usuarioId,@RequestParam(defaultValue="8") int semanas,
            @RequestParam(defaultValue="EXERCICIO") senac.tsi.physique.services.DetalheEvolucaoService.Agrupamento agruparPor,@RequestParam(defaultValue="0") int page){
        vinculos.aluno(profissional.actor(request),usuarioId);return detalhes.consultar(usuarioId,semanas,agruparPor,page);
    }
}
