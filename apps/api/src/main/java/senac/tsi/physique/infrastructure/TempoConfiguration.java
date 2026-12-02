package senac.tsi.physique.infrastructure;

import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class TempoConfiguration {
    @Bean public Clock physiqueClock() { return Clock.systemDefaultZone(); }
}
