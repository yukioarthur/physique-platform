CREATE TABLE proposta_aluno (
    id BIGINT NOT NULL AUTO_INCREMENT,
    versao BIGINT,
    profissional_id BIGINT NOT NULL,
    aluno_id BIGINT,
    operacao VARCHAR(36) NOT NULL,
    nome VARCHAR(120) NOT NULL,
    servico VARCHAR(120) NOT NULL,
    whatsapp VARCHAR(15),
    origem VARCHAR(12) NOT NULL,
    estado VARCHAR(12) NOT NULL,
    criado_em TIMESTAMP(6) NOT NULL,
    decidido_em TIMESTAMP(6),
    versao_decidida BIGINT,
    PRIMARY KEY (id),
    CONSTRAINT uk_proposta_operacao UNIQUE (profissional_id, operacao),
    CONSTRAINT uk_proposta_aluno UNIQUE (profissional_id, aluno_id),
    CONSTRAINT fk_proposta_profissional FOREIGN KEY (profissional_id) REFERENCES profissional(id),
    CONSTRAINT fk_proposta_aluno FOREIGN KEY (aluno_id) REFERENCES usuario(id),
    CONSTRAINT ck_proposta_origem CHECK ((origem='LEAD' AND aluno_id IS NULL) OR (origem='ALUNO' AND aluno_id IS NOT NULL)),
    CONSTRAINT ck_proposta_estado CHECK (estado IN ('PENDENTE','APROVADA','RECUSADA','CANCELADA')),
    CONSTRAINT ck_proposta_decisao CHECK ((estado='PENDENTE' AND decidido_em IS NULL AND versao_decidida IS NULL) OR (estado<>'PENDENTE' AND decidido_em IS NOT NULL AND versao_decidida IS NOT NULL))
);
CREATE INDEX idx_proposta_carteira ON proposta_aluno (profissional_id, estado, criado_em, id);
CREATE INDEX idx_proposta_aluno ON proposta_aluno (aluno_id, criado_em, id);
