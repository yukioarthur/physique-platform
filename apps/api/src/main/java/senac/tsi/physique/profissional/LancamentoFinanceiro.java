package senac.tsi.physique.profissional;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.*;

@Entity @Table(name="financeiro_lancamento",uniqueConstraints=@UniqueConstraint(name="uk_financeiro_operacao",columnNames={"profissional_id","operacao"}),
    indexes=@Index(name="idx_financeiro_carteira",columnList="profissional_id,vencimento,id"))
public class LancamentoFinanceiro {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Version private Long versao;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="profissional_id",nullable=false) private Profissional profissional;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="vinculo_id",nullable=false) private VinculoProfissionalAluno vinculo;
    @Column(nullable=false,length=36) private String operacao;
    @Column(nullable=false,length=120) private String nome;
    @Column(nullable=false,length=120) private String descricao;
    @Column(nullable=false) private LocalDate emissao;
    @Column(nullable=false) private LocalDate vencimento;
    @Column(nullable=false,precision=12,scale=2) private BigDecimal valor;
    @Column(nullable=false,precision=12,scale=2) private BigDecimal recebido=BigDecimal.ZERO.setScale(2);
    @Column(nullable=false,precision=12,scale=2) private BigDecimal cancelado=BigDecimal.ZERO.setScale(2);
    @Column(name="registrado_em",nullable=false) private Instant registradoEm;
    protected LancamentoFinanceiro(){}
    LancamentoFinanceiro(Profissional p,VinculoProfissionalAluno v,String op,String description,LocalDate issued,LocalDate due,BigDecimal amount,Instant now){
        profissional=p;vinculo=v;operacao=op;nome=v.getUsuario().getNome();descricao=description;emissao=issued;vencimento=due;valor=amount;registradoEm=now;
    }
    public Long getId(){return id;}public Long getVersao(){return versao;}public Profissional getProfissional(){return profissional;}
    public VinculoProfissionalAluno getVinculo(){return vinculo;}public String getOperacao(){return operacao;}public String getNome(){return nome;}
    public String getDescricao(){return descricao;}public LocalDate getEmissao(){return emissao;}public LocalDate getVencimento(){return vencimento;}
    public BigDecimal getValor(){return valor;}public BigDecimal getRecebido(){return recebido;}public BigDecimal getCancelado(){return cancelado;}
    public BigDecimal saldo(){return valor.subtract(recebido).subtract(cancelado);}
    void aplicar(MovimentoFinanceiro.Tipo type,BigDecimal amount){if(type==MovimentoFinanceiro.Tipo.RECEBIMENTO)recebido=recebido.add(amount);else cancelado=cancelado.add(amount);}
}
