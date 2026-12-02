package senac.tsi.physique.admin;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public record AdminLimits(int bytes, int linhas, int trabalhos, int pendentes, int globalMinuto, int atorMinuto, long intervaloMs) {
    public AdminLimits(@Value("${physique.admin.max-bytes:262144}") int bytes,
        @Value("${physique.admin.max-rows:250}") int linhas,
        @Value("${physique.admin.max-jobs:5}") int trabalhos,
        @Value("${physique.admin.max-pending-items:1000}") int pendentes,
        @Value("${physique.admin.global-per-minute:20}") int globalMinuto,
        @Value("${physique.admin.actor-per-minute:10}") int atorMinuto,
        @Value("${physique.admin.item-interval-ms:1000}") long intervaloMs) {
        if(bytes<1024||bytes>1048576||linhas<1||linhas>1000||trabalhos<1||trabalhos>20||pendentes<linhas||pendentes>5000
            ||globalMinuto<1||globalMinuto>120||atorMinuto<1||atorMinuto>globalMinuto||intervaloMs<100||intervaloMs>60000)
            throw new IllegalArgumentException("Limites administrativos inválidos");
        this.bytes=bytes;this.linhas=linhas;this.trabalhos=trabalhos;this.pendentes=pendentes;
        this.globalMinuto=globalMinuto;this.atorMinuto=atorMinuto;this.intervaloMs=intervaloMs;
    }
}
