ALTER TABLE serie_executada ADD COLUMN rir_executado INTEGER NULL;
ALTER TABLE serie_executada ADD COLUMN rpe_executado DECIMAL(3,1) NULL;
ALTER TABLE serie_executada ADD CONSTRAINT ck_serie_rir_executado
    CHECK (rir_executado IS NULL OR rir_executado BETWEEN 0 AND 10);
ALTER TABLE serie_executada ADD CONSTRAINT ck_serie_rpe_executado
    CHECK (rpe_executado IS NULL OR (rpe_executado BETWEEN 1 AND 10 AND MOD(rpe_executado * 10, 5) = 0));
