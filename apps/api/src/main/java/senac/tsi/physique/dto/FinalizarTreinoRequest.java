package senac.tsi.physique.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDate;
import java.util.List;

@Schema(name = "FinalizarTreinoRequest", description = "Payload para confirmar/finalizar um treino no app")
public class FinalizarTreinoRequest {
    @Schema(description = "ID do usuário que finalizou o treino", example = "1")
    @NotNull(message = "O usuário é obrigatório")
    @Positive(message = "O ID do usuário deve ser maior que zero")
    private Long usuarioId;

    @Schema(description = "ID do treino finalizado", example = "1")
    @NotNull(message = "O treino é obrigatório")
    @Positive(message = "O ID do treino deve ser maior que zero")
    private Long treinoId;

    @Schema(description = "Data da finalização do treino", example = "2026-05-25")
    private LocalDate data;

    @Schema(description = "Instante UTC da execução; enviar junto com fusoHorario")
    private java.time.Instant realizadoEm;
    @Schema(description = "Fuso do aluno, por exemplo America/Sao_Paulo; validado pelo servidor")
    @jakarta.validation.constraints.Size(max = 64)
    private String fusoHorario;
    public java.time.Instant getRealizadoEm() { return realizadoEm; }
    public void setRealizadoEm(java.time.Instant value) { realizadoEm = value; }
    public String getFusoHorario() { return fusoHorario; }
    public void setFusoHorario(String value) { fusoHorario = value; }

    @Schema(description = "Séries executadas durante o treino")
    @NotEmpty(message = "Informe pelo menos uma série executada")
    @jakarta.validation.constraints.Size(max = 400, message = "Uma execução suporta no máximo 400 séries")
    @Valid
    private List<@NotNull(message = "Uma série não pode ser nula") SerieExecutadaRequest> series;

    public FinalizarTreinoRequest() {}

    public Long getUsuarioId() { return usuarioId; }
    public void setUsuarioId(Long usuarioId) { this.usuarioId = usuarioId; }
    public Long getTreinoId() { return treinoId; }
    public void setTreinoId(Long treinoId) { this.treinoId = treinoId; }
    public LocalDate getData() { return data; }
    public void setData(LocalDate data) { this.data = data; }
    public List<SerieExecutadaRequest> getSeries() { return series; }
    public void setSeries(List<SerieExecutadaRequest> series) { this.series = series; }
}
