package senac.tsi.physique.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import senac.tsi.physique.entities.SerieExecutada;

@Repository
public interface SerieExecutadaRepository extends JpaRepository<SerieExecutada, Long> {
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = "exercicio")
    org.springframework.data.domain.Page<SerieExecutada> findByResultadoTreinoIdOrderByIdAsc(Long resultadoId, org.springframework.data.domain.Pageable pageable);
}
