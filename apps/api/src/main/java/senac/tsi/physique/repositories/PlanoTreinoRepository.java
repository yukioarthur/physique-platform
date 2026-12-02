package senac.tsi.physique.repositories;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import senac.tsi.physique.entities.PlanoTreino;

import java.util.List;
import java.util.Optional;

@Repository
public interface PlanoTreinoRepository extends JpaRepository<PlanoTreino, Long> {
    @EntityGraph(attributePaths = {"itens", "itens.treino"})
    @org.springframework.data.jpa.repository.Query("select p from PlanoTreino p where p.ativo=true and p.destinatario is null order by p.objetivo,p.ordem,p.nome")
    List<PlanoTreino> findByAtivoTrueOrderByObjetivoAscOrdemAscNomeAsc();

    @EntityGraph(attributePaths = {"itens", "itens.treino"})
    @org.springframework.data.jpa.repository.Query("select p from PlanoTreino p where p.id=:id and p.ativo=true and p.destinatario is null")
    Optional<PlanoTreino> findByIdAndAtivoTrue(Long id);
}
