package senac.tsi.physique.profissional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.time.*;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class CarteiraPainelService {
    public enum Situacao { ATENCAO, PREPARAR, EM_DIA }
    public enum Codigo { RASCUNHO, SEM_PUBLICACAO, OBJETIVO, SEM_REGISTRO, VENCIDO, A_VENCER, FINANCEIRO }
    public enum Ordem { PRIORIDADE, NOME }
    public enum Metrica { SESSOES, DIAS }
    public record Etiqueta(Codigo codigo, String rotulo, String nivel) {}
    public record Aluno(Long alunoId, String nome, String objetivo, LocalDate ultimoTreino,
                        long treinos, long diasComTreino, Situacao situacao, List<Etiqueta> etiquetas, PrescricaoService.Vigencia vigencia) {}
    public record Posicao(long posicao, Long alunoId, String nome, long treinos, long diasComTreino) {}
    public record Recente(Long resultadoId, Long alunoId, String nome, String treino, LocalDate data,
                          Instant realizadoEm, String fusoHorario) {}
    private final ProfissionalService professionals;
    private final CarteiraPainelRepository repository;
    private final Clock clock;
    public CarteiraPainelService(ProfissionalService professionals, CarteiraPainelRepository repository, Clock clock) {
        this.professionals = professionals; this.repository = repository; this.clock = clock;
    }
    private void validate(Long personal, LocalDate inicio, LocalDate fim, int page, int size) {
        professionals.identidade(personal);
        if (inicio == null || fim == null || inicio.isAfter(fim) || page < 0 || page > 100000 || size < 1 || size > 20)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe intervalo e paginação válidos.");
    }
    public ProfissionalService.Pagina<Aluno> carteira(Long personal, LocalDate inicio, LocalDate fim, int page,
            int size, String q, Situacao situacao, Codigo etiqueta, Ordem ordem, boolean pendencias) {
        validate(personal, inicio, fim, page, size);
        if (q == null || q.length() > 120) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Busca limitada a 120 caracteres.");
        return repository.carteira(personal, inicio, fim, LocalDate.now(clock.withZone(ZoneId.of("America/Sao_Paulo"))),
            page, size, q, situacao, etiqueta, ordem, pendencias);
    }
    public ProfissionalService.Pagina<Posicao> ranking(Long personal, LocalDate inicio, LocalDate fim, int page, int size, Metrica metrica) {
        validate(personal, inicio, fim, page, size);
        return repository.ranking(personal, inicio, fim, page, size, metrica);
    }
    public ProfissionalService.Pagina<Recente> recentes(Long personal, LocalDate inicio, LocalDate fim, int page, int size) {
        validate(personal, inicio, fim, page, size);
        return repository.recentes(personal, inicio, fim, page, size);
    }
}
