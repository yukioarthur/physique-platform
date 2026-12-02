package senac.tsi.physique.profissional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface MetodologiaProfissionalRepository extends JpaRepository<MetodologiaProfissional, Long> {
    Page<MetodologiaProfissional> findByProfissionalIdAndAtivoTrue(Long profissionalId, Pageable pageable);
    Optional<MetodologiaProfissional> findByIdAndProfissionalId(Long id, Long profissionalId);
    boolean existsByProfissionalIdAndNomeChave(Long profissionalId, String nomeChave);
}
