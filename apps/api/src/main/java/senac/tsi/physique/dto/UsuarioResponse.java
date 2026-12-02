package senac.tsi.physique.dto;

import senac.tsi.physique.entities.Usuario;
import org.springframework.hateoas.server.core.Relation;

/** Explicit output allow-list: credentials never belong to a user representation. */
@Relation(collectionRelation = "usuarioList", itemRelation = "usuario")
public record UsuarioResponse(Long id, String nome, String email, Integer idade,
                              String objetivo, Double pesoCorporal) {
    public static UsuarioResponse from(Usuario usuario) {
        return new UsuarioResponse(usuario.getId(), usuario.getNome(), usuario.getEmail(),
                usuario.getIdade(), usuario.getObjetivo(), usuario.getPesoCorporal());
    }
}
