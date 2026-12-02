package senac.tsi.physique.profissional;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import senac.tsi.physique.repositories.UsuarioRepository;
import java.time.Instant;
import java.util.Locale;
import java.util.Objects;

@Service
public class PlanejamentoService {
    private final ProfissionalService profissionais;
    private final ProfissionalRepository identidades;
    private final VinculoProfissionalAlunoRepository vinculos;
    private final UsuarioRepository usuarios;
    private final MetodologiaProfissionalRepository metodologias;
    private final AvaliacaoAlunoRepository avaliacoes;
    public PlanejamentoService(ProfissionalService profissionais, ProfissionalRepository identidades, VinculoProfissionalAlunoRepository vinculos, UsuarioRepository usuarios,
            MetodologiaProfissionalRepository metodologias, AvaliacaoAlunoRepository avaliacoes) {
        this.profissionais = profissionais; this.identidades = identidades; this.vinculos = vinculos; this.usuarios = usuarios; this.metodologias = metodologias; this.avaliacoes = avaliacoes;
    }
    public record MetodologiaRequest(@NotBlank @Size(max=120) String nome, @NotBlank @Size(max=120) String objetivo,
            @NotBlank @Size(max=2000) String descricao, @Valid PadraoPrescricao padrao) {}
    public record MetodologiaResponse(Long id, String nome, String objetivo, String descricao, String versaoRegra, boolean ativo, Instant criadoEm,
            @JsonInclude(JsonInclude.Include.NON_NULL) PadraoPrescricao padrao) {
        static MetodologiaResponse from(MetodologiaProfissional m) { return new MetodologiaResponse(m.getId(), m.getNome(), m.getObjetivo(), m.getDescricao(), m.getVersaoRegra(), m.isAtivo(), m.getCriadoEm(), m.getPadrao()); }
    }
    public record AvaliacaoRequest(@PositiveOrZero Long versao, @NotBlank @Size(max=120) String objetivoAnterior,
            @NotBlank @Size(max=120) String objetivo, @Size(max=400) String experiencia,
            @Min(1) @Max(7) Integer diasSemana, @Min(5) @Max(240) Integer duracaoMinutos,
            @Size(max=120) String localTreino, @Size(max=2000) String restricoes, @Size(max=2000) String observacoes,
            @Positive Long metodologiaId) {}
    public record AvaliacaoResponse(boolean registrada, Long versao, String objetivoAtual, String objetivoRevisado, boolean revisaoNecessaria,
            String experiencia, Integer diasSemana, Integer duracaoMinutos, String localTreino, String restricoes, String observacoes,
            MetodologiaResponse metodologia, Instant atualizadoEm) {}
    private Long vinculo(Long profissionalId, Long usuarioId) {
        profissionais.identidade(profissionalId);
        return vinculos.findActiveId(profissionalId, usuarioId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Aluno não encontrado entre seus vínculos ativos"));
    }
    private AvaliacaoResponse response(String objetivo, AvaliacaoAluno a) {
        if (a == null) return new AvaliacaoResponse(false, null, objetivo, null, false, null, null, null, null, null, null, null, null);
        return new AvaliacaoResponse(true, a.getVersao(), objetivo, a.getObjetivoRevisado(), !Objects.equals(objetivo, a.getObjetivoRevisado()),
            a.getExperiencia(), a.getDiasSemana(), a.getDuracaoMinutos(), a.getLocalTreino(), a.getRestricoes(), a.getObservacoes(),
            a.getMetodologia() == null ? null : MetodologiaResponse.from(a.getMetodologia()), a.getAtualizadoEm());
    }
    @Transactional(readOnly=true)
    public ProfissionalService.Pagina<MetodologiaResponse> metodologias(Long profissionalId, int page) {
        profissionais.identidade(profissionalId);
        var list = metodologias.findByProfissionalIdAndAtivoTrue(profissionalId, PageRequest.of(page, 20, Sort.by("nome").and(Sort.by("id"))));
        return new ProfissionalService.Pagina<>(list.map(MetodologiaResponse::from).getContent(), list.getNumber(), list.getTotalPages(), list.getTotalElements());
    }
    @Transactional
    public MetodologiaResponse criarMetodologia(Long profissionalId, MetodologiaRequest request) {
        profissionais.identidade(profissionalId);
        if (metodologias.existsByProfissionalIdAndNomeChave(profissionalId, request.nome().trim().toLowerCase(Locale.ROOT)))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Já existe uma metodologia sua com este nome");
        // The verified active identity supplies the owner; request bodies never choose it.
        var owner = identidades.findByIdAndAtivoTrue(profissionalId).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Entre novamente como personal"));
        return MetodologiaResponse.from(metodologias.saveAndFlush(new MetodologiaProfissional(owner, request.nome(), request.objetivo(), request.descricao(), request.padrao())));
    }
    @Transactional(readOnly=true)
    public MetodologiaResponse metodologia(Long profissionalId, Long id) {
        profissionais.identidade(profissionalId);
        return MetodologiaResponse.from(metodologias.findByIdAndProfissionalId(id, profissionalId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Metodologia não encontrada entre as suas")));
    }
    @Transactional(readOnly=true)
    public AvaliacaoResponse avaliacao(Long profissionalId, Long usuarioId) {
        Long linkId = vinculo(profissionalId, usuarioId);
        var user = usuarios.findById(usuarioId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Aluno não encontrado"));
        return response(user.getObjetivo(), avaliacoes.findByVinculoId(linkId).orElse(null));
    }
    @Transactional
    public AvaliacaoResponse salvar(Long profissionalId, Long usuarioId, AvaliacaoRequest request) {
        Long linkId = vinculo(profissionalId, usuarioId);
        var user = usuarios.findByIdForUpdate(usuarioId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Aluno não encontrado"));
        var link = vinculos.findById(linkId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vínculo não encontrado"));
        if (!link.isAtivo()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Vínculo não está ativo");
        var existing = avaliacoes.findByVinculoId(linkId).orElse(null);
        if (!Objects.equals(existing == null ? null : existing.getVersao(), request.versao()) || !Objects.equals(user.getObjetivo(), request.objetivoAnterior()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A avaliação ou o objetivo foi atualizado. Recarregue os dados antes de salvar novamente.");
        MetodologiaProfissional m = null;
        if (request.metodologiaId() != null) {
            m = metodologias.findByIdAndProfissionalId(request.metodologiaId(), profissionalId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Metodologia não encontrada entre as suas"));
            boolean keepingPrevious = existing != null && existing.getMetodologia() != null && Objects.equals(existing.getMetodologia().getId(), m.getId());
            if (!m.isAtivo() && !keepingPrevious) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Metodologia indisponível para nova seleção");
        }
        var assessment = existing == null ? new AvaliacaoAluno(link) : existing;
        assessment.atualizar(request, m);
        user.setObjetivo(request.objetivo().trim());
        avaliacoes.saveAndFlush(assessment);
        return response(user.getObjetivo(), assessment);
    }
}
