package senac.tsi.physique.profissional;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

/** Current assessment of this relationship; the reviewed goal is a snapshot, not a second current goal. */
@Entity
@Table(name = "avaliacao_aluno", uniqueConstraints = @UniqueConstraint(name = "uk_avaliacao_vinculo", columnNames = "vinculo_id"))
public class AvaliacaoAluno {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Version private Long versao;
    @OneToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "vinculo_id", nullable = false) private VinculoProfissionalAluno vinculo;
    @Column(name = "objetivo_revisado", nullable = false, length = 120) private String objetivoRevisado;
    @Column(length = 400) private String experiencia;
    private Integer diasSemana;
    private Integer duracaoMinutos;
    @Column(length = 120) private String localTreino;
    @Column(length = 2000) private String restricoes;
    @Column(length = 2000) private String observacoes;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "metodologia_id") private MetodologiaProfissional metodologia;
    @Column(name = "criado_em", nullable = false, updatable = false) private Instant criadoEm = Instant.now().truncatedTo(ChronoUnit.MICROS);
    @Column(name = "atualizado_em", nullable = false) private Instant atualizadoEm = Instant.now().truncatedTo(ChronoUnit.MICROS);
    protected AvaliacaoAluno() {}
    public AvaliacaoAluno(VinculoProfissionalAluno vinculo) { this.vinculo = vinculo; }
    public void atualizar(PlanejamentoService.AvaliacaoRequest r, MetodologiaProfissional metodologia) {
        objetivoRevisado = r.objetivo().trim(); experiencia = text(r.experiencia()); diasSemana = r.diasSemana(); duracaoMinutos = r.duracaoMinutos();
        localTreino = text(r.localTreino()); restricoes = text(r.restricoes()); observacoes = text(r.observacoes()); this.metodologia = metodologia; atualizadoEm = Instant.now().truncatedTo(ChronoUnit.MICROS);
    }
    private static String text(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    public Long getVersao() { return versao; }
    public String getObjetivoRevisado() { return objetivoRevisado; }
    public String getExperiencia() { return experiencia; }
    public Integer getDiasSemana() { return diasSemana; }
    public Integer getDuracaoMinutos() { return duracaoMinutos; }
    public String getLocalTreino() { return localTreino; }
    public String getRestricoes() { return restricoes; }
    public String getObservacoes() { return observacoes; }
    public MetodologiaProfissional getMetodologia() { return metodologia; }
    public Instant getAtualizadoEm() { return atualizadoEm; }
}
