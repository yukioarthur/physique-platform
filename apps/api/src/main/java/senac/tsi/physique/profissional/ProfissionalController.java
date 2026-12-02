package senac.tsi.physique.profissional;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import senac.tsi.physique.dto.LoginRequest;
import senac.tsi.physique.dto.UsuarioRequest;
import senac.tsi.physique.dto.UsuarioResponse;
import senac.tsi.physique.dto.ResultadoTreinoResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

@RestController
@RequestMapping("/profissional")
@Validated
public class ProfissionalController {
    private static final String ID = "physique.profissional.id", CSRF = "physique.profissional.csrf";
    private final ProfissionalService service;
    private final PlanejamentoService planejamento;
    private final AutenticacaoMobile mobile;
    private final senac.tsi.physique.auth.LoginProtection loginProtection;
    private final senac.tsi.physique.services.HistoricoSeriesService historicoSeries;
    private final SecureRandom random = new SecureRandom();
    public ProfissionalController(ProfissionalService service, PlanejamentoService planejamento, AutenticacaoMobile mobile, senac.tsi.physique.services.HistoricoSeriesService historicoSeries, senac.tsi.physique.auth.LoginProtection loginProtection) { this.service = service; this.planejamento = planejamento; this.mobile=mobile; this.historicoSeries=historicoSeries; this.loginProtection=loginProtection; }
    public record Sessao(ProfissionalService.Identidade profissional, String csrfToken) {}
    private String token(HttpSession session) {
        synchronized (session) {
            if (!(session.getAttribute(CSRF) instanceof String)) {
                byte[] bytes = new byte[32]; random.nextBytes(bytes);
                session.setAttribute(CSRF, Base64.getUrlEncoder().withoutPadding().encodeToString(bytes));
            }
            return (String) session.getAttribute(CSRF);
        }
    }
    private HttpSession csrf(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        String supplied = request.getHeader("X-CSRF-Token");
        Object expected = session == null ? null : session.getAttribute(CSRF);
        if (!(expected instanceof String value) || supplied == null || supplied.length() > 128 ||
            !MessageDigest.isEqual(value.getBytes(StandardCharsets.UTF_8), supplied.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Atualize o acesso antes de enviar novamente");
        }
        return session;
    }
    public Long actor(HttpServletRequest request) {
        if (request.getAttribute(AutenticacaoMobile.ATOR) instanceof Long mobileId) { service.identidade(mobileId); return mobileId; }
        HttpSession session = request.getSession(false);
        if (session == null || !(session.getAttribute(ID) instanceof Long id)) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Entre como personal");
        service.identidade(id);
        return id;
    }
    public void write(HttpServletRequest request) { if (!(request.getAttribute(AutenticacaoMobile.ATOR) instanceof Long)) csrf(request); }
    @PostMapping(value="/mobile/login",consumes="application/json")
    public AutenticacaoMobile.Login mobileLogin(@Valid @RequestBody LoginRequest body, HttpServletRequest request) { return loginProtection.execute(request.getRemoteAddr(), "personal", body.getEmail(), () -> mobile.login(body.getEmail(),body.getSenha())); }
    @GetMapping("/mobile/sessao")
    public ProfissionalService.Identidade mobileSession(HttpServletRequest request) {
        if (!(request.getAttribute(AutenticacaoMobile.ATOR) instanceof Long)) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Entre no aplicativo como personal");
        return service.identidade(actor(request));
    }
    @PostMapping("/mobile/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void mobileLogout(HttpServletRequest request) {
        mobileSession(request); mobile.sair((String)request.getAttribute(AutenticacaoMobile.HASH));
    }
    @GetMapping("/sessao")
    public Sessao sessao(HttpServletRequest request) {
        HttpSession session = request.getSession(true);
        ProfissionalService.Identidade identity = null;
        if (session.getAttribute(ID) instanceof Long id) {
            try { identity = service.identidade(id); }
            catch (ResponseStatusException ex) {
                if (ex.getStatusCode().value() != 401) throw ex;
                session.invalidate(); session = request.getSession(true);
            }
        }
        return new Sessao(identity, token(session));
    }
    @PostMapping(value = "/auth/login", consumes = "application/json")
    public Sessao login(@Valid @RequestBody LoginRequest body, HttpServletRequest request) {
        HttpSession session = csrf(request);
        var identity = loginProtection.execute(request.getRemoteAddr(), "personal", body.getEmail(), () -> service.autenticar(body.getEmail(), body.getSenha()));
        request.changeSessionId();
        session.setAttribute(ID, identity.id()); session.removeAttribute(CSRF);
        return new Sessao(identity, token(session));
    }
    @PostMapping("/auth/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletRequest request) { csrf(request).invalidate(); }
    @GetMapping("/alunos")
    public ProfissionalService.Pagina<UsuarioResponse> alunos(HttpServletRequest request,
            @RequestParam(defaultValue = "0") @Min(0) @Max(100000) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(20) int size,
            @RequestParam(defaultValue = "") @Size(max = 120) String q,
            @RequestParam(defaultValue = "NOME_ASC") ProfissionalService.OrdemAlunos ordem) {
        return service.alunos(actor(request), page, size, q, ordem);
    }
    @GetMapping("/alunos/{id}")
    public UsuarioResponse aluno(HttpServletRequest request, @PathVariable @Positive Long id) { return service.aluno(actor(request), id); }
    @GetMapping("/alunos/{id}/historico")
    public ProfissionalService.Pagina<ResultadoTreinoResponse> historico(HttpServletRequest request, @PathVariable @Positive Long id,
            @RequestParam(defaultValue = "0") @Min(0) @Max(100000) int page) { return service.historico(actor(request), id, page); }
    @GetMapping("/alunos/{id}/historico/{resultadoId}/series")
    public senac.tsi.physique.dto.SeriesExecutadasResponse series(HttpServletRequest request, @PathVariable @Positive Long id,
            @PathVariable @Positive Long resultadoId, @RequestParam(defaultValue="0") @Min(0) @Max(100000) int page) {
        service.aluno(actor(request), id);
        return historicoSeries.listar(id, resultadoId, page);
    }
    @PostMapping(value = "/alunos", consumes = "application/json")
    public ResponseEntity<UsuarioResponse> criar(@Valid @RequestBody UsuarioRequest body, HttpServletRequest request) {
        Long id = actor(request); write(request);
        var aluno = service.criarAluno(id, body);
        return ResponseEntity.created(java.net.URI.create("/profissional/alunos/" + aluno.id())).body(aluno);
    }
    @GetMapping("/metodologias")
    public ProfissionalService.Pagina<PlanejamentoService.MetodologiaResponse> metodologias(HttpServletRequest request,
            @RequestParam(defaultValue="0") @Min(0) @Max(100000) int page) { return planejamento.metodologias(actor(request), page); }
    @GetMapping("/metodologias/{id}")
    public PlanejamentoService.MetodologiaResponse metodologia(HttpServletRequest request, @PathVariable @Positive Long id) {
        return planejamento.metodologia(actor(request), id);
    }
    @PostMapping(value="/metodologias", consumes="application/json")
    public ResponseEntity<PlanejamentoService.MetodologiaResponse> criarMetodologia(@Valid @RequestBody PlanejamentoService.MetodologiaRequest body, HttpServletRequest request) {
        Long id = actor(request); write(request);
        var result = planejamento.criarMetodologia(id, body);
        return ResponseEntity.created(java.net.URI.create("/profissional/metodologias/" + result.id())).body(result);
    }
    @GetMapping("/alunos/{id}/avaliacao")
    public PlanejamentoService.AvaliacaoResponse avaliacao(HttpServletRequest request, @PathVariable @Positive Long id) {
        return planejamento.avaliacao(actor(request), id);
    }
    @PutMapping(value="/alunos/{id}/avaliacao", consumes="application/json")
    public PlanejamentoService.AvaliacaoResponse salvarAvaliacao(@Valid @RequestBody PlanejamentoService.AvaliacaoRequest body,
            HttpServletRequest request, @PathVariable @Positive Long id) {
        Long owner = actor(request); write(request);
        return planejamento.salvar(owner, id, body);
    }
}
