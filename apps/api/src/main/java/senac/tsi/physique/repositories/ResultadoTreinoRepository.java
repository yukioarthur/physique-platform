package senac.tsi.physique.repositories;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import senac.tsi.physique.entities.ResultadoTreino;

import java.time.LocalDate;
import java.util.List;

@Repository
public interface ResultadoTreinoRepository extends JpaRepository<ResultadoTreino, Long> {
    interface PainelDia {
        LocalDate getData();
        long getTreinos();
    }
    @org.springframework.data.jpa.repository.Query("""
        select r.data as data, count(r.id) as treinos from ResultadoTreino r
        where r.status = 'FINALIZADO' and r.data between :inicio and :fim
          and exists (select v.id from VinculoProfissionalAluno v
              where v.usuario = r.usuario and v.profissional.id = :personal and v.ativo = true)
        group by r.data order by r.data
        """)
    List<PainelDia> painelPorDia(Long personal, LocalDate inicio, LocalDate fim);

    @org.springframework.data.jpa.repository.Query("""
        select min(r.data) from ResultadoTreino r
        where r.status = 'FINALIZADO' and r.data <= :hoje
          and exists (select v.id from VinculoProfissionalAluno v
              where v.usuario = r.usuario and v.profissional.id = :personal and v.ativo = true)
        """)
    LocalDate primeiroRegistroPainel(Long personal, LocalDate hoje);
    java.util.Optional<ResultadoTreino> findFirstByUsuarioIdAndFusoHorarioIsNotNullAndStatusOrderByRealizadoEmDescIdDesc(Long usuarioId, String status);
    interface EvolucaoDia {
        LocalDate getData();
        long getTreinos();
        long getSeries();
        long getRepeticoes();
        double getVolume();
        long getSemDetalhes();
    }
    @org.springframework.data.jpa.repository.Query("""
        select r.data as data, count(distinct r.id) as treinos, count(s.id) as series,
               coalesce(sum(s.repeticoes), 0) as repeticoes,
               coalesce(sum(s.peso * s.repeticoes), 0.0) as volume,
               count(distinct case when s.id is null then r.id else null end) as semDetalhes
        from ResultadoTreino r left join SerieExecutada s on s.resultadoTreino = r
        where r.usuario.id = :usuarioId and r.status = 'FINALIZADO' and r.data between :inicio and :fim
        group by r.data order by r.data
        """)
    List<EvolucaoDia> evolucaoPorDia(Long usuarioId, LocalDate inicio, LocalDate fim);
    Page<ResultadoTreino> findByUsuarioId(Long usuarioId, Pageable pageable);
    List<ResultadoTreino> findByUsuarioIdAndDataBetweenAndStatusOrderByDataAsc(Long usuarioId, LocalDate inicio, LocalDate fim, String status);
    List<ResultadoTreino> findTop5ByUsuarioIdAndStatusOrderByDataDesc(Long usuarioId, String status);
    long countByUsuarioIdAndDataBetweenAndStatus(Long usuarioId, LocalDate inicio, LocalDate fim, String status);
}
