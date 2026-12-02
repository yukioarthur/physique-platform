package senac.tsi.physique.dto;

import senac.tsi.physique.entities.ResultadoTreino;
import senac.tsi.physique.entities.Treino;
import org.springframework.hateoas.server.core.Relation;

import java.time.LocalDate;

/** Keeps the existing result fields and public workout catalog, with a safe user representation. */
@Relation(collectionRelation = "resultadoTreinoList", itemRelation = "resultadoTreino")
public record ResultadoTreinoResponse(Long id, Treino treino, UsuarioResponse usuario,
                                     LocalDate data, String listaSerieRepeticao, Integer quantidadeSeriesTreino,
                                     Double pesoAnterior, Double pesoRecomendado, Double volumeTotal, String status,
                                     java.time.Instant realizadoEm, String fusoHorario) {
    public static ResultadoTreinoResponse from(ResultadoTreino resultado) {
        return new ResultadoTreinoResponse(resultado.getId(), resultado.getTreino(),
                UsuarioResponse.from(resultado.getUsuario()), resultado.getData(), resultado.getListaSerieRepeticao(),
                resultado.getQuantidadeSeriesTreino(), resultado.getPesoAnterior(), resultado.getPesoRecomendado(),
                resultado.getVolumeTotal(), resultado.getStatus(), resultado.getRealizadoEm(), resultado.getFusoHorario());
    }
}
