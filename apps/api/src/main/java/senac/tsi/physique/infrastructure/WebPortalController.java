package senac.tsi.physique.infrastructure;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.boot.autoconfigure.condition.ConditionalOnResource;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/** Same-origin portal only when the deployment artifact contains the React build. */
@Controller
@ConditionalOnResource(resources="classpath:/static/index.html")
@ConditionalOnProperty(name="physique.portal.embedded", havingValue="true")
public class WebPortalController {
    @GetMapping({"/", "/admin", "/admin/"})
    public String portal(HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-cache");
        return "forward:/index.html";
    }
}
