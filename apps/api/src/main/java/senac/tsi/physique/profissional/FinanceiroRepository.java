package senac.tsi.physique.profissional;

import org.springframework.data.jpa.repository.*;
import org.springframework.data.domain.*;
import jakarta.persistence.LockModeType;
import java.util.Optional;

public interface FinanceiroRepository extends JpaRepository<LancamentoFinanceiro,Long> {
    Optional<LancamentoFinanceiro> findByProfissionalIdAndOperacao(Long personal,String operation);
    Optional<LancamentoFinanceiro> findByIdAndProfissionalId(Long id,Long personal);
    @Lock(LockModeType.PESSIMISTIC_WRITE) @Query("select t from LancamentoFinanceiro t where t.id=:id and t.profissional.id=:personal")
    Optional<LancamentoFinanceiro> lockOwned(Long id,Long personal);
    @EntityGraph(attributePaths={"vinculo"})
    @Query("select t from LancamentoFinanceiro t where t.profissional.id=:personal and (:filtro='TODOS' or (:filtro='ABERTOS' and t.valor>t.recebido+t.cancelado) or (:filtro='ENCERRADOS' and t.valor=t.recebido+t.cancelado)) order by t.vencimento,t.id")
    Page<LancamentoFinanceiro> listar(Long personal,String filtro,Pageable pageable);
}
