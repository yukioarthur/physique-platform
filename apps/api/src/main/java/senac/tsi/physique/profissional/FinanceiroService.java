package senac.tsi.physique.profissional;

import jakarta.validation.constraints.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import senac.tsi.physique.repositories.UsuarioRepository;
import java.math.*;
import java.time.*;
import java.util.*;

@Service @Transactional(readOnly=true)
public class FinanceiroService {
    public enum Filtro {TODOS,ABERTOS,ENCERRADOS}
    public record Criar(@NotNull UUID operacao,@NotNull @Positive Long alunoId,@NotBlank @Size(max=120) String descricao,
        @NotNull LocalDate emissao,@NotNull LocalDate vencimento,@NotNull @DecimalMin("0.01") @Digits(integer=10,fraction=2) BigDecimal valor){}
    public record Mover(@NotNull UUID operacao,@NotNull @PositiveOrZero Long versao,@NotNull MovimentoFinanceiro.Tipo tipo,
        @NotNull @DecimalMin("0.01") @Digits(integer=10,fraction=2) BigDecimal valor,@NotNull LocalDate data){}
    public record Entrada(Long id,Long versao,Long alunoId,String nome,String descricao,LocalDate emissao,LocalDate vencimento,
        BigDecimal valor,BigDecimal recebido,BigDecimal cancelado,BigDecimal saldo,boolean vinculoAtivo){}
    public record Recibo(Long id,Long lancamentoId,String operacao,Long versaoBase,MovimentoFinanceiro.Tipo tipo,BigDecimal valor,LocalDate data,Instant registradoEm,BigDecimal saldoApos){}
    private final FinanceiroRepository titles;private final MovimentoFinanceiroRepository movements;
    private final ProfissionalService identity;private final ProfissionalRepository professionals;
    private final UsuarioRepository users;private final VinculoProfissionalAlunoRepository links;private final Clock clock;
    public FinanceiroService(FinanceiroRepository titles,MovimentoFinanceiroRepository movements,ProfissionalService identity,
        ProfissionalRepository professionals,UsuarioRepository users,VinculoProfissionalAlunoRepository links,Clock clock){
        this.titles=titles;this.movements=movements;this.identity=identity;this.professionals=professionals;this.users=users;this.links=links;this.clock=clock;
    }
    private ResponseStatusException missing(){return new ResponseStatusException(HttpStatus.NOT_FOUND,"Registro financeiro indisponível.");}
    private ResponseStatusException conflict(String text){return new ResponseStatusException(HttpStatus.CONFLICT,text);}
    private BigDecimal money(BigDecimal value){
        if(value==null||value.signum()<=0||value.compareTo(new BigDecimal("9999999999.99"))>0||value.stripTrailingZeros().scale()>2)
            throw new IllegalArgumentException("Informe valor positivo em reais, com até duas casas decimais.");
        return value.setScale(2,RoundingMode.UNNECESSARY);
    }
    private LocalDate today(){return LocalDate.now(clock.withZone(ZoneId.of("America/Sao_Paulo")));}
    private Instant now(){return clock.instant().truncatedTo(java.time.temporal.ChronoUnit.MICROS);}
    private boolean dateValid(LocalDate date){return date!=null&&date.getYear()>=1000&&date.getYear()<=9999;}
    private PageRequest page(int page,int size){if(page<0||page>100000||size<1||size>20)throw new IllegalArgumentException("Paginação inválida.");return PageRequest.of(page,size);}
    private Entrada dto(LancamentoFinanceiro t){return new Entrada(t.getId(),t.getVersao(),t.getVinculo().getUsuario().getId(),t.getNome(),t.getDescricao(),t.getEmissao(),t.getVencimento(),t.getValor(),t.getRecebido(),t.getCancelado(),t.saldo(),t.getVinculo().isAtivo());}
    private Recibo dto(MovimentoFinanceiro m){return new Recibo(m.getId(),m.getLancamento().getId(),m.getOperacao(),m.getVersaoBase(),m.getTipo(),m.getValor(),m.getData(),m.getRegistradoEm(),m.getSaldoApos());}
    public ProfissionalService.Pagina<Entrada> listar(Long personal,Filtro filter,int page,int size){identity.identidade(personal);var found=titles.listar(personal,filter.name(),page(page,size));return new ProfissionalService.Pagina<>(found.map(this::dto).getContent(),page,found.getTotalPages(),found.getTotalElements());}
    public ProfissionalService.Pagina<Recibo> movimentos(Long personal,Long id,int page){identity.identidade(personal);titles.findByIdAndProfissionalId(id,personal).orElseThrow(this::missing);var found=movements.findByLancamentoIdOrderByDataDescIdDesc(id,page(page,20));return new ProfissionalService.Pagina<>(found.map(this::dto).getContent(),page,found.getTotalPages(),found.getTotalElements());}
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public Entrada criar(Long personal,Criar request){
        identity.identidade(personal);var value=money(request.valor());
        if(!dateValid(request.emissao())||!dateValid(request.vencimento())||request.emissao().isAfter(today())||request.emissao().isAfter(request.vencimento()))throw new IllegalArgumentException("Confira emissão e vencimento; emissão não pode ser futura.");
        var old=titles.findByProfissionalIdAndOperacao(personal,request.operacao().toString()).orElse(null);
        if(old!=null){
            if(!old.getVinculo().getUsuario().getId().equals(request.alunoId())||!old.getDescricao().equals(request.descricao().trim())||!old.getEmissao().equals(request.emissao())||!old.getVencimento().equals(request.vencimento())||old.getValor().compareTo(value)!=0)throw conflict("A operação já foi usada com outros dados.");
            return dto(old);
        }
        if(links.findActiveId(personal,request.alunoId()).isEmpty())throw missing();
        // Match the development batch order: professional, then student.
        var professional=professionals.lockActive(personal).orElseThrow(this::missing);
        users.findByIdForUpdate(request.alunoId()).orElseThrow(this::missing);
        old=titles.findByProfissionalIdAndOperacao(personal,request.operacao().toString()).orElse(null);
        if(old!=null){
            if(!old.getVinculo().getUsuario().getId().equals(request.alunoId())||!old.getDescricao().equals(request.descricao().trim())||!old.getEmissao().equals(request.emissao())||!old.getVencimento().equals(request.vencimento())||old.getValor().compareTo(value)!=0)throw conflict("A operação já foi usada com outros dados.");
            return dto(old);
        }
        var link=links.findByProfissionalIdAndUsuarioIdAndAtivoTrue(personal,request.alunoId()).orElseThrow(this::missing);
        return dto(titles.saveAndFlush(new LancamentoFinanceiro(professional,link,request.operacao().toString(),request.descricao().trim(),request.emissao(),request.vencimento(),value,now())));
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public Recibo mover(Long personal,Long id,Mover request){
        identity.identidade(personal);var title=titles.lockOwned(id,personal).orElseThrow(this::missing);var value=money(request.valor());
        var old=movements.findByLancamentoIdAndOperacao(id,request.operacao().toString()).orElse(null);
        if(old!=null){
            if(!old.getVersaoBase().equals(request.versao())||old.getTipo()!=request.tipo()||old.getValor().compareTo(value)!=0||!old.getData().equals(request.data()))throw conflict("A operação já foi usada com outros dados.");
            return dto(old);
        }
        if(!dateValid(request.data())||request.data().isBefore(title.getEmissao())||request.data().isAfter(today()))throw new IllegalArgumentException("A data deve ficar entre a emissão e hoje.");
        if(!title.getVersao().equals(request.versao()))throw conflict("O lançamento foi atualizado. Confira o saldo atual.");
        if(title.saldo().compareTo(value)<0)throw conflict("O valor supera o saldo disponível.");
        title.aplicar(request.tipo(),value);titles.flush();
        return dto(movements.saveAndFlush(new MovimentoFinanceiro(title,request.operacao().toString(),request.versao(),request.tipo(),value,request.data(),now())));
    }
}
