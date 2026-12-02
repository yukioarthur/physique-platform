package senac.tsi.physique.services;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Locale;
import java.util.Set;
import senac.tsi.physique.dto.VideoExercicioResponse;

/** Parses references only. Never fetches or downloads the supplied URL. */
public final class YoutubeVideo {
    private YoutubeVideo() {}
    public static String id(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            if (value.length() > 500) throw new IllegalArgumentException();
            var uri = URI.create(value.trim());
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getRawUserInfo() != null || uri.getPort() != -1 || uri.getHost() == null) throw new IllegalArgumentException();
            String host = uri.getHost().toLowerCase(Locale.ROOT), path = uri.getRawPath(), id;
            if (Set.of("youtu.be", "www.youtu.be").contains(host)) {
                id = path.startsWith("/") ? path.substring(1) : "";
            } else if (Set.of("youtube.com", "www.youtube.com", "m.youtube.com", "www.youtube-nocookie.com").contains(host)) {
                if ("/watch".equals(path) && !host.equals("www.youtube-nocookie.com")) {
                    var ids = new ArrayList<String>();
                    for (var pair : (uri.getRawQuery() == null ? "" : uri.getRawQuery()).split("&")) {
                        var part = pair.split("=", 2);
                        if ("v".equals(URLDecoder.decode(part[0], StandardCharsets.UTF_8))) ids.add(part.length == 2 ? URLDecoder.decode(part[1], StandardCharsets.UTF_8) : "");
                    }
                    if (ids.size() != 1) throw new IllegalArgumentException();
                    id = ids.get(0);
                } else {
                    var parts = path.split("/", -1);
                    if (parts.length != 3 || !Set.of("embed", "shorts", "live").contains(parts[1]) || (host.equals("www.youtube-nocookie.com") && !parts[1].equals("embed"))) throw new IllegalArgumentException();
                    id = parts[2];
                }
            } else throw new IllegalArgumentException();
            if (!id.matches("[A-Za-z0-9_-]{11}")) throw new IllegalArgumentException();
            return id;
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Informe um link HTTPS válido de um vídeo do YouTube");
        }
    }
    public static String canonical(String value) { var id = id(value); return id == null ? null : "https://www.youtube.com/watch?v=" + id; }
    public static VideoExercicioResponse fromId(String id) {
        return id != null && id.matches("[A-Za-z0-9_-]{11}") ? new VideoExercicioResponse("YOUTUBE", id, "https://www.youtube.com/watch?v=" + id) : null;
    }
    public static VideoExercicioResponse catalog(String value) {
        try { return fromId(id(value)); } catch (IllegalArgumentException e) { return null; }
    }
}
