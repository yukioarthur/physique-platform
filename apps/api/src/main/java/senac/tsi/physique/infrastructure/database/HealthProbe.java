package senac.tsi.physique.infrastructure.database;

/** Container healthcheck using only the JRE shipped with the application. */
public final class HealthProbe {
    private HealthProbe() {}
    public static void main(String[] args) {
        try {
            var request=java.net.http.HttpRequest.newBuilder(java.net.URI.create("http://127.0.0.1:8080/actuator/health"))
                .timeout(java.time.Duration.ofSeconds(4)).GET().build();
            var response=java.net.http.HttpClient.newBuilder().connectTimeout(java.time.Duration.ofSeconds(2)).build()
                .send(request,java.net.http.HttpResponse.BodyHandlers.ofString());
            if(response.statusCode()!=200 || !response.body().contains("\"UP\""))System.exit(1);
        } catch(Exception ignored){System.exit(1);}
    }
}
