package senac.tsi.physique.profissional;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
public interface SessaoMobileRepository extends JpaRepository<SessaoMobile,String> {
    long deleteByExpiraEmBefore(Instant now);
}
