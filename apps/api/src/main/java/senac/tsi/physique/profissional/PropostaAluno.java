package senac.tsi.physique.profissional;

import jakarta.persistence.*;
import java.time.Instant;
import senac.tsi.physique.entities.Usuario;

@Entity
@Table(name="proposta_aluno", uniqueConstraints={
    @UniqueConstraint(name="uk_proposta_operacao",columnNames={"profissional_id","operacao"}),
    @UniqueConstraint(name="uk_proposta_aluno",columnNames={"profissional_id","aluno_id"})},
    indexes={@Index(name="idx_proposta_carteira",columnList="profissional_id,estado,criado_em,id"),
             @Index(name="idx_proposta_aluno",columnList="aluno_id,criado_em,id")})
public class PropostaAluno {
    public enum Estado { PENDENTE, APROVADA, RECUSADA, CANCELADA }
    public enum Origem { LEAD, ALUNO }
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Version private Long versao;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="profissional_id",nullable=false) private Profissional profissional;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="aluno_id") private Usuario aluno;
    @Column(nullable=false,length=36) private String operacao;
    @Column(nullable=false,length=120) private String nome;
    @Column(nullable=false,length=120) private String servico;
    @Column(length=15) private String whatsapp;
    @Enumerated(EnumType.STRING) @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.VARCHAR)
    @Column(nullable=false,length=12) private Origem origem;
    @Enumerated(EnumType.STRING) @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.VARCHAR)
    @Column(nullable=false,length=12) private Estado estado=Estado.PENDENTE;
    @Column(name="criado_em",nullable=false) private Instant criadoEm;
    @Column(name="decidido_em") private Instant decididoEm;
    @Column(name="versao_decidida") private Long versaoDecidida;
    protected PropostaAluno() {}
    PropostaAluno(Profissional professional, Usuario student, String operation, String name, String service, String phone, Instant now) {
        profissional=professional; aluno=student; operacao=operation; nome=name; servico=service; whatsapp=phone;
        origem=student==null?Origem.LEAD:Origem.ALUNO; criadoEm=now;
    }
    public Long getId(){return id;} public Long getVersao(){return versao;}
    public Profissional getProfissional(){return profissional;} public Usuario getAluno(){return aluno;}
    public String getOperacao(){return operacao;} public String getNome(){return nome;}
    public String getServico(){return servico;} public String getWhatsapp(){return whatsapp;}
    public Origem getOrigem(){return origem;} public Estado getEstado(){return estado;}
    public Instant getCriadoEm(){return criadoEm;} public Instant getDecididoEm(){return decididoEm;}
    public Long getVersaoDecidida(){return versaoDecidida;}
    void decidir(Estado state, Instant now){versaoDecidida=versao; estado=state; decididoEm=now;}
}
