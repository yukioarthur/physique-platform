package senac.tsi.physique.profissional;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface PublicacaoPrescricaoRepository extends JpaRepository<PublicacaoPrescricao,Long> {
    Optional<PublicacaoPrescricao> findByVinculoIdAndOperacao(Long vinculoId,String operacao);
    Optional<PublicacaoPrescricao> findFirstByVinculoIdOrderByIdDesc(Long vinculoId);
}
