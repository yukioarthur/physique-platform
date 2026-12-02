package senac.tsi.physique.apikey;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;

/** Authorization for user-owned data. PROFESSOR needs an explicit student link in a future slice. */
@Component
public class ResourceAccessPolicy {
    private final HttpServletRequest request;

    public ResourceAccessPolicy(HttpServletRequest request) {
        this.request = request;
    }

    public ApiKeyAuthenticationContext current() {
        Object context = request.getAttribute(ApiKeyAuthenticationContext.REQUEST_ATTRIBUTE_NAME);
        if (context instanceof ApiKeyAuthenticationContext authenticated) {
            return authenticated;
        }
        throw new ApiKeyValidationException("Missing authentication context");
    }

    public void requireUsuario(Long usuarioId) {
        var context = current();
        if (context.getAccessPlan() != ApiAccessPlan.ADMIN
                && (context.getUsuarioId() == null || !context.getUsuarioId().equals(usuarioId))) {
            throw new ResourceAccessDeniedException();
        }
    }

    /** Null means all users only for ADMIN; every other identity is scoped to itself. */
    public Long scopeUsuario(Long requestedUsuarioId) {
        var context = current();
        if (context.getAccessPlan() == ApiAccessPlan.ADMIN) {
            return requestedUsuarioId;
        }
        Long effectiveId = requestedUsuarioId == null ? context.getUsuarioId() : requestedUsuarioId;
        if (effectiveId == null) {
            throw new ResourceAccessDeniedException();
        }
        requireUsuario(effectiveId);
        return effectiveId;
    }
}
