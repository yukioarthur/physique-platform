package senac.tsi.physique.profissional;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/** Parâmetros iniciais compartilhados entre prescrições do mesmo personal. */
public record PadraoPrescricao(
        @Size(max = 60) String foco,
        @NotEmpty @Size(max = 20) List<@NotNull @Valid Faixa> series,
        @Min(0) @Max(1800) Integer descansoSegundos,
        @Min(0) @Max(10) Integer rir,
        @Size(max = 500) String orientacao) {

    public record Faixa(
            @NotNull @Min(1) @Max(100) Integer repeticoesMin,
            @NotNull @Min(1) @Max(100) Integer repeticoesMax) {
        @AssertTrue(message = "O máximo de repetições deve ser maior ou igual ao mínimo")
        @JsonIgnore
        public boolean isFaixaValida() {
            return repeticoesMin == null || repeticoesMax == null || repeticoesMin <= repeticoesMax;
        }
    }
}
