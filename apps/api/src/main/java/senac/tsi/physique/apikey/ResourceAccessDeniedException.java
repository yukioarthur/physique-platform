package senac.tsi.physique.apikey;

public class ResourceAccessDeniedException extends RuntimeException {
    public ResourceAccessDeniedException() {
        super("Acesso negado ao recurso solicitado");
    }
}
