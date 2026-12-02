package senac.tsi.physique.profissional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

public interface VinculoProfissionalAlunoRepository extends JpaRepository<VinculoProfissionalAluno, Long> {
    boolean existsByProfissionalIdAndUsuarioId(Long personal,Long student);
    boolean existsByUsuarioIdAndAtivoTrueAndProfissionalIdNot(Long student,Long personal);
    @Query("select v.id from VinculoProfissionalAluno v where v.profissional.id=:personal and v.usuario.id=:student")
    Optional<Long> findOwnedId(Long personal,Long student);
    @Query("""
        select count(v.id) from VinculoProfissionalAluno v
        where v.profissional.id = :personal and v.ativo = true and v.criadoEm < :fechamento
        """)
    long contarNoFechamento(Long personal, java.time.Instant fechamento);

    @Query("""
        select count(v.id) from VinculoProfissionalAluno v
        where v.profissional.id = :personal and v.ativo = true and v.criadoEm < :limiteVinculo
          and not exists (select r.id from ResultadoTreino r
              where r.usuario = v.usuario and r.status = 'FINALIZADO' and r.data > :limiteRegistro and r.data <= :fim)
        """)
    long contarSemRegistro(Long personal, java.time.Instant limiteVinculo, java.time.LocalDate limiteRegistro, java.time.LocalDate fim);
    // Scalar projection avoids loading a stale Usuario into the persistence context before acquiring its row lock.
    @org.springframework.data.jpa.repository.Query("select v.id from VinculoProfissionalAluno v where v.profissional.id=:profissionalId and v.usuario.id=:usuarioId and v.ativo=true")
    Optional<Long> findActiveId(@org.springframework.data.repository.query.Param("profissionalId") Long profissionalId,
                              @org.springframework.data.repository.query.Param("usuarioId") Long usuarioId);
    @EntityGraph(attributePaths = "usuario")
    Page<VinculoProfissionalAluno> findByProfissionalIdAndAtivoTrue(Long profissionalId, Pageable pageable);
    @EntityGraph(attributePaths = "usuario")
    @Query("""
        select v from VinculoProfissionalAluno v join v.usuario u
        where v.profissional.id = :profissionalId and v.ativo = true
          and (lower(u.nome) like :pattern escape '!' or lower(u.objetivo) like :pattern escape '!')
        """)
    Page<VinculoProfissionalAluno> buscarAlunosAtivos(@Param("profissionalId") Long profissionalId,
        @Param("pattern") String pattern, Pageable pageable);
    @EntityGraph(attributePaths = "usuario")
    Optional<VinculoProfissionalAluno> findByProfissionalIdAndUsuarioIdAndAtivoTrue(Long profissionalId, Long usuarioId);
}
