package senac.tsi.physique.profissional;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/profissional/financeiro")
public class FinanceiroController {
    private final FinanceiroService service;private final ProfissionalController access;
    public FinanceiroController(FinanceiroService service,ProfissionalController access){this.service=service;this.access=access;}
    @GetMapping public Object listar(HttpServletRequest r,@RequestParam(defaultValue="TODOS") FinanceiroService.Filtro filtro,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="10") int size){return service.listar(access.actor(r),filtro,page,size);}
    @PostMapping public FinanceiroService.Entrada criar(HttpServletRequest r,@Valid @RequestBody FinanceiroService.Criar body){Long p=access.actor(r);access.write(r);return service.criar(p,body);}
    @GetMapping("/{id}/movimentos") public Object movimentos(HttpServletRequest r,@PathVariable Long id,@RequestParam(defaultValue="0") int page){return service.movimentos(access.actor(r),id,page);}
    @PostMapping("/{id}/movimentos") public FinanceiroService.Recibo mover(HttpServletRequest r,@PathVariable Long id,@Valid @RequestBody FinanceiroService.Mover body){Long p=access.actor(r);access.write(r);return service.mover(p,id,body);}
}
