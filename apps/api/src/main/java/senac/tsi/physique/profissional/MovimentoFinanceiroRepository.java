package senac.tsi.physique.profissional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.*;
import java.util.Optional;
public interface MovimentoFinanceiroRepository extends JpaRepository<MovimentoFinanceiro,Long> {
    Optional<MovimentoFinanceiro> findByLancamentoIdAndOperacao(Long id,String operation);
    Page<MovimentoFinanceiro> findByLancamentoIdOrderByDataDescIdDesc(Long id,Pageable pageable);
}
