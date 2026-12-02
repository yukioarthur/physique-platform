package senac.tsi.physique.dto;

public class DiaTreinadoResponse {
    private String dia;
    private Boolean treinou;
    private Integer quantidadeTreinos;
    public Integer getQuantidadeTreinos() { return quantidadeTreinos; }
    public void setQuantidadeTreinos(Integer value) { quantidadeTreinos = value; }

    public DiaTreinadoResponse() {}

    public DiaTreinadoResponse(String dia, Boolean treinou) {
        this.dia = dia;
        this.treinou = treinou;
    }

    public String getDia() { return dia; }
    public void setDia(String dia) { this.dia = dia; }
    public Boolean getTreinou() { return treinou; }
    public void setTreinou(Boolean treinou) { this.treinou = treinou; }
}
