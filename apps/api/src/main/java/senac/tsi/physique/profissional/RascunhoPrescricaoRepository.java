package senac.tsi.physique.profissional;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface RascunhoPrescricaoRepository extends JpaRepository<RascunhoPrescricao,Long> { Optional<RascunhoPrescricao> findByVinculoId(Long id); }
