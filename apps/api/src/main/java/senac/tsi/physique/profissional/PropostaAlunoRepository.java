package senac.tsi.physique.profissional;

import org.springframework.data.jpa.repository.*;
import org.springframework.data.domain.*;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;

public interface PropostaAlunoRepository extends JpaRepository<PropostaAluno,Long> {
    Optional<PropostaAluno> findByProfissionalIdAndOperacao(Long personal,String operation);
    Optional<PropostaAluno> findByProfissionalIdAndAlunoId(Long personal,Long student);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PropostaAluno p where p.id=:id and p.profissional.id=:personal")
    Optional<PropostaAluno> lockOwned(Long id,Long personal);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PropostaAluno p where p.id=:id and p.aluno.id=:student")
    Optional<PropostaAluno> lockStudent(Long id,Long student);
    interface Resumo {
        Long getId(); Long getVersao(); Long getProfissionalId(); String getNomeProfissional(); Long getAlunoId();
        String getNome(); String getServico(); String getWhatsapp(); PropostaAluno.Origem getOrigem();
        PropostaAluno.Estado getEstado(); Instant getCriadoEm(); Instant getDecididoEm();
    }
    String SELECT="""
        select p.id as id, p.versao as versao, p.profissional.id as profissionalId,
        p.profissional.nome as nomeProfissional, a.id as alunoId, p.nome as nome, p.servico as servico,
        p.whatsapp as whatsapp, p.origem as origem, p.estado as estado, p.criadoEm as criadoEm, p.decididoEm as decididoEm
        from PropostaAluno p left join p.aluno a
        """;
    @Query(value=SELECT+" where p.profissional.id=:personal and (:estado is null or p.estado=:estado) order by p.criadoEm desc,p.id desc",
        countQuery="select count(p.id) from PropostaAluno p where p.profissional.id=:personal and (:estado is null or p.estado=:estado)")
    Page<Resumo> listar(Long personal,PropostaAluno.Estado estado,Pageable pageable);
    @Query(value=SELECT+" where a.id=:student order by p.criadoEm desc,p.id desc",
        countQuery="select count(p.id) from PropostaAluno p where p.aluno.id=:student")
    Page<Resumo> listarAluno(Long student,Pageable pageable);
    @Query("""
        select count(p.id) from PropostaAluno p where p.profissional.id=:personal and p.origem='ALUNO'
        and p.criadoEm<:fechamento and (p.decididoEm is null or p.decididoEm>=:fechamento)
        """)
    long filaNoFechamento(Long personal,Instant fechamento);
    interface FilaComparada { long getAtual(); long getAnterior(); }
    @Query("""
        select coalesce(sum(case when p.criadoEm<:atual and (p.decididoEm is null or p.decididoEm>=:atual) then 1 else 0 end),0) as atual,
        coalesce(sum(case when p.criadoEm<:anterior and (p.decididoEm is null or p.decididoEm>=:anterior) then 1 else 0 end),0) as anterior
        from PropostaAluno p where p.profissional.id=:personal and p.origem='ALUNO'
        """)
    FilaComparada filaComparada(Long personal,Instant atual,Instant anterior);
}
