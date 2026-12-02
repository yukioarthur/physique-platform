package senac.tsi.physique.dto;

import java.time.LocalDate;
import java.util.List;

public record EvolucaoTreinoResponse(LocalDate inicio, LocalDate fim, Totais totais, List<Semana> semanas) {
    public record Totais(long treinos, long diasComTreino, long seriesRegistradas,
                         long repeticoesRegistradas, double volumeRegistrado, long treinosSemDetalhamento) {}
    public record Semana(LocalDate inicio, LocalDate fim, long treinos, long diasComTreino,
                         long seriesRegistradas, long repeticoesRegistradas, double volumeRegistrado,
                         long treinosSemDetalhamento) {}
}
