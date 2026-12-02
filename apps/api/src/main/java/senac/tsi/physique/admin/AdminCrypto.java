package senac.tsi.physique.admin;

import java.nio.file.*;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.Instant;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.*;

/** JDK cryptography. TOTP RFC 6238/HMAC-SHA1, 30 seconds, six digits. */
public final class AdminCrypto {
    private AdminCrypto(){}
    public static byte[] key(String file) {
        try {byte[] key=Base64.getDecoder().decode(Files.readString(Path.of(file)).trim());
            if(key.length!=32)throw new IllegalArgumentException();return key;
        } catch(Exception e){throw new IllegalStateException("Configure chave administrativa externa de 32 bytes em base64");}
    }
    public static String encrypt(String secret, byte[] key) {
        try {byte[] iv=new byte[12];new SecureRandom().nextBytes(iv);
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,iv));
            cipher.updateAAD("physique-admin-totp-v1".getBytes(StandardCharsets.UTF_8));
            byte[] encrypted=cipher.doFinal(secret.getBytes(StandardCharsets.US_ASCII));
            return Base64.getEncoder().encodeToString(ByteBuffer.allocate(12+encrypted.length).put(iv).put(encrypted).array());
        }catch(Exception e){throw new IllegalStateException("Cifra administrativa indisponível");}
    }
    public static String decrypt(String value,byte[] key) {
        try {byte[] bytes=Base64.getDecoder().decode(value);
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.DECRYPT_MODE,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,Arrays.copyOf(bytes,12)));
            cipher.updateAAD("physique-admin-totp-v1".getBytes(StandardCharsets.UTF_8));
            return new String(cipher.doFinal(Arrays.copyOfRange(bytes,12,bytes.length)),StandardCharsets.US_ASCII);
        }catch(Exception e){throw new IllegalStateException("Credencial administrativa indisponível");}
    }
    public static byte[] base32(String secret) {
        if(secret==null||!secret.matches("[A-Z2-7]{32}"))throw new IllegalArgumentException("TOTP exige 20 bytes base32");
        var out=new java.io.ByteArrayOutputStream();int bits=0,value=0;
        for(char c:secret.toCharArray()){value=(value<<5)|"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c);bits+=5;
            if(bits>=8){bits-=8;out.write((value>>bits)&255);}}
        return out.toByteArray();
    }
    static String code(String secret,long step) {
        try {Mac mac=Mac.getInstance("HmacSHA1");mac.init(new SecretKeySpec(base32(secret),"HmacSHA1"));
            byte[] hash=mac.doFinal(ByteBuffer.allocate(8).putLong(step).array());int offset=hash[19]&15;
            int value=ByteBuffer.wrap(hash,offset,4).getInt()&0x7fffffff;
            return String.format(Locale.ROOT,"%06d",value%1000000);
        }catch(GeneralSecurityException e){throw new IllegalStateException(e);}
    }
    static long verify(String secret,String code,Instant now,long last) {
        if(code==null||!code.matches("[0-9]{6}"))return -1;
        long step=now.getEpochSecond()/30;
        for(long candidate=step-1;candidate<=step+1;candidate++)
            if(candidate>last && MessageDigest.isEqual(code(secret,candidate).getBytes(StandardCharsets.US_ASCII),code.getBytes(StandardCharsets.US_ASCII)))return candidate;
        return -1;
    }
}
