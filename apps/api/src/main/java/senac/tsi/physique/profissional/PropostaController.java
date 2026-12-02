package senac.tsi.physique.profissional;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import senac.tsi.physique.apikey.*;

@RestController
public class PropostaController {
    @ModelAttribute public void privateResponse(jakarta.servlet.http.HttpServletResponse response){response.setHeader("Cache-Control","no-store");}
    private final PropostaService service; private final ProfissionalController professionals; private final ResourceAccessPolicy students;
    public PropostaController(PropostaService service,ProfissionalController professionals,ResourceAccessPolicy students){this.service=service;this.professionals=professionals;this.students=students;}
    @GetMapping("/profissional/propostas")
    public Object listar(HttpServletRequest request,@RequestParam(required=false) PropostaAluno.Estado estado,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="5") int size){return service.listar(professionals.actor(request),estado,page,size);}
    @PostMapping("/profissional/propostas")
    public PropostaService.Resposta lead(HttpServletRequest request,@Valid @RequestBody PropostaService.Lead body){Long personal=professionals.actor(request);professionals.write(request);return service.criarLead(personal,body);}
    @PutMapping("/profissional/propostas/{id}/decisao")
    public PropostaService.Resposta decidir(HttpServletRequest request,@PathVariable Long id,@Valid @RequestBody PropostaService.Decisao body){Long personal=professionals.actor(request);professionals.write(request);return service.decidir(personal,id,body);}
    private Long student(){Long id=students.current().getUsuarioId();if(id==null)throw new ResourceAccessDeniedException();return id;}
    @GetMapping("/aluno/propostas") @RequireApiKey(minPlan=ApiAccessPlan.ALUNO)
    public Object minhas(@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="10") int size){
        var found=service.listarAluno(student(),page,size);
        return java.util.Map.of("items",found.items(),"page",found.page(),"totalPages",found.totalPages(),"totalElements",found.totalElements(),"codigoApresentacaoDisponivel",true);
    }
    @PostMapping("/aluno/propostas") @RequireApiKey(minPlan=ApiAccessPlan.ALUNO)
    public PropostaService.Resposta solicitar(@Valid @RequestBody PropostaService.Solicitacao body){return service.solicitar(student(),body);}
    @DeleteMapping("/aluno/propostas/{id}") @RequireApiKey(minPlan=ApiAccessPlan.ALUNO)
    public PropostaService.Resposta cancelar(@PathVariable Long id){return service.cancelar(student(),id);}
}
