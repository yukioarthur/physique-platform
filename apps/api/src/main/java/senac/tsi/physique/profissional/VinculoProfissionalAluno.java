package senac.tsi.physique.profissional;

import jakarta.persistence.*;
import senac.tsi.physique.entities.Usuario;
import java.time.Instant;

@Entity
@Table(name = "profissional_aluno", uniqueConstraints = @UniqueConstraint(name = "uk_profissional_aluno", columnNames = {"profissional_id", "usuario_id"}))
public class VinculoProfissionalAluno {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "profissional_id", nullable = false) private Profissional profissional;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "usuario_id", nullable = false) private Usuario usuario;
    @Column(nullable = false) private boolean ativo = true;
    @Column(name = "criado_em", nullable = false, updatable = false) private Instant criadoEm = Instant.now();
    @Column(name="encerrado_em") private Instant encerradoEm;
    @Column(name="encerramento_operacao",length=36) private String encerramentoOperacao;
    protected VinculoProfissionalAluno() {}
    public VinculoProfissionalAluno(Profissional profissional, Usuario usuario) { this.profissional = profissional; this.usuario = usuario; }
    public Usuario getUsuario() { return usuario; }
    public boolean isAtivo() { return ativo; }
    public void setAtivo(boolean ativo) { this.ativo = ativo; }
    public Instant getEncerradoEm(){return encerradoEm;}
    public String getEncerramentoOperacao(){return encerramentoOperacao;}
    void encerrar(Instant now,String operation){ativo=false;encerradoEm=now;encerramentoOperacao=operation;}
}
