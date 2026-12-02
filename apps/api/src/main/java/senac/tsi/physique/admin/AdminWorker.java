package senac.tsi.physique.admin;

import java.util.concurrent.*;
import jakarta.annotation.PreDestroy;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component @ConditionalOnProperty(name={"physique.admin.enabled","physique.admin.worker-enabled"},havingValue="true")
public class AdminWorker {
    private final ScheduledExecutorService executor;
    public AdminWorker(AdminCatalog catalog){
        executor=Executors.newSingleThreadScheduledExecutor(r->{var t=new Thread(r,"admin-catalog-worker");t.setDaemon(true);t.setPriority(Thread.MIN_PRIORITY);return t;});
        executor.scheduleWithFixedDelay(()->{try{catalog.tick();}catch(Exception e){
            // Metadata only; never log imported content, credentials or raw SQL exceptions.
            org.slf4j.LoggerFactory.getLogger(AdminWorker.class).warn("Fila administrativa temporariamente indisponível");
        }},1000,1000,TimeUnit.MILLISECONDS);
    }
    @PreDestroy public void close(){executor.shutdown();try{if(!executor.awaitTermination(10,TimeUnit.SECONDS))executor.shutdownNow();}catch(InterruptedException e){executor.shutdownNow();Thread.currentThread().interrupt();}}
}
