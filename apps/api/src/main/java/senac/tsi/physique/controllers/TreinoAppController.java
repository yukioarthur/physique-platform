package senac.tsi.physique.controllers;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import senac.tsi.physique.apikey.ApiAccessPlan;
import senac.tsi.physique.apikey.RequireApiKey;
import senac.tsi.physique.apikey.ResourceAccessPolicy;
import senac.tsi.physique.dto.*;
import senac.tsi.physique.entities.ResultadoTreino;
import senac.tsi.physique.entities.SerieExecutada;
import senac.tsi.physique.entities.Treino;
import senac.tsi.physique.entities.UsuarioTreino;
import senac.tsi.physique.exceptions.ExercicioNotFoundException;
import senac.tsi.physique.idempotency.RequireIdempotency;
import senac.tsi.physique.exceptions.TreinoNotFoundException;
import senac.tsi.physique.exceptions.UsuarioNotFoundException;
import senac.tsi.physique.repositories.*;
import senac.tsi.physique.services.GamificacaoService;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.HashSet;
import java.util.Set;
import senac.tsi.physique.entities.Exercicio;
import java.util.stream.Collectors;

@Validated
@RestController
@Tag(name = "app-treinos", description = "Treinos e execução para os clientes web e mobile")
public class TreinoAppController {

    private final UsuarioRepository usuarioRepository;
    private final TreinoRepository treinoRepository;
    private final ExercicioRepository exercicioRepository;
    private final UsuarioTreinoRepository usuarioTreinoRepository;
    private final UsuarioPlanoTreinoRepository usuarioPlanoTreinoRepository;
    private final PlanoTreinoItemRepository planoTreinoItemRepository;
    private final PlanoTreinoRepository planoTreinoRepository;
    private final ResultadoTreinoRepository resultadoTreinoRepository;
    private final SerieExecutadaRepository serieExecutadaRepository;
    private final TreinoSerieRepository treinoSerieRepository;
    private final UsuarioDesafioRepository usuarioDesafioRepository;
    private final DesafioRepository desafioRepository;
    private final GamificacaoService gamificacaoService;
    private final ResourceAccessPolicy accessPolicy;
    private final senac.tsi.physique.services.TempoAlunoService tempoAluno;

    public TreinoAppController(UsuarioRepository usuarioRepository,
                               TreinoRepository treinoRepository,
                               ExercicioRepository exercicioRepository,
                               UsuarioTreinoRepository usuarioTreinoRepository,
                               UsuarioPlanoTreinoRepository usuarioPlanoTreinoRepository,
                               PlanoTreinoItemRepository planoTreinoItemRepository,
                               PlanoTreinoRepository planoTreinoRepository,
                               ResultadoTreinoRepository resultadoTreinoRepository,
                               SerieExecutadaRepository serieExecutadaRepository,
                               TreinoSerieRepository treinoSerieRepository,
                               UsuarioDesafioRepository usuarioDesafioRepository,
                               DesafioRepository desafioRepository,
                               GamificacaoService gamificacaoService,
                               ResourceAccessPolicy accessPolicy, senac.tsi.physique.services.TempoAlunoService tempoAluno) {
        this.usuarioRepository = usuarioRepository;
        this.treinoRepository = treinoRepository;
        this.exercicioRepository = exercicioRepository;
        this.usuarioTreinoRepository = usuarioTreinoRepository;
        this.usuarioPlanoTreinoRepository = usuarioPlanoTreinoRepository;
        this.planoTreinoItemRepository = planoTreinoItemRepository;
        this.planoTreinoRepository = planoTreinoRepository;
        this.resultadoTreinoRepository = resultadoTreinoRepository;
        this.serieExecutadaRepository = serieExecutadaRepository;
        this.treinoSerieRepository = treinoSerieRepository;
        this.usuarioDesafioRepository = usuarioDesafioRepository;
        this.desafioRepository = desafioRepository;
        this.gamificacaoService = gamificacaoService;
        this.accessPolicy = accessPolicy;
        this.tempoAluno = tempoAluno;
    }

    @Operation(summary = "Buscar treino atual do usuário")
    @RequireApiKey(minPlan = ApiAccessPlan.ALUNO)
    @GetMapping("/usuarios/{usuarioId}/treino-atual")
    @Transactional(readOnly = true)
    public TreinoAtualResponse getTreinoAtual(@PathVariable @Positive(message = "O ID do usuário deve ser maior que zero") Long usuarioId) {
        accessPolicy.requireUsuario(usuarioId);
        usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new UsuarioNotFoundException(usuarioId));

        var usuarioTreino = usuarioTreinoRepository.findByUsuarioIdAndAtivoTrue(usuarioId)
                .orElseThrow(() -> new TreinoNotFoundException(usuarioId));

        return montarTreinoAtualResponse(usuarioTreino.getTreino());
    }

    @Operation(summary = "Iniciar treino do usuário", description = "Marca um treino como ativo para o usuário e desativa qualquer treino ativo anterior")
    @RequireApiKey(minPlan = ApiAccessPlan.ALUNO)
    @PostMapping("/usuarios/{usuarioId}/treinos/{treinoId}/iniciar")
    @Transactional
    public TreinoAtualResponse iniciarTreino(
            @PathVariable @Positive(message = "O ID do usuário deve ser maior que zero") Long usuarioId,
            @PathVariable @Positive(message = "O ID do treino deve ser maior que zero") Long treinoId
    ) {
        accessPolicy.requireUsuario(usuarioId);
        var usuario = usuarioRepository.findByIdForUpdate(usuarioId)
                .orElseThrow(() -> new UsuarioNotFoundException(usuarioId));
        var treino = treinoRepository.findByIdComDetalhes(treinoId)
                .orElseThrow(() -> new TreinoNotFoundException(treinoId));
        checkDestinatario(treino, usuarioId);
        if (treino.getDestinatario()!=null && !treinosDoPlanoAtivo(usuarioId).containsKey(treinoId)) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,"Esta sessão não pertence mais ao plano ativo. Atualize seus treinos.");

        usuarioTreinoRepository.findAllByUsuarioIdAndAtivoTrue(usuarioId).forEach(vinculoAtivo -> {
            vinculoAtivo.setAtivo(false);
            usuarioTreinoRepository.save(vinculoAtivo);
        });

        UsuarioTreino usuarioTreino = usuarioTreinoRepository.findByUsuarioIdAndTreinoId(usuarioId, treinoId)
                .orElseGet(UsuarioTreino::new);

        usuarioTreino.setUsuario(usuario);
        usuarioTreino.setTreino(treino);
        usuarioTreino.setAtivo(true);
        usuarioTreino.setDataInicio(LocalDate.now());
        usuarioTreinoRepository.save(usuarioTreino);

        return montarTreinoAtualResponse(treino);
    }

    @Operation(summary = "Ativar plano de treino do usuário", description = "Substitui o plano ativo do aluno. Os treinos antigos deixam de aparecer no app e o primeiro treino do novo plano vira a sessão ativa.")
    @RequireApiKey(minPlan = ApiAccessPlan.ALUNO)
    @PostMapping("/usuarios/{usuarioId}/planos/{planoTreinoId}/ativar")
    @Transactional
    public TreinoAtualResponse ativarPlanoTreino(
            @PathVariable @Positive(message = "O ID do usuário deve ser maior que zero") Long usuarioId,
            @PathVariable @Positive(message = "O ID do plano deve ser maior que zero") Long planoTreinoId
    ) {
        accessPolicy.requireUsuario(usuarioId);
        var usuario = usuarioRepository.findByIdForUpdate(usuarioId)
                .orElseThrow(() -> new UsuarioNotFoundException(usuarioId));
        var plano = planoTreinoRepository.findByIdAndAtivoTrue(planoTreinoId)
                .orElseThrow(() -> new IllegalArgumentException("Plano de treino não encontrado: " + planoTreinoId));

        var itensPlano = planoTreinoItemRepository.findAllByPlanoTreinoIdOrderByOrdemAsc(plano.getId()).stream()
                .filter(item -> item.getTreino() != null && item.getTreino().getId() != null)
                .toList();

        if (itensPlano.isEmpty()) {
            throw new IllegalArgumentException("O plano escolhido ainda não possui treinos vinculados");
        }

        usuarioPlanoTreinoRepository.findAllByUsuarioIdAndAtivoTrue(usuarioId).forEach(vinculoPlano -> {
            vinculoPlano.setAtivo(false);
            usuarioPlanoTreinoRepository.save(vinculoPlano);
        });

        usuarioTreinoRepository.findAllByUsuarioIdAndAtivoTrue(usuarioId).forEach(vinculoTreino -> {
            vinculoTreino.setAtivo(false);
            usuarioTreinoRepository.save(vinculoTreino);
        });

        var usuarioPlano = new senac.tsi.physique.entities.UsuarioPlanoTreino();
        usuarioPlano.setUsuario(usuario);
        usuarioPlano.setPlanoTreino(plano);
        usuarioPlano.setAtivo(true);
        usuarioPlanoTreinoRepository.save(usuarioPlano);

        var primeiroTreino = itensPlano.get(0).getTreino();
        var usuarioTreino = usuarioTreinoRepository.findByUsuarioIdAndTreinoId(usuarioId, primeiroTreino.getId())
                .orElseGet(UsuarioTreino::new);
        usuarioTreino.setUsuario(usuario);
        usuarioTreino.setTreino(primeiroTreino);
        usuarioTreino.setAtivo(true);
        usuarioTreino.setDataInicio(LocalDate.now());
        usuarioTreinoRepository.save(usuarioTreino);

        return montarTreinoAtualResponse(primeiroTreino);
    }

    private void checkDestinatario(Treino treino, Long userId) {
        if (treino.getDestinatario()!=null && !treino.getDestinatario().getId().equals(userId))
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND,"Treino não disponível para este aluno");
    }

    private TreinoAtualResponse montarTreinoAtualResponse(Treino treino) {
        var seriesPrescritas = treinoSerieRepository.findByTreinoBaseIdOrderByOrdemExercicioAscNumeroSerieAsc(treino.getId());

        List<ExercicioTreinoResponse> exercicios;
        if (!seriesPrescritas.isEmpty()) {
            var exerciciosMap = new LinkedHashMap<Long, ExercicioTreinoResponse>();
            var seriesPorExercicio = new LinkedHashMap<Long, List<SeriePrescritaResponse>>();

            for (var serie : seriesPrescritas) {
                var exercicio = serie.getExercicio();
                if (exercicio == null || exercicio.getId() == null) {
                    continue;
                }

                Long exercicioId = exercicio.getId();
                seriesPorExercicio.computeIfAbsent(exercicioId, id -> new ArrayList<>())
                        .add(new SeriePrescritaResponse(
                                serie.getId(),
                                serie.getNumeroSerie(),
                                serie.getRepeticoesMin(),
                                serie.getRepeticoesMax(),
                                serie.getCargaSugerida(),
                                serie.getRir(),
                                serie.getDescansoSegundos(),
                                serie.getTempoExecucao(),
                                serie.getObservacao()
                        ));

                exerciciosMap.computeIfAbsent(exercicioId, id -> new ExercicioTreinoResponse(
                        exercicio.getId(),
                        exercicio.getNome(),
                        0,
                        serie.getRepeticoesMax(),
                        serie.getRepeticoesMin(),
                        serie.getRepeticoesMax(),
                        serie.getDescansoSegundos(),
                        exercicio.getGrupoMuscular() == null ? "-" : exercicio.getGrupoMuscular().getNome(),
                        exercicio.getMusculo() == null ? "-" : exercicio.getMusculo().getNome(),
                        exercicio.getDescricao(),
                        serie.getObservacao(),
                        new ArrayList<>()
                ));
                exerciciosMap.get(exercicioId).setVideo(treino.getDestinatario()==null
                    ? senac.tsi.physique.services.YoutubeVideo.catalog(exercicio.getVideo())
                    : senac.tsi.physique.services.YoutubeVideo.fromId(serie.getVideoYoutubeId()));
            }

            exercicios = exerciciosMap.values().stream()
                    .peek(exercicio -> {
                        var series = seriesPorExercicio.getOrDefault(exercicio.getId(), List.of());
                        exercicio.setSeries(series);
                        exercicio.setQuantidadeSeries(series.size());
                        exercicio.setRepeticoesMin(series.stream()
                                .map(SeriePrescritaResponse::getRepeticoesMin)
                                .filter(v -> v != null)
                                .min(Integer::compareTo)
                                .orElse(exercicio.getRepeticoesMin()));
                        exercicio.setRepeticoesMax(series.stream()
                                .map(SeriePrescritaResponse::getRepeticoesMax)
                                .filter(v -> v != null)
                                .max(Integer::compareTo)
                                .orElse(exercicio.getRepeticoesMax()));
                        exercicio.setRepeticoes(exercicio.getRepeticoesMax());
                    })
                    .collect(Collectors.toList());
        } else {
            exercicios = treino.getExercicios().stream()
                    .map(exercicio -> { var dto = new ExercicioTreinoResponse(
                            exercicio.getId(),
                            exercicio.getNome(),
                            exercicio.getQuantidadeSeries(),
                            exercicio.getRepeticoes(),
                            exercicio.getGrupoMuscular() == null ? "-" : exercicio.getGrupoMuscular().getNome(),
                            exercicio.getMusculo() == null ? "-" : exercicio.getMusculo().getNome()
                    ); dto.setVideo(treino.getDestinatario()==null ? senac.tsi.physique.services.YoutubeVideo.catalog(exercicio.getVideo()) : null); return dto; })
                    .collect(Collectors.toList());
        }

        var response = new TreinoAtualResponse(
                treino.getId(),
                treino.getNome(),
                treino.getObjetivo(),
                treino.getMetodologia(),
                exercicios
        );
        response.setOrientacao(treino.getOrientacao());
        return response;
    }


    @Operation(summary = "Listar treinos disponíveis do usuário", description = "Retorna apenas os treinos vinculados ao plano do aluno, evitando mostrar todos os treinos do banco no Android.")
    @RequireApiKey(minPlan = ApiAccessPlan.ALUNO)
    @GetMapping("/usuarios/{usuarioId}/treinos-disponiveis")
    @Transactional(readOnly = true)
    public List<TreinoAtualResumoResponse> getTreinosDisponiveisDoUsuario(
            @PathVariable @Positive(message = "O ID do usuário deve ser maior que zero") Long usuarioId
    ) {
        accessPolicy.requireUsuario(usuarioId);
        usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new UsuarioNotFoundException(usuarioId));

        var treinosPorId = treinosDoPlanoAtivo(usuarioId);

        if (treinosPorId.isEmpty()) {
            usuarioTreinoRepository.findAllByUsuarioIdOrderByDataInicioAscIdAsc(usuarioId).forEach(usuarioTreino -> {
                var treino = usuarioTreino.getTreino();
                if (treino != null && treino.getId() != null) {
                    treinosPorId.putIfAbsent(treino.getId(), treino);
                }
            });
        }

        return treinosPorId.values().stream()
                .map(treino -> new TreinoAtualResumoResponse(
                        treino.getId(),
                        treino.getNome(),
                        treino.getCriadorNome(),
                        treino.getObjetivo(),
                        treino.getMetodologia(),
                        nivelTreino(treino.getNome(), treino.getMetodologia())
                ))
                .toList();
    }

    private LinkedHashMap<Long, Treino> treinosDoPlanoAtivo(Long usuarioId) {
        var treinosPorId = new LinkedHashMap<Long, Treino>();

        usuarioPlanoTreinoRepository.findAllByUsuarioIdAndAtivoTrue(usuarioId).forEach(usuarioPlano -> {
            var plano = usuarioPlano.getPlanoTreino();
            if (plano == null || plano.getId() == null) {
                return;
            }

            planoTreinoItemRepository.findAllByPlanoTreinoIdOrderByOrdemAsc(plano.getId()).forEach(item -> {
                var treino = item.getTreino();
                if (treino != null && treino.getId() != null) {
                    treinosPorId.putIfAbsent(treino.getId(), treino);
                }
            });
        });

        return treinosPorId;
    }

    @Operation(summary = "Listar todos os treinos do catálogo", description = "Endpoint administrativo/legado. O app Android deve preferir /usuarios/{usuarioId}/treinos-disponiveis.")
    @RequireApiKey(minPlan = ApiAccessPlan.ALUNO)
    @GetMapping("/treinos-disponiveis")
    @Transactional(readOnly = true)
    public List<TreinoAtualResumoResponse> getTreinosDisponiveis() {
        return treinoRepository.findByDestinatarioIsNull().stream()
                .map(treino -> new TreinoAtualResumoResponse(
                        treino.getId(),
                        treino.getNome(),
                        treino.getCriadorNome(),
                        treino.getObjetivo(),
                        treino.getMetodologia(),
                        nivelTreino(treino.getNome(), treino.getMetodologia())
                ))
                .toList();
    }

    @Operation(summary = "Finalizar treino", description = "Recebe as séries preenchidas no Android e salva a sessão finalizada no banco")
    @Parameter(name = "Idempotency-Key", in = ParameterIn.HEADER, required = true, description = "Chave única para evitar duplicidade em retries do POST")
    @RequireApiKey(minPlan = ApiAccessPlan.ALUNO)
    @PostMapping("/treinos/finalizar")
    @RequireIdempotency
    @Transactional
    public ResponseEntity<FinalizarTreinoResponse> finalizarTreino(@Valid @RequestBody FinalizarTreinoRequest request) {
        accessPolicy.requireUsuario(request.getUsuarioId());
        var usuario = usuarioRepository.findByIdForUpdate(request.getUsuarioId())
                .orElseThrow(() -> new UsuarioNotFoundException(request.getUsuarioId()));
        var treino = treinoRepository.findByIdComDetalhes(request.getTreinoId())
                .orElseThrow(() -> new TreinoNotFoundException(request.getTreinoId()));
        checkDestinatario(treino, request.getUsuarioId());

        Set<Long> allowedExercises = treino.getExercicios().stream().map(Exercicio::getId).collect(Collectors.toSet());
        var prescribed = treinoSerieRepository.findByTreinoBaseIdOrderByOrdemExercicioAscNumeroSerieAsc(treino.getId());
        var plannedSets = prescribed.stream().filter(s -> s.getExercicio() != null)
                .map(s -> s.getExercicio().getId() + ":" + s.getNumeroSerie()).collect(Collectors.toSet());
        prescribed.stream()
                .filter(serie -> serie.getExercicio() != null)
                .map(serie -> serie.getExercicio().getId()).forEach(allowedExercises::add);
        var maximumSets = prescribed.stream().filter(s -> s.getExercicio() != null)
                .collect(Collectors.toMap(s -> s.getExercicio().getId(), s -> s.getNumeroSerie(), Integer::max));
        treino.getExercicios().forEach(e -> maximumSets.putIfAbsent(e.getId(), e.getQuantidadeSeries() == null ? 0 : e.getQuantidadeSeries()));
        var exercises = new LinkedHashMap<Long, Exercicio>();
        Set<String> executedSets = new HashSet<>();
        for (SerieExecutadaRequest serie : request.getSeries()) {
            serie.validarEsforco();
            boolean additional = Boolean.TRUE.equals(serie.getSerieAdicional());
            if (additional) {
                Integer maximum = maximumSets.get(serie.getExercicioId());
                if (maximum == null || serie.getNumeroSerie() <= maximum || (long) serie.getNumeroSerie() > (long) maximum + 10) {
                    throw new IllegalArgumentException("Série adicional deve vir após as prescritas, até dez por exercício do treino");
                }
            }
            if (!additional && treino.getDestinatario() != null && !plannedSets.contains(serie.getExercicioId() + ":" + serie.getNumeroSerie())) {
                throw new IllegalArgumentException("A série informada não pertence à prescrição publicada");
            }
            var exercicio = exercicioRepository.findById(serie.getExercicioId())
                    .orElseThrow(() -> new ExercicioNotFoundException(serie.getExercicioId()));
            if (!allowedExercises.contains(exercicio.getId())) {
                throw new IllegalArgumentException("O exercício informado não pertence ao treino");
            }
            if (!executedSets.add(exercicio.getId() + ":" + serie.getNumeroSerie())) {
                throw new IllegalArgumentException("Uma série do mesmo exercício não pode ser registrada duas vezes");
            }
            if (!Double.isFinite(serie.getPeso())) {
                throw new IllegalArgumentException("A carga da série deve ser um número finito");
            }
            exercises.put(exercicio.getId(), exercicio);
        }

        double volumeTotal = request.getSeries().stream()
                .mapToDouble(serie -> serie.getPeso() * serie.getRepeticoes())
                .sum();
        if (!Double.isFinite(volumeTotal) || volumeTotal > Long.MAX_VALUE / 100.0) {
            throw new IllegalArgumentException("O volume total está fora do intervalo suportado");
        }

        Double primeiroPeso = request.getSeries().get(0).getPeso();
        String resumoSeries = request.getSeries().stream()
                .map(serie -> "S" + serie.getNumeroSerie() + ": " + serie.getRepeticoes() + "x" + serie.getPeso() + "kg")
                .collect(Collectors.joining("; "));
        if (resumoSeries.length() > 500) {
            if (treino.getDestinatario() == null) throw new IllegalArgumentException("O resumo das séries excede o limite atual de 500 caracteres");
            // Individual rows are authoritative; keep the legacy summary bounded without dropping executed sets.
            resumoSeries = request.getSeries().size() + " séries registradas. Abra os detalhes da execução para consultar cada série.";
        }

        ResultadoTreino resultado = new ResultadoTreino();
        resultado.setUsuario(usuario);
        resultado.setTreino(treino);
        var tempo = tempoAluno.validar(request);
        resultado.setData(tempo.data());
        resultado.setRealizadoEm(tempo.realizadoEm());
        resultado.setFusoHorario(tempo.fusoHorario());
        resultado.setListaSerieRepeticao(resumoSeries);
        resultado.setQuantidadeSeriesTreino(request.getSeries().size());
        resultado.setPesoAnterior(primeiroPeso);
        resultado.setPesoRecomendado(primeiroPeso);
        resultado.setVolumeTotal(Math.round(volumeTotal * 100.0) / 100.0);
        resultado.setStatus("FINALIZADO");
        resultado = resultadoTreinoRepository.save(resultado);

        for (SerieExecutadaRequest serieRequest : request.getSeries()) {
            var exercicio = exercises.get(serieRequest.getExercicioId());

            SerieExecutada serieExecutada = new SerieExecutada();
            serieExecutada.setResultadoTreino(resultado);
            serieExecutada.setExercicio(exercicio);
            serieExecutada.setNumeroSerie(serieRequest.getNumeroSerie());
            serieExecutada.setRepeticoes(serieRequest.getRepeticoes());
            serieExecutada.setPeso(serieRequest.getPeso());
            serieExecutada.setRirExecutado(serieRequest.getRirExecutado() == null ? null : serieRequest.getRirExecutado().intValueExact());
            serieExecutada.setRpeExecutado(serieRequest.getRpeExecutado());
            serieExecutadaRepository.save(serieExecutada);
        }

        gamificacaoService.processarTreinoFinalizado(usuario.getId());

        return ResponseEntity.ok(new FinalizarTreinoResponse(resultado.getId(), "Treino finalizado com sucesso"));
    }

    @Operation(summary = "Buscar desafios do usuário")
    @RequireApiKey(minPlan = ApiAccessPlan.ALUNO)
    @GetMapping("/usuarios/{usuarioId}/desafios")
    public List<DashboardItemResponse> getDesafios(@PathVariable @Positive(message = "O ID do usuário deve ser maior que zero") Long usuarioId) {
        accessPolicy.requireUsuario(usuarioId);
        usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new UsuarioNotFoundException(usuarioId));

        var usuarioDesafios = usuarioDesafioRepository.findByUsuarioIdAndDesafioAtivoTrue(usuarioId);
        if (!usuarioDesafios.isEmpty()) {
            return usuarioDesafios.stream()
                    .map(usuarioDesafio -> new DashboardItemResponse(
                            usuarioDesafio.getDesafio().getId(),
                            usuarioDesafio.getDesafio().getTitulo(),
                            "Progresso: " + usuarioDesafio.getProgresso() + " de " + usuarioDesafio.getDesafio().getMeta()
                    ))
                    .toList();
        }

        return desafioRepository.findByAtivoTrue().stream()
                .map(desafio -> new DashboardItemResponse(
                        desafio.getId(),
                        desafio.getTitulo(),
                        desafio.getDescricao()
                ))
                .toList();
    }


    private String nivelTreino(String nome, String metodologia) {
        String texto = ((nome == null ? "" : nome) + " " + (metodologia == null ? "" : metodologia)).toLowerCase();
        if (texto.contains("avanç") || texto.contains("avanc")) return "avançado";
        if (texto.contains("intermedi")) return "intermediário";
        if (texto.contains("iniciante") || texto.contains("base") || texto.contains("adapta")) return "iniciante";
        return "geral";
    }

}
