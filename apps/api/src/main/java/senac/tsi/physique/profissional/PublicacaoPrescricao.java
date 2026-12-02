package senac.tsi.physique.profissional;
import jakarta.persistence.*;
import java.time.Instant;
import senac.tsi.physique.entities.PlanoTreino;
@Entity
@Table(name="publicacao_prescricao",uniqueConstraints=@UniqueConstraint(name="uk_publicacao_operacao",columnNames={"vinculo_id","operacao"}))
public class PublicacaoPrescricao {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="vinculo_id",nullable=false) private VinculoProfissionalAluno vinculo;
    @Column(nullable=false,length=36) private String operacao;
    @Column(nullable=false) private Long versao;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="plano_id",nullable=false) private PlanoTreino plano;
    @Column(nullable=false) private Instant criadoEm=Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
    @Column(name="vigencia_inicio") private java.time.LocalDate vigenciaInicio;
    @Column(name="vigencia_fim") private java.time.LocalDate vigenciaFim;
    @Column(name="aviso_dias") private Integer avisoDias;
    protected PublicacaoPrescricao() {}
    PublicacaoPrescricao(VinculoProfissionalAluno v,String op,Long version,PlanoTreino p) { this(v,op,version,p,null,null,null); }
    PublicacaoPrescricao(VinculoProfissionalAluno v,String op,Long version,PlanoTreino p,java.time.LocalDate start,java.time.LocalDate end,Integer days) {
        vinculo=v; operacao=op; versao=version; plano=p; vigenciaInicio=start; vigenciaFim=end; avisoDias=days;
    }
    public Long getId() { return id; }
    public Long getVersao() { return versao; }
    public PlanoTreino getPlano() { return plano; }
    public Instant getCriadoEm() { return criadoEm; }
    public java.time.LocalDate getVigenciaInicio(){return vigenciaInicio;}
    public java.time.LocalDate getVigenciaFim(){return vigenciaFim;}
    public Integer getAvisoDias(){return avisoDias;}
}
