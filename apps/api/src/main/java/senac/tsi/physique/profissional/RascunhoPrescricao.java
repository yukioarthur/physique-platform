package senac.tsi.physique.profissional;
import jakarta.persistence.*;
@Entity
@Table(name="rascunho_prescricao",uniqueConstraints=@UniqueConstraint(name="uk_rascunho_vinculo",columnNames="vinculo_id"))
public class RascunhoPrescricao {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Version private Long versao;
    @OneToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="vinculo_id",nullable=false) private VinculoProfissionalAluno vinculo;
    @Lob @Column(nullable=false, length=1_048_576) private String conteudo;
    protected RascunhoPrescricao() {}
    RascunhoPrescricao(VinculoProfissionalAluno v) { vinculo=v; }
    public Long getVersao() { return versao; }
    public String getConteudo() { return conteudo; }
    public void setConteudo(String value) { conteudo=value; }
}
