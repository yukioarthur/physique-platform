package senac.tsi.physique.profissional;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.*;

@Entity @Table(name="financeiro_movimento",uniqueConstraints=@UniqueConstraint(name="uk_movimento_operacao",columnNames={"lancamento_id","operacao"}),
    indexes=@Index(name="idx_movimento_data",columnList="lancamento_id,data,id"))
public class MovimentoFinanceiro {
    public enum Tipo {RECEBIMENTO,CANCELAMENTO}
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="lancamento_id",nullable=false) private LancamentoFinanceiro lancamento;
    @Column(nullable=false,length=36) private String operacao;
    @Column(name="versao_base",nullable=false) private Long versaoBase;
    @Enumerated(EnumType.STRING) @org.hibernate.annotations.JdbcTypeCode(org.hibernate.type.SqlTypes.VARCHAR)
    @Column(nullable=false,length=15) private Tipo tipo;
    @Column(nullable=false,precision=12,scale=2) private BigDecimal valor;
    @Column(nullable=false) private LocalDate data;
    @Column(name="registrado_em",nullable=false) private Instant registradoEm;
    @Column(name="saldo_apos",nullable=false,precision=12,scale=2) private BigDecimal saldoApos;
    protected MovimentoFinanceiro(){}
    MovimentoFinanceiro(LancamentoFinanceiro title,String op,Long version,Tipo type,BigDecimal amount,LocalDate date,Instant now){
        lancamento=title;operacao=op;versaoBase=version;tipo=type;valor=amount;data=date;registradoEm=now;saldoApos=title.saldo();
    }
    public Long getId(){return id;}public LancamentoFinanceiro getLancamento(){return lancamento;}public String getOperacao(){return operacao;}
    public Long getVersaoBase(){return versaoBase;}public Tipo getTipo(){return tipo;}public BigDecimal getValor(){return valor;}
    public LocalDate getData(){return data;}public Instant getRegistradoEm(){return registradoEm;}public BigDecimal getSaldoApos(){return saldoApos;}
}
