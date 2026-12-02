package senac.tsi.physique.profissional;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import com.fasterxml.jackson.databind.ObjectMapper;
import senac.tsi.physique.entities.*;
import senac.tsi.physique.repositories.*;
import java.util.*;
import java.time.*;

@Service
public class PrescricaoService {
    public record Serie(@NotNull @Min(1) @Max(100) Integer repeticoesMin,@NotNull @Min(1) @Max(100) Integer repeticoesMax,
        @DecimalMin("0") @DecimalMax("2000") Double cargaSugerida,@Min(0) @Max(10) Integer rir,@Min(0) @Max(1800) Integer descansoSegundos,
        @Size(max=40) String tempoExecucao,@Size(max=500) String observacao) {}
    public record ExercicioPlano(@NotNull @Positive Long exercicioId,@NotEmpty @Size(max=20) List<@NotNull @Valid Serie> series,@Size(max=500) String videoUrl) {
        public ExercicioPlano(Long id,List<Serie> series) { this(id,series,null); }
    }
    public record Sessao(@NotBlank @Size(max=120) String nome,@Size(max=2000) String orientacao,@NotEmpty @Size(max=30) List<@NotNull @Valid ExercicioPlano> exercicios) {}
    public record Vigencia(LocalDate inicio,LocalDate fim,@Min(0) @Max(30) Integer avisoDias) {}
    public record Plano(@NotBlank @Size(max=120) String nome,@NotBlank @Size(max=120) String objetivo,@Positive Long metodologiaId,
        @NotEmpty @Size(max=14) List<@NotNull @Valid Sessao> sessoes,@Valid Vigencia vigencia) {
        public Plano(String nome,String objetivo,Long metodologiaId,List<Sessao> sessoes){this(nome,objetivo,metodologiaId,sessoes,null);}
    }
    public record Salvar(@PositiveOrZero Long versao,@NotNull @Valid Plano plano) {}
    public record Publicar(@NotNull @PositiveOrZero Long versao,@NotNull UUID operacao) {}
    public record Publicado(Long id,Long versao,Long planoId,Instant criadoEm,Vigencia vigencia) {}
    public record Rascunho(Long versao,Plano plano,Publicado ultimaPublicacao,Map<Long,String> nomesExercicios,Map<Long,senac.tsi.physique.dto.VideoExercicioResponse> videosCatalogo) {}
    public record ExercicioResumo(Long id,String nome,String grupo,senac.tsi.physique.dto.VideoExercicioResponse video) {}
    private final ProfissionalService profissionais;
    private final VinculoProfissionalAlunoRepository vinculos;
    private final UsuarioRepository usuarios;
    private final ExercicioRepository exercicios;
    private final MetodologiaProfissionalRepository metodologias;
    private final RascunhoPrescricaoRepository rascunhos;
    private final PublicacaoPrescricaoRepository publicacoes;
    private final PlanoTreinoRepository planos;
    private final PlanoTreinoItemRepository itens;
    private final TreinoRepository treinos;
    private final TreinoSerieRepository series;
    private final UsuarioPlanoTreinoRepository usuarioPlanos;
    private final UsuarioTreinoRepository usuarioTreinos;
    private final ObjectMapper mapper;
    public PrescricaoService(ProfissionalService p,VinculoProfissionalAlunoRepository v,UsuarioRepository u,ExercicioRepository e,MetodologiaProfissionalRepository m,
        RascunhoPrescricaoRepository r,PublicacaoPrescricaoRepository pub,PlanoTreinoRepository pl,PlanoTreinoItemRepository i,TreinoRepository t,TreinoSerieRepository s,
        UsuarioPlanoTreinoRepository up,UsuarioTreinoRepository ut,ObjectMapper om) {
        profissionais=p; vinculos=v; usuarios=u; exercicios=e; metodologias=m; rascunhos=r; publicacoes=pub; planos=pl; itens=i; treinos=t; series=s; usuarioPlanos=up; usuarioTreinos=ut; mapper=om;
    }
    private ResponseStatusException missing() { return new ResponseStatusException(HttpStatus.NOT_FOUND,"Aluno não encontrado entre seus vínculos ativos"); }
    private Long link(Long p,Long u) { profissionais.identidade(p); return vinculos.findActiveId(p,u).orElseThrow(this::missing); }
    private Publicado dto(PublicacaoPrescricao p) { return new Publicado(p.getId(),p.getVersao(),p.getPlano().getId(),p.getCriadoEm(),
        p.getVigenciaInicio()==null?null:new Vigencia(p.getVigenciaInicio(),p.getVigenciaFim(),p.getAvisoDias())); }
    private Vigencia normalize(Vigencia v) {
        if(v==null || v.inicio()==null && v.fim()==null && v.avisoDias()==null)return null;
        if(v.inicio()==null || v.fim()==null || v.inicio().isAfter(v.fim()) || v.inicio().getYear()<1000 || v.fim().getYear()>9999
            || v.avisoDias()!=null && (v.avisoDias()<0 || v.avisoDias()>30))
            throw new IllegalArgumentException("Informe início e término válidos, com início até o término e aviso de 0 a 30 dias.");
        return new Vigencia(v.inicio(),v.fim(),v.avisoDias()==null?7:v.avisoDias());
    }
    private Plano parse(String value) { try { return mapper.readValue(value,Plano.class); } catch (Exception e) { throw new IllegalStateException("Prescrição armazenada inválida",e); } }
    private String json(Plano value) { try { return mapper.writeValueAsString(value); } catch (Exception e) { throw new IllegalArgumentException("Prescrição inválida",e); } }
    private void validate(Long p,Plano plan,Set<Long> retained) {
        normalize(plan.vigencia());
        Set<Long> ids=new HashSet<>(); int total=0;
        for (var session:plan.sessoes()) {
            Set<Long> unique=new HashSet<>();
            for (var e:session.exercicios()) {
                senac.tsi.physique.services.YoutubeVideo.id(e.videoUrl());
                if (!unique.add(e.exercicioId())) throw new IllegalArgumentException("Use um único bloco por exercício em cada sessão");
                ids.add(e.exercicioId()); total+=e.series().size();
                for (var s:e.series()) if (s.repeticoesMin()>s.repeticoesMax() || (s.cargaSugerida()!=null && !Double.isFinite(s.cargaSugerida()))) throw new IllegalArgumentException("Confira a faixa de repetições e a carga");
            }
        }
        if (total>400) throw new IllegalArgumentException("A prescrição excede o limite técnico de 400 séries");
        var selectedExercises=exercicios.findAllById(ids);
        if (selectedExercises.size()!=ids.size() || selectedExercises.stream().anyMatch(e->!e.isCatalogoDisponivel()&&!retained.contains(e.getId())))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Exercício indisponível para nova seleção");
        if (plan.metodologiaId()!=null) method(p,plan.metodologiaId());
    }
    private MetodologiaProfissional method(Long p,Long id) { return metodologias.findByIdAndProfissionalId(id,p).filter(MetodologiaProfissional::isAtivo).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Metodologia indisponível entre as suas")); }
    @Transactional(readOnly=true)
    public Rascunho ler(Long p,Long u) {
        Long id=link(p,u); var r=rascunhos.findByVinculoId(id).orElse(null);
        Plano plan=r==null?null:parse(r.getConteudo()); Map<Long,String> names=new HashMap<>();
        Map<Long,senac.tsi.physique.dto.VideoExercicioResponse> videos=new HashMap<>();
        if(plan!=null) exercicios.findAllById(plan.sessoes().stream().flatMap(s->s.exercicios().stream()).map(ExercicioPlano::exercicioId).distinct().toList()).forEach(e->{names.put(e.getId(),e.getNome());videos.put(e.getId(),senac.tsi.physique.services.YoutubeVideo.catalog(e.getVideo()));});
        return new Rascunho(r==null?null:r.getVersao(),plan,publicacoes.findFirstByVinculoIdOrderByIdDesc(id).map(this::dto).orElse(null),names,videos);
    }
    @Transactional(readOnly=true)
    public ProfissionalService.Pagina<ExercicioResumo> catalogo(Long p,String q,int page) {
        profissionais.identidade(p);
        var found=exercicios.findByCatalogoDisponivelTrueAndNomeContainingIgnoreCase(q,PageRequest.of(page,20,Sort.by("nome").and(Sort.by("id"))));
        return new ProfissionalService.Pagina<>(found.map(e->new ExercicioResumo(e.getId(),e.getNome(),e.getGrupoMuscular().getNome(),senac.tsi.physique.services.YoutubeVideo.catalog(e.getVideo()))).getContent(),found.getNumber(),found.getTotalPages(),found.getTotalElements());
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public Rascunho salvar(Long p,Long u,Salvar request) {
        Long id=link(p,u); usuarios.findByIdForUpdate(u).orElseThrow(this::missing);
        var v=vinculos.findById(id).filter(VinculoProfissionalAluno::isAtivo).orElseThrow(this::missing);
        var r=rascunhos.findByVinculoId(id).orElse(null);
        if (!Objects.equals(r==null?null:r.getVersao(),request.versao())) throw new ResponseStatusException(HttpStatus.CONFLICT,"O rascunho mudou. Recarregue antes de salvar.");
        Set<Long> retained=r==null?Set.of():parse(r.getConteudo()).sessoes().stream().flatMap(s->s.exercicios().stream()).map(ExercicioPlano::exercicioId).collect(java.util.stream.Collectors.toSet());
        validate(p,request.plano(),retained);
        var validity=request.plano().vigencia()==null && r!=null ? parse(r.getConteudo()).vigencia() : request.plano().vigencia();
        var normalized=new Plano(request.plano().nome(),request.plano().objetivo(),request.plano().metodologiaId(),request.plano().sessoes().stream().map(s->new Sessao(s.nome(),s.orientacao(),s.exercicios().stream().map(e->new ExercicioPlano(e.exercicioId(),e.series(),senac.tsi.physique.services.YoutubeVideo.canonical(e.videoUrl()))).toList())).toList(),normalize(validity));
        if (r==null) r=new RascunhoPrescricao(v); r.setConteudo(json(normalized)); rascunhos.saveAndFlush(r);
        return ler(p,u);
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public Publicado publicar(Long p,Long u,Publicar request) {
        Long id=link(p,u); var user=usuarios.findByIdForUpdate(u).orElseThrow(this::missing);
        var v=vinculos.findById(id).filter(VinculoProfissionalAluno::isAtivo).orElseThrow(this::missing);
        String op=request.operacao().toString(); var previous=publicacoes.findByVinculoIdAndOperacao(id,op).orElse(null);
        if (previous!=null) {
            if (!previous.getVersao().equals(request.versao())) throw new ResponseStatusException(HttpStatus.CONFLICT,"Esta operação já foi usada para outra versão");
            return dto(previous);
        }
        var r=rascunhos.findByVinculoId(id).orElseThrow(()->new ResponseStatusException(HttpStatus.CONFLICT,"Salve o rascunho antes de publicar"));
        if (!r.getVersao().equals(request.versao())) throw new ResponseStatusException(HttpStatus.CONFLICT,"O rascunho mudou. Recarregue antes de publicar.");
        var latest=publicacoes.findFirstByVinculoIdOrderByIdDesc(id).orElse(null);
        if (latest!=null && latest.getVersao().equals(r.getVersao())) return dto(latest);
        Plano plan=parse(r.getConteudo()); validate(p,plan,plan.sessoes().stream().flatMap(s->s.exercicios().stream()).map(ExercicioPlano::exercicioId).collect(java.util.stream.Collectors.toSet()));
        if (plan.metodologiaId()==null) throw new IllegalArgumentException("Escolha uma metodologia antes de publicar");
        var method=method(p,plan.metodologiaId()); var identity=profissionais.identidade(p);
        var plano=new PlanoTreino(); plano.setNome(plan.nome().trim()); plano.setObjetivo(plan.objetivo().trim()); plano.setMetodologias(method.getNome()); plano.setDestinatario(user); planos.saveAndFlush(plano);
        Treino first=null; int order=0;
        for (var session:plan.sessoes()) {
            var t=new Treino(); t.setNome(session.nome().trim()); t.setObjetivo(plan.objetivo().trim()); t.setMetodologia(method.getNome()); t.setCriadorNome(identity.nome()); t.setDestinatario(user); t.setOrientacao(session.orientacao());
            t.setExercicios(session.exercicios().stream().map(e->exercicios.getReferenceById(e.exercicioId())).toList()); treinos.saveAndFlush(t); if(first==null) first=t;
            var item=new PlanoTreinoItem(); item.setPlanoTreino(plano); item.setTreino(t); item.setOrdem(++order); item.setNomeExibicao(t.getNome()); itens.save(item);
            int exerciseOrder=0;
            for (var e:session.exercicios()) { exerciseOrder++; int n=0;
                var video=e.videoUrl()==null || e.videoUrl().isBlank() ? senac.tsi.physique.services.YoutubeVideo.catalog(exercicios.getReferenceById(e.exercicioId()).getVideo()) : senac.tsi.physique.services.YoutubeVideo.fromId(senac.tsi.physique.services.YoutubeVideo.id(e.videoUrl()));
                for (var s:e.series()) { var row=new TreinoSerie(); row.setTreinoBase(t); row.setExercicio(exercicios.getReferenceById(e.exercicioId())); row.setOrdemExercicio(exerciseOrder); row.setNumeroSerie(++n);
                    row.setVideoYoutubeId(video==null?null:video.videoId());
                    row.setRepeticoesMin(s.repeticoesMin()); row.setRepeticoesMax(s.repeticoesMax()); row.setCargaSugerida(s.cargaSugerida()); row.setRir(s.rir()); row.setDescansoSegundos(s.descansoSegundos()); row.setTempoExecucao(s.tempoExecucao()); row.setObservacao(s.observacao()); series.save(row); }
            }
        }
        usuarioPlanos.findAllByUsuarioIdAndAtivoTrue(u).forEach(a->a.setAtivo(false));
        usuarioTreinos.findAllByUsuarioIdAndAtivoTrue(u).forEach(a->a.setAtivo(false));
        var up=new UsuarioPlanoTreino(); up.setUsuario(user); up.setPlanoTreino(plano); usuarioPlanos.save(up);
        var ut=new UsuarioTreino(); ut.setUsuario(user); ut.setTreino(first); ut.setDataInicio(LocalDate.now()); usuarioTreinos.save(ut);
        var validity=normalize(plan.vigencia());
        return dto(publicacoes.saveAndFlush(new PublicacaoPrescricao(v,op,r.getVersao(),plano,
            validity==null?null:validity.inicio(),validity==null?null:validity.fim(),validity==null?null:validity.avisoDias())));
    }
}
