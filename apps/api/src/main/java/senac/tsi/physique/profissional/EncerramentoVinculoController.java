package senac.tsi.physique.profissional;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;
@RestController
public class EncerramentoVinculoController {
    public record Pedido(@NotNull UUID operacao){}
    private final EncerramentoVinculoService service;private final ProfissionalController access;
    public EncerramentoVinculoController(EncerramentoVinculoService service,ProfissionalController access){this.service=service;this.access=access;}
    @PutMapping("/profissional/alunos/{id}/encerramento")
    public EncerramentoVinculoService.Recibo encerrar(HttpServletRequest r,@PathVariable Long id,@Valid @RequestBody Pedido body){Long p=access.actor(r);access.write(r);return service.encerrar(p,id,body.operacao());}
}
