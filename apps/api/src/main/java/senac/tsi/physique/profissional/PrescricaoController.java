package senac.tsi.physique.profissional;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.validation.annotation.Validated;
@RestController @Validated @RequestMapping("/profissional")
public class PrescricaoController {
    private final ProfissionalController access;
    private final PrescricaoService service;
    public PrescricaoController(ProfissionalController a,PrescricaoService s) { access=a; service=s; }
    @GetMapping("/exercicios")
    public ProfissionalService.Pagina<PrescricaoService.ExercicioResumo> catalogo(HttpServletRequest r,@RequestParam(defaultValue="") @Size(max=120) String q,@RequestParam(defaultValue="0") @Min(0) @Max(100000) int page) { return service.catalogo(access.actor(r),q,page); }
    @GetMapping("/alunos/{id}/prescricao")
    public PrescricaoService.Rascunho ler(HttpServletRequest r,@PathVariable @Positive Long id) { return service.ler(access.actor(r),id); }
    @PutMapping(value="/alunos/{id}/prescricao",consumes="application/json")
    public PrescricaoService.Rascunho salvar(HttpServletRequest r,@PathVariable @Positive Long id,@Valid @RequestBody PrescricaoService.Salvar body) { Long p=access.actor(r); access.write(r); return service.salvar(p,id,body); }
    @PostMapping(value="/alunos/{id}/prescricao/publicacoes",consumes="application/json")
    public PrescricaoService.Publicado publicar(HttpServletRequest r,@PathVariable @Positive Long id,@Valid @RequestBody PrescricaoService.Publicar body) { Long p=access.actor(r); access.write(r); return service.publicar(p,id,body); }
}
