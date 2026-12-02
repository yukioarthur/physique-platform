package senac.tsi.physique.repositories;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import senac.tsi.physique.entities.TreinoSerie;

import java.util.List;

@Repository
public interface TreinoSerieRepository extends JpaRepository<TreinoSerie, Long> {
    @org.springframework.data.jpa.repository.Query("select s from TreinoSerie s left join s.treinoBase t where t.destinatario is null and (:nome is null or lower(s.treino) like lower(concat('%',:nome,'%')))")
    Page<TreinoSerie> findPublicas(String nome,Pageable pageable);
    @org.springframework.data.jpa.repository.Query("select s from TreinoSerie s left join s.treinoBase t where s.id=:id and t.destinatario is null")
    java.util.Optional<TreinoSerie> findPublicaById(Long id);
    Page<TreinoSerie> findByTreinoContainingIgnoreCase(String treino, Pageable pageable);

    @EntityGraph(attributePaths = {
            "treinoBase",
            "exercicio",
            "exercicio.grupoMuscular",
            "exercicio.musculo"
    })
    List<TreinoSerie> findByTreinoBaseIdOrderByOrdemExercicioAscNumeroSerieAsc(Long treinoId);
}
