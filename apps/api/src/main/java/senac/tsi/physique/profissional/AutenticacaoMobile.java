package senac.tsi.physique.profissional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.HexFormat;

@Service
public class AutenticacaoMobile {
    public static final String ATOR="physique.mobile.profissional", HASH="physique.mobile.hash";
    private final ProfissionalService profissionais;
    private final ProfissionalRepository identidades;
    private final SessaoMobileRepository sessoes;
    private final SecureRandom random=new SecureRandom();
    public AutenticacaoMobile(ProfissionalService p,ProfissionalRepository i,SessaoMobileRepository s) { profissionais=p; identidades=i; sessoes=s; }
    public record Login(ProfissionalService.Identidade profissional,String token,Instant expiraEm) {}
    static String hash(String token) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8))); }
        catch (java.security.NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
    @Transactional
    public Login login(String email,String senha) {
        var p=profissionais.autenticar(email,senha);
        byte[] bytes=new byte[32]; random.nextBytes(bytes);
        String token=Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        Instant now=Instant.now().truncatedTo(ChronoUnit.MICROS), expires=now.plus(30,ChronoUnit.MINUTES);
        sessoes.deleteByExpiraEmBefore(now);
        sessoes.saveAndFlush(new SessaoMobile(hash(token),identidades.getReferenceById(p.id()),expires));
        return new Login(p,token,expires);
    }
    @Transactional(readOnly=true)
    public Long autenticar(String token) {
        if (!token.matches("[A-Za-z0-9_-]{43}")) throw invalid();
        var s=sessoes.findById(hash(token)).orElseThrow(AutenticacaoMobile::invalid);
        if (!s.getExpiraEm().isAfter(Instant.now()) || !s.getProfissional().isAtivo()) throw invalid();
        return s.getProfissional().getId();
    }
    @Transactional public void sair(String hash) { sessoes.deleteById(hash); }
    private static ResponseStatusException invalid() { return new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Seu acesso de personal expirou. Entre novamente."); }
}
