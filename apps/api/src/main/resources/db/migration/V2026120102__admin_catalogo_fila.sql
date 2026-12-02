ALTER TABLE exercicio ADD COLUMN catalogo_disponivel BOOLEAN NOT NULL DEFAULT TRUE;
CREATE INDEX idx_exercicio_disponivel_nome ON exercicio(catalogo_disponivel,nome);
CREATE INDEX idx_grupo_nome ON grupo_muscular(nome);
CREATE INDEX idx_musculo_grupo_nome ON musculo(grupo_muscular_id,nome);

CREATE TABLE admin_usuario (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 email VARCHAR(160) NOT NULL UNIQUE,
 nome VARCHAR(120) NOT NULL,
 senha_hash VARCHAR(120) NOT NULL,
 totp_cifrado VARCHAR(255) NOT NULL,
 ultimo_passo BIGINT NOT NULL DEFAULT -1,
 ativo BOOLEAN NOT NULL DEFAULT TRUE,
 sessao_versao BIGINT NOT NULL DEFAULT 0
);
CREATE TABLE admin_catalogo (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 codigo VARCHAR(64) NOT NULL UNIQUE,
 versao BIGINT NOT NULL,
 estado VARCHAR(16) NOT NULL,
 rascunho TEXT NOT NULL,
 publicado TEXT,
 exercicio_id BIGINT,
 atualizado_em TIMESTAMP(6) NOT NULL,
 autor_id BIGINT NOT NULL,
 FOREIGN KEY (autor_id) REFERENCES admin_usuario(id),
 FOREIGN KEY (exercicio_id) REFERENCES exercicio(id),
 CONSTRAINT ck_admin_catalogo_estado CHECK (estado IN ('RASCUNHO','PUBLICADO','INATIVO'))
);
CREATE TABLE admin_fila_controle (
 id INTEGER NOT NULL PRIMARY KEY,
 pausada BOOLEAN NOT NULL,
 proximo_em TIMESTAMP(6) NOT NULL,
 janela_em TIMESTAMP(6) NOT NULL,
 admissoes INTEGER NOT NULL
);
INSERT INTO admin_fila_controle VALUES(1,FALSE,'1970-01-02 00:00:00','1970-01-02 00:00:00',0);
CREATE TABLE admin_trabalho (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 admin_id BIGINT NOT NULL,
 operacao VARCHAR(36) NOT NULL,
 corpo_hash VARCHAR(64) NOT NULL,
 acao VARCHAR(12) NOT NULL,
 estado VARCHAR(24) NOT NULL,
 total INTEGER NOT NULL,
 processados INTEGER NOT NULL DEFAULT 0,
 falhas INTEGER NOT NULL DEFAULT 0,
 criado_em TIMESTAMP(6) NOT NULL,
 atualizado_em TIMESTAMP(6) NOT NULL,
 CONSTRAINT uk_admin_operacao UNIQUE(admin_id,operacao),
 FOREIGN KEY(admin_id) REFERENCES admin_usuario(id),
 CONSTRAINT ck_admin_trabalho_estado CHECK (estado IN ('AGUARDANDO','CONCLUIDO','CONCLUIDO_COM_ERROS','CANCELADO')),
 CONSTRAINT ck_admin_trabalho_progresso CHECK (processados>=0 AND falhas>=0 AND falhas<=processados AND processados<=total)
);
CREATE INDEX idx_admin_trabalho_fila ON admin_trabalho(estado,id);
CREATE INDEX idx_admin_trabalho_ator_data ON admin_trabalho(admin_id,criado_em);
CREATE TABLE admin_trabalho_item (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 trabalho_id BIGINT NOT NULL,
 numero INTEGER NOT NULL,
 codigo VARCHAR(64) NOT NULL,
 conteudo TEXT NOT NULL,
 estado VARCHAR(16) NOT NULL,
 erro VARCHAR(160),
 tentativas INTEGER NOT NULL DEFAULT 0,
 FOREIGN KEY(trabalho_id) REFERENCES admin_trabalho(id) ON DELETE CASCADE,
 CONSTRAINT uk_admin_item_numero UNIQUE(trabalho_id,numero),
 CONSTRAINT ck_admin_item_estado CHECK(estado IN ('AGUARDANDO','OK','ERRO'))
);
CREATE INDEX idx_admin_item_pendente ON admin_trabalho_item(trabalho_id,estado,numero);
CREATE TABLE admin_catalogo_auditoria (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 admin_id BIGINT NOT NULL,
 trabalho_id BIGINT,
 codigo VARCHAR(64),
 acao VARCHAR(24) NOT NULL,
 versao_anterior BIGINT,
 versao_nova BIGINT,
 criado_em TIMESTAMP(6) NOT NULL,
 FOREIGN KEY(admin_id) REFERENCES admin_usuario(id)
);
