package senac.tsi.physique.profissional;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import senac.tsi.physique.dto.UsuarioRequest;
import senac.tsi.physique.dto.UsuarioResponse;
import senac.tsi.physique.dto.ResultadoTreinoResponse;
import senac.tsi.physique.entities.Usuario;
import senac.tsi.physique.repositories.UsuarioRepository;
import senac.tsi.physique.repositories.ResultadoTreinoRepository;
import senac.tsi.physique.services.PasswordService;
import java.util.List;
import java.util.Locale;

@Service
public class ProfissionalService {
    private final ProfissionalRepository profissionais;
    private final VinculoProfissionalAlunoRepository vinculos;
    private final UsuarioRepository usuarios;
    private final ResultadoTreinoRepository resultados;
    private final PasswordService passwords;
    // Equal work for unknown emails; never compare plaintext credentials.
    private final String dummyHash;
    public ProfissionalService(ProfissionalRepository profissionais, VinculoProfissionalAlunoRepository vinculos,
            UsuarioRepository usuarios, ResultadoTreinoRepository resultados, PasswordService passwords) {
        this.profissionais = profissionais; this.vinculos = vinculos; this.usuarios = usuarios; this.resultados = resultados; this.passwords = passwords;
        dummyHash = passwords.encode("not-a-real-account-password");
    }
    public record Identidade(Long id, String nome, String email) {
        static Identidade from(Profissional p) { return new Identidade(p.getId(), p.getNome(), p.getEmail()); }
    }
    public record Pagina<T>(List<T> items, int page, int totalPages, long totalElements) {}
    public enum OrdemAlunos { NOME_ASC, NOME_DESC }
    @Transactional(readOnly = true)
    public Identidade autenticar(String email, String senha) {
        var p = profissionais.findByEmail(email.trim().toLowerCase(Locale.ROOT)).orElse(null);
        boolean matches = passwords.matches(senha, p == null ? dummyHash : p.getSenhaHash());
        if (p == null || !p.isAtivo() || !matches) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "E-mail ou senha inválidos");
        return Identidade.from(p);
    }
    @Transactional(readOnly = true)
    public Identidade identidade(Long id) {
        return Identidade.from(profissionais.findByIdAndAtivoTrue(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Entre novamente como personal")));
    }
    @Transactional(readOnly = true)
    public Pagina<UsuarioResponse> alunos(Long profissionalId, int page, int size, String query, OrdemAlunos ordem) {
        identidade(profissionalId);
        var direction = ordem == OrdemAlunos.NOME_DESC ? Sort.Direction.DESC : Sort.Direction.ASC;
        var pageable = PageRequest.of(page, size, Sort.by(direction, "usuario.nome").and(Sort.by("usuario.id")));
        var text = query.strip().toLowerCase(Locale.ROOT);
        var found = text.isEmpty()
            ? vinculos.findByProfissionalIdAndAtivoTrue(profissionalId, pageable)
            : vinculos.buscarAlunosAtivos(profissionalId, "%" + text.replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%", pageable);
        return new Pagina<>(found.map(v -> UsuarioResponse.from(v.getUsuario())).getContent(), found.getNumber(), found.getTotalPages(), found.getTotalElements());
    }
    private Usuario autorizado(Long profissionalId, Long usuarioId) {
        identidade(profissionalId);
        return vinculos.findByProfissionalIdAndUsuarioIdAndAtivoTrue(profissionalId, usuarioId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Aluno não encontrado entre seus vínculos ativos")).getUsuario();
    }
    @Transactional(readOnly = true)
    public UsuarioResponse aluno(Long profissionalId, Long usuarioId) { return UsuarioResponse.from(autorizado(profissionalId, usuarioId)); }
    @Transactional(readOnly = true)
    public Pagina<ResultadoTreinoResponse> historico(Long profissionalId, Long usuarioId, int page) {
        autorizado(profissionalId, usuarioId);
        var found = resultados.findByUsuarioId(usuarioId, PageRequest.of(page, 10, Sort.by(Sort.Direction.DESC, "data", "id")));
        return new Pagina<>(found.map(ResultadoTreinoResponse::from).getContent(), found.getNumber(), found.getTotalPages(), found.getTotalElements());
    }
    @Transactional
    public UsuarioResponse criarAluno(Long profissionalId, UsuarioRequest request) {
        var p = profissionais.findByIdAndAtivoTrue(profissionalId).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Entre novamente como personal"));
        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);
        if (usuarios.existsByEmailIgnoreCase(email)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Já existe uma conta com este e-mail. Nenhum vínculo foi criado; vincular contas existentes exige autorização própria.");
        if (!Double.isFinite(request.getPesoCorporal())) throw new IllegalArgumentException("Informe um peso corporal válido");
        var u = usuarios.saveAndFlush(new Usuario(request.getNome().trim(), email, passwords.encode(request.getSenha()), request.getIdade(), request.getObjetivo().trim(), request.getPesoCorporal()));
        vinculos.saveAndFlush(new VinculoProfissionalAluno(p, u));
        return UsuarioResponse.from(u);
    }
}
