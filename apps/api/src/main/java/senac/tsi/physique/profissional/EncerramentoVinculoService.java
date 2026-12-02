package senac.tsi.physique.profissional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import senac.tsi.physique.repositories.UsuarioRepository;
import java.time.*;
import java.util.UUID;
@Service
public class EncerramentoVinculoService {
    public record Recibo(Long alunoId,String operacao,Instant encerradoEm){}
    private final ProfissionalService identity;private final VinculoProfissionalAlunoRepository links;private final UsuarioRepository users;private final Clock clock;
    public EncerramentoVinculoService(ProfissionalService identity,VinculoProfissionalAlunoRepository links,UsuarioRepository users,Clock clock){this.identity=identity;this.links=links;this.users=users;this.clock=clock;}
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public Recibo encerrar(Long personal,Long student,UUID operation){
        identity.identidade(personal);Long id=links.findOwnedId(personal,student).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Vínculo indisponível."));
        users.findByIdForUpdate(student).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Vínculo indisponível."));
        var link=links.findById(id).orElseThrow();
        if(!link.isAtivo()){
            if(operation.toString().equals(link.getEncerramentoOperacao()))return new Recibo(student,operation.toString(),link.getEncerradoEm());
            throw new ResponseStatusException(HttpStatus.CONFLICT,"O vínculo já está encerrado. Nenhuma data retroativa foi atribuída.");
        }
        link.encerrar(clock.instant().truncatedTo(java.time.temporal.ChronoUnit.MICROS),operation.toString());links.flush();
        return new Recibo(student,operation.toString(),link.getEncerradoEm());
    }
}
