package senac.tsi.physique.profissional;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Immutable planning guidance, owned by a professional; not an executable calculation rule. */
@Entity
@Table(name = "metodologia_profissional", uniqueConstraints = @UniqueConstraint(name = "uk_metodologia_profissional_nome", columnNames = {"profissional_id", "nome_chave"}))
public class MetodologiaProfissional {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "profissional_id", nullable = false) private Profissional profissional;
    @Column(nullable = false, length = 120) private String nome;
    @Column(name = "nome_chave", nullable = false, length = 120) private String nomeChave;
    @Column(nullable = false, length = 120) private String objetivo;
    @Column(nullable = false, length = 2000) private String descricao;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "padrao_prescricao") private PadraoPrescricao padrao;
    @Column(name = "versao_regra", nullable = false, length = 40) private String versaoRegra = "REGISTRO_MANUAL_V1";
    @Column(nullable = false) private boolean ativo = true;
    @Column(name = "criado_em", nullable = false, updatable = false) private Instant criadoEm = Instant.now().truncatedTo(ChronoUnit.MICROS);
    protected MetodologiaProfissional() {}
    public MetodologiaProfissional(Profissional profissional, String nome, String objetivo, String descricao) {
        this(profissional, nome, objetivo, descricao, null);
    }
    public MetodologiaProfissional(Profissional profissional, String nome, String objetivo, String descricao, PadraoPrescricao padrao) {
        this.profissional = profissional; this.nome = nome.trim(); this.nomeChave = nome.trim().toLowerCase(Locale.ROOT);
        this.objetivo = objetivo.trim(); this.descricao = descricao.trim();
        this.padrao = padrao;
        if (this.nomeChave.length() > 120) throw new IllegalArgumentException("Nome da metodologia excede o limite permitido");
    }
    public Long getId() { return id; }
    public String getNome() { return nome; }
    public String getObjetivo() { return objetivo; }
    public String getDescricao() { return descricao; }
    public PadraoPrescricao getPadrao() { return padrao; }
    public String getVersaoRegra() { return versaoRegra; }
    public boolean isAtivo() { return ativo; }
    public Instant getCriadoEm() { return criadoEm; }
    public void setAtivo(boolean ativo) { this.ativo = ativo; }
}
