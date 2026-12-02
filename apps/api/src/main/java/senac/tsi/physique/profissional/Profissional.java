package senac.tsi.physique.profissional;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

@Entity
@Table(name = "profissional")
public class Profissional {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, length = 120) private String nome;
    @Column(nullable = false, unique = true, length = 160) private String email;
    @JsonIgnore @Column(name = "senha_hash", nullable = false, length = 120) private String senhaHash;
    @Column(nullable = false) private boolean ativo = true;
    protected Profissional() {}
    public Profissional(String nome, String email, String senhaHash) { this.nome = nome; this.email = email; this.senhaHash = senhaHash; }
    public Long getId() { return id; }
    public String getNome() { return nome; }
    public String getEmail() { return email; }
    public String getSenhaHash() { return senhaHash; }
    public boolean isAtivo() { return ativo; }
    public void setAtivo(boolean ativo) { this.ativo = ativo; }
}
