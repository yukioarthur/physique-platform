package senac.tsi.physique.profissional;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;

@RestController
@RequestMapping("/profissional/painel")
public class PainelProfissionalController {
    private final ProfissionalController access;
    private final PainelProfissionalService service;
    private final CarteiraPainelService collections;
    public PainelProfissionalController(ProfissionalController access, PainelProfissionalService service, CarteiraPainelService collections) {
        this.access = access;
        this.service = service;
        this.collections = collections;
    }

    @GetMapping
    public PainelProfissionalService.Painel consultar(HttpServletRequest request,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim,
            @RequestParam(defaultValue = "INTERVALO") PainelProfissionalService.Comparacao comparacao) {
        return service.consultar(access.actor(request), inicio, fim, comparacao);
    }

    @GetMapping("/carteira")
    public ProfissionalService.Pagina<CarteiraPainelService.Aluno> carteira(HttpServletRequest request,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="10") int size,
            @RequestParam(defaultValue="") String q, @RequestParam(required=false) CarteiraPainelService.Situacao situacao,
            @RequestParam(required=false) CarteiraPainelService.Codigo etiqueta,
            @RequestParam(defaultValue="PRIORIDADE") CarteiraPainelService.Ordem ordem,
            @RequestParam(defaultValue="false") boolean apenasPendencias) {
        return collections.carteira(access.actor(request), inicio, fim, page, size, q, situacao, etiqueta, ordem, apenasPendencias);
    }

    @GetMapping("/ranking")
    public ProfissionalService.Pagina<CarteiraPainelService.Posicao> ranking(HttpServletRequest request,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="10") int size,
            @RequestParam(defaultValue="SESSOES") CarteiraPainelService.Metrica metrica) {
        return collections.ranking(access.actor(request), inicio, fim, page, size, metrica);
    }

    @GetMapping("/recentes")
    public ProfissionalService.Pagina<CarteiraPainelService.Recente> recentes(HttpServletRequest request,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="10") int size) {
        return collections.recentes(access.actor(request), inicio, fim, page, size);
    }
}
