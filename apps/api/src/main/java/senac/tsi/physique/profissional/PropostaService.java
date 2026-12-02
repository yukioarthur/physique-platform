package senac.tsi.physique.profissional;

import jakarta.validation.constraints.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import senac.tsi.physique.entities.Usuario;
import senac.tsi.physique.repositories.UsuarioRepository;
import java.time.*;
import java.util.*;
import static senac.tsi.physique.profissional.PropostaAluno.*;

@Service
@Transactional(readOnly=true)
public class PropostaService {
    public record Lead(@NotNull UUID operacao,@NotBlank @Size(max=120) String nome,@NotBlank @Size(max=120) String servico,
                       @Pattern(regexp="[0-9]{10,15}") String whatsapp) {}
    public record Solicitacao(@NotNull UUID operacao,@NotNull @Positive Long profissionalId,@NotBlank @Size(max=120) String servico,
                              @Pattern(regexp="[0-9]{10,15}") String whatsapp,@Size(min=1,max=120) String nomeProfissionalConfirmado) {
        public Solicitacao(UUID op,Long profissional,String servico,String whatsapp){this(op,profissional,servico,whatsapp,null);}
    }
    public record Decisao(@NotNull @PositiveOrZero Long versao,@NotNull Estado estado) {}
    public record Resposta(Long id,Long versao,Long profissionalId,String nomeProfissional,Long alunoId,String nome,
                           String servico,String whatsapp,Origem origem,Estado estado,Instant criadoEm,Instant decididoEm) {}
    private final PropostaAlunoRepository proposals;
    private final ProfissionalRepository professionals;
    private final ProfissionalService identity;
    private final UsuarioRepository users;
    private final VinculoProfissionalAlunoRepository links;
    private final Clock clock;
    public PropostaService(PropostaAlunoRepository proposals,ProfissionalRepository professionals,ProfissionalService identity,
            UsuarioRepository users,VinculoProfissionalAlunoRepository links,Clock clock) {
        this.proposals=proposals;this.professionals=professionals;this.identity=identity;this.users=users;this.links=links;this.clock=clock;
    }
    private ResponseStatusException missing(){return new ResponseStatusException(HttpStatus.NOT_FOUND,"Proposta indisponível.");}
    private ResponseStatusException conflict(String reason){return new ResponseStatusException(HttpStatus.CONFLICT,reason);}
    private PageRequest page(int page,int size) {
        if(page<0||page>100000||size<1||size>20)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Paginação inválida.");
        return PageRequest.of(page,size);
    }
    private Resposta dto(PropostaAluno p) {
        return new Resposta(p.getId(),p.getVersao(),p.getProfissional().getId(),p.getProfissional().getNome(),
            p.getAluno()==null?null:p.getAluno().getId(),p.getNome(),p.getServico(),p.getWhatsapp(),p.getOrigem(),p.getEstado(),p.getCriadoEm(),p.getDecididoEm());
    }
    private Resposta dto(PropostaAlunoRepository.Resumo p) {
        return new Resposta(p.getId(),p.getVersao(),p.getProfissionalId(),p.getNomeProfissional(),p.getAlunoId(),p.getNome(),p.getServico(),p.getWhatsapp(),p.getOrigem(),p.getEstado(),p.getCriadoEm(),p.getDecididoEm());
    }
    public ProfissionalService.Pagina<Resposta> listar(Long personal,Estado state,int page,int size) {
        identity.identidade(personal);var found=proposals.listar(personal,state,page(page,size));
        return new ProfissionalService.Pagina<>(found.map(this::dto).getContent(),page,found.getTotalPages(),found.getTotalElements());
    }
    public ProfissionalService.Pagina<Resposta> listarAluno(Long student,int page,int size) {
        if(!users.existsById(student))throw missing(); var found=proposals.listarAluno(student,page(page,size));
        return new ProfissionalService.Pagina<>(found.map(this::dto).getContent(),page,found.getTotalPages(),found.getTotalElements());
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public Resposta criarLead(Long personal,Lead request) {
        identity.identidade(personal);
        var professional=professionals.lockActive(personal).orElseThrow(this::missing);
        var old=proposals.findByProfissionalIdAndOperacao(personal,request.operacao().toString()).orElse(null);
        if(old!=null) {
            if(old.getOrigem()!=Origem.LEAD||!old.getNome().equals(request.nome().trim())||!old.getServico().equals(request.servico().trim())||!Objects.equals(old.getWhatsapp(),request.whatsapp()))
                throw conflict("A operação já foi usada com outros dados. Confira a proposta registrada.");
            return dto(old);
        }
        return dto(proposals.saveAndFlush(new PropostaAluno(professional,null,request.operacao().toString(),request.nome().trim(),request.servico().trim(),request.whatsapp(),now())));
    }
    private void canLink(Long personal,Long student) {
        if(links.existsByUsuarioIdAndAtivoTrueAndProfissionalIdNot(student,personal))
            throw conflict("A conta possui um vínculo ativo incompatível. Uma transferência exige um fluxo próprio.");
        if(links.findActiveId(personal,student).isEmpty()&&links.existsByProfissionalIdAndUsuarioId(personal,student))
            throw conflict("Há um vínculo encerrado. A reativação exige um fluxo próprio.");
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public Resposta solicitar(Long student,Solicitacao request) {
        Usuario user=users.findByIdForUpdate(student).orElseThrow(this::missing);
        var professional=professionals.findByIdAndAtivoTrue(request.profissionalId()).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Profissional indisponível."));
        var old=proposals.findByProfissionalIdAndOperacao(professional.getId(),request.operacao().toString()).orElse(null);
        if(old!=null) {
            if(old.getAluno()==null||!old.getAluno().getId().equals(student)||!old.getServico().equals(request.servico().trim())||!Objects.equals(old.getWhatsapp(),request.whatsapp()))
                throw conflict("A operação já foi usada com outros dados.");
            return dto(old);
        }
        if(request.nomeProfissionalConfirmado()!=null&&!professional.getNome().equals(request.nomeProfissionalConfirmado()))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Código de apresentação inválido ou desatualizado. Peça o código atual ao profissional.");
        if(proposals.findByProfissionalIdAndAlunoId(professional.getId(),student).isPresent())throw conflict("Já existe uma solicitação para este profissional. Consulte seu estado.");
        canLink(professional.getId(),student);
        if(links.findActiveId(professional.getId(),student).isPresent())throw conflict("Você já possui vínculo ativo com este profissional.");
        return dto(proposals.saveAndFlush(new PropostaAluno(professional,user,request.operacao().toString(),user.getNome(),request.servico().trim(),request.whatsapp(),now())));
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public Resposta decidir(Long personal,Long id,Decisao request) {
        identity.identidade(personal);
        if(request.estado()!=Estado.APROVADA&&request.estado()!=Estado.RECUSADA)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Escolha aprovar ou recusar.");
        var proposal=proposals.lockOwned(id,personal).orElseThrow(this::missing);
        if(proposal.getEstado()!=Estado.PENDENTE) {
            if(proposal.getEstado()==request.estado()&&Objects.equals(proposal.getVersaoDecidida(),request.versao()))return dto(proposal);
            throw conflict("A proposta já foi decidida. Atualize a lista.");
        }
        if(!Objects.equals(proposal.getVersao(),request.versao()))throw conflict("A proposta foi atualizada. Confira a versão atual.");
        if(request.estado()==Estado.APROVADA&&proposal.getAluno()!=null) {
            users.findByIdForUpdate(proposal.getAluno().getId()).orElseThrow(this::missing);
            canLink(personal,proposal.getAluno().getId());
            if(links.findActiveId(personal,proposal.getAluno().getId()).isEmpty())
                links.saveAndFlush(new VinculoProfissionalAluno(proposal.getProfissional(),proposal.getAluno()));
        }
        proposal.decidir(request.estado(),now());proposals.flush();return dto(proposal);
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public Resposta cancelar(Long student,Long id) {
        var proposal=proposals.lockStudent(id,student).orElseThrow(this::missing);
        if(proposal.getEstado()==Estado.CANCELADA)return dto(proposal);
        if(proposal.getEstado()!=Estado.PENDENTE)throw conflict("A solicitação já foi decidida. O vínculo não foi alterado.");
        proposal.decidir(Estado.CANCELADA,now());proposals.flush();return dto(proposal);
    }
    private Instant now(){return clock.instant().truncatedTo(java.time.temporal.ChronoUnit.MICROS);}
}
