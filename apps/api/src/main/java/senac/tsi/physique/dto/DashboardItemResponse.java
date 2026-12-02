package senac.tsi.physique.dto;

public class DashboardItemResponse {
    private Long id;
    private String titulo;
    private String descricao;

    public DashboardItemResponse() {}

    public DashboardItemResponse(Long id, String titulo, String descricao) {
        this.id = id;
        this.titulo = titulo;
        this.descricao = descricao;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getTitulo() { return titulo; }
    public void setTitulo(String titulo) { this.titulo = titulo; }
    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) { this.descricao = descricao; }
}
