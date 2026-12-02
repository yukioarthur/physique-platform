package senac.tsi.physique.infrastructure.database;

import org.flywaydb.core.Flyway;
import senac.tsi.physique.services.PasswordService;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.*;
import java.util.Map;

/** Explicit operator process. Never registered as an HTTP controller or startup runner. */
public final class DatabaseTool {
    private DatabaseTool() {}

    static String setting(Map<String,String> env, String key) throws Exception {
        String direct = env.get(key), file = env.get(key + "_FILE");
        if (direct != null && file != null) throw new IllegalArgumentException("Use somente uma origem para " + key);
        String value = file == null ? direct : Files.readString(Path.of(file)).replaceFirst("\\r?\\n$", "");
        if (value == null || value.isBlank()) throw new IllegalArgumentException("Configuração obrigatória: " + key);
        return value;
    }

    static String url(Map<String,String> env) throws Exception {
        String url = setting(env, "PHYSIQUE_DB_URL");
        if (!url.matches("jdbc:mysql://[^\\s/?@]+/[A-Za-z0-9_]+(?:\\?[^\\s]*)?") ||
            url.matches("(?i).*([?&])(user|password)=.*"))
            throw new IllegalArgumentException("Informe origem/schema MySQL explícitos; credenciais ficam em variáveis separadas.");
        return url;
    }

    public static void main(String[] args) {
        try { execute(args, System.getenv()); }
        catch (Exception error) {
            // Do not print driver exceptions: they may contain connection properties.
            System.err.println("Operação de banco não concluída (" + error.getClass().getSimpleName() + "). Confira configuração, permissões e histórico de migrations; nenhum clean/baseline automático foi executado.");
            System.exit(1);
        }
    }

    static void execute(String[] args, Map<String,String> env) throws Exception {
        if (args.length != 1 || !java.util.Set.of("info","validate","migrate","bootstrap-professional","bootstrap-admin").contains(args[0]))
            throw new IllegalArgumentException("Use info, validate, migrate, bootstrap-professional ou bootstrap-admin.");
        String url = url(env);
        if(args[0].equals("bootstrap-admin")){bootstrapAdmin(url,env);return;}
        if (args[0].equals("bootstrap-professional")) {
            bootstrap(url, env); return;
        }
        String user = setting(env, "PHYSIQUE_MIGRATION_USER"), password = setting(env, "PHYSIQUE_MIGRATION_PASSWORD");
        try (var connection = DriverManager.getConnection(url,user,password)) {
            if (!connection.getMetaData().getDatabaseProductName().equals("MySQL")) throw new IllegalArgumentException("MySQL exigido");
        }
        Flyway flyway = Flyway.configure().dataSource(url,user,password).locations("classpath:db/migration")
            .cleanDisabled(true).baselineOnMigrate(false).validateOnMigrate(true).outOfOrder(false).load();
        switch (args[0]) {
            case "migrate" -> { var result = flyway.migrate(); System.out.println("Migrations aplicadas: " + result.migrationsExecuted); }
            case "validate" -> { flyway.validate(); System.out.println("Migrations validadas."); }
            default -> { for (var item : flyway.info().all()) System.out.println(item.getVersion() + " " + item.getState()); }
        }
    }

    private static void bootstrapAdmin(String url,Map<String,String> env)throws Exception{
        String email=setting(env,"PHYSIQUE_INITIAL_ADMIN_EMAIL").strip().toLowerCase(java.util.Locale.ROOT);
        String name=setting(env,"PHYSIQUE_INITIAL_ADMIN_NAME").strip(),password=setting(env,"PHYSIQUE_INITIAL_ADMIN_PASSWORD"),secret=setting(env,"PHYSIQUE_INITIAL_ADMIN_TOTP");
        if(!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")||email.length()>160||name.length()>120||password.length()<12||password.length()>200)throw new IllegalArgumentException("Credenciais administrativas inválidas");
        senac.tsi.physique.admin.AdminCrypto.base32(secret);
        byte[] key=senac.tsi.physique.admin.AdminCrypto.key(setting(env,"PHYSIQUE_ADMIN_SECRET_KEY_FILE"));
        try(var c=DriverManager.getConnection(url,setting(env,"PHYSIQUE_DB_USER"),setting(env,"PHYSIQUE_DB_PASSWORD"))){
            if(!c.getMetaData().getDatabaseProductName().equals("MySQL"))throw new IllegalArgumentException("MySQL exigido");
            try(var s=c.prepareStatement("select get_lock('physique.first-admin',10)");var r=s.executeQuery()){if(!r.next()||r.getInt(1)!=1)throw new IllegalStateException("Operação ocupada");}
            try{
                c.setAutoCommit(false);
                try(var s=c.prepareStatement("select count(*) from admin_usuario");var r=s.executeQuery()){r.next();if(r.getLong(1)!=0)throw new IllegalStateException("Administrador já existe");}
                try(var s=c.prepareStatement("insert into admin_usuario(email,nome,senha_hash,totp_cifrado) values(?,?,?,?)")){
                    s.setString(1,email);s.setString(2,name);s.setString(3,new PasswordService(false).encode(password));
                    s.setString(4,senac.tsi.physique.admin.AdminCrypto.encrypt(secret,key));s.executeUpdate();c.commit();
                }
                System.out.println("Administrador de catálogo criado; acesso exige senha e autenticador. Segredos não foram exibidos.");
            }catch(Exception e){c.rollback();throw e;}
            finally{try(var s=c.prepareStatement("select release_lock('physique.first-admin')")){s.execute();}}
        }
    }

    private static void bootstrap(String url, Map<String,String> env) throws Exception {
        String email = setting(env,"PHYSIQUE_INITIAL_EMAIL").trim().toLowerCase(java.util.Locale.ROOT);
        String name = setting(env,"PHYSIQUE_INITIAL_NAME").trim();
        String password = setting(env,"PHYSIQUE_INITIAL_PASSWORD");
        if (!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+") || email.length()>160 || name.length()>120 || password.length()<12 || password.length()>200)
            throw new IllegalArgumentException("Dados iniciais inválidos; senha deve ter ao menos 12 caracteres.");
        try (var connection=DriverManager.getConnection(url,setting(env,"PHYSIQUE_DB_USER"),setting(env,"PHYSIQUE_DB_PASSWORD"))) {
            String lock="physique.first-professional";
            try(var statement=connection.prepareStatement("select get_lock(?,10)")) {
                statement.setString(1,lock);try(var rows=statement.executeQuery()){if(!rows.next() || rows.getInt(1)!=1)throw new IllegalStateException("Bootstrap ocupado");}
            }
            try {
                connection.setAutoCommit(false);
                try(var statement=connection.prepareStatement("select count(*) from profissional");var rows=statement.executeQuery()) {
                    rows.next();if(rows.getLong(1)!=0)throw new IllegalStateException("Há profissional cadastrado; nenhuma conta foi alterada");
                }
                try(var statement=connection.prepareStatement("insert into profissional(nome,email,senha_hash,ativo) values (?,?,?,true)",Statement.RETURN_GENERATED_KEYS)) {
                    statement.setString(1,name);statement.setString(2,email);statement.setString(3,new PasswordService(false).encode(password));
                    statement.executeUpdate();connection.commit();System.out.println("Primeiro profissional criado. Nenhuma conta padrão foi habilitada.");
                }
            } catch(Exception e) {connection.rollback();throw e;}
            finally {
                try(var statement=connection.prepareStatement("select release_lock(?)")){statement.setString(1,lock);statement.execute();}
            }
        }
    }
}
