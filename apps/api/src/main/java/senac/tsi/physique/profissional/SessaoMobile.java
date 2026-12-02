package senac.tsi.physique.profissional;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name="sessao_profissional_mobile", indexes=@Index(name="ix_sessao_mobile_expira",columnList="expira_em"))
public class SessaoMobile {
    @Id @Column(length=64) private String tokenHash;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="profissional_id",nullable=false) private Profissional profissional;
    @Column(name="expira_em",nullable=false) private Instant expiraEm;
    protected SessaoMobile() {}
    SessaoMobile(String hash, Profissional profissional, Instant expiry) { tokenHash=hash; this.profissional=profissional; expiraEm=expiry; }
    public Profissional getProfissional() { return profissional; }
    public Instant getExpiraEm() { return expiraEm; }
}
