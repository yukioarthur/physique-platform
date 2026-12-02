-- Instante/fuso opcionais. Legado permanece desconhecido (NULL).
ALTER TABLE resultado_treino
    ADD COLUMN realizado_em datetime(6) NULL,
    ADD COLUMN fuso_horario varchar(64) NULL;
