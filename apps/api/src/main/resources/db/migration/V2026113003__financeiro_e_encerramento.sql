ALTER TABLE profissional_aluno ADD COLUMN encerrado_em TIMESTAMP(6);
ALTER TABLE profissional_aluno ADD COLUMN encerramento_operacao VARCHAR(36);
ALTER TABLE profissional_aluno ADD CONSTRAINT ck_vinculo_encerramento CHECK (
    (encerrado_em IS NULL AND encerramento_operacao IS NULL)
    OR (encerrado_em IS NOT NULL AND encerramento_operacao IS NOT NULL AND ativo=FALSE)
);
CREATE INDEX idx_vinculo_fluxo ON profissional_aluno(profissional_id,criado_em,encerrado_em);
ALTER TABLE profissional_aluno ADD CONSTRAINT uk_vinculo_dono UNIQUE(id,profissional_id);
CREATE TABLE financeiro_lancamento (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    versao BIGINT,
    profissional_id BIGINT NOT NULL,
    vinculo_id BIGINT NOT NULL,
    operacao VARCHAR(36) NOT NULL,
    nome VARCHAR(120) NOT NULL,
    descricao VARCHAR(120) NOT NULL,
    emissao DATE NOT NULL,
    vencimento DATE NOT NULL,
    valor DECIMAL(12,2) NOT NULL,
    recebido DECIMAL(12,2) NOT NULL DEFAULT 0,
    cancelado DECIMAL(12,2) NOT NULL DEFAULT 0,
    registrado_em TIMESTAMP(6) NOT NULL,
    CONSTRAINT uk_financeiro_operacao UNIQUE(profissional_id,operacao),
    CONSTRAINT fk_financeiro_dono FOREIGN KEY(vinculo_id,profissional_id) REFERENCES profissional_aluno(id,profissional_id),
    CONSTRAINT ck_financeiro_saldo CHECK(valor>0 AND recebido>=0 AND cancelado>=0 AND recebido+cancelado<=valor),
    CONSTRAINT ck_financeiro_datas CHECK(emissao<=vencimento)
);
CREATE INDEX idx_financeiro_carteira ON financeiro_lancamento(profissional_id,vencimento,id);
CREATE TABLE financeiro_movimento (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    lancamento_id BIGINT NOT NULL,
    operacao VARCHAR(36) NOT NULL,
    versao_base BIGINT NOT NULL,
    tipo VARCHAR(15) NOT NULL,
    valor DECIMAL(12,2) NOT NULL,
    data DATE NOT NULL,
    registrado_em TIMESTAMP(6) NOT NULL,
    saldo_apos DECIMAL(12,2) NOT NULL,
    CONSTRAINT fk_movimento_lancamento FOREIGN KEY(lancamento_id) REFERENCES financeiro_lancamento(id),
    CONSTRAINT uk_movimento_operacao UNIQUE(lancamento_id,operacao),
    CONSTRAINT ck_movimento_valor CHECK(valor>0 AND saldo_apos>=0 AND versao_base>=0),
    CONSTRAINT ck_movimento_tipo CHECK(tipo IN('RECEBIMENTO','CANCELAMENTO'))
);
CREATE INDEX idx_movimento_data ON financeiro_movimento(lancamento_id,data,id);
