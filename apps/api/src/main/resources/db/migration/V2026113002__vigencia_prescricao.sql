ALTER TABLE publicacao_prescricao ADD COLUMN vigencia_inicio DATE;
ALTER TABLE publicacao_prescricao ADD COLUMN vigencia_fim DATE;
ALTER TABLE publicacao_prescricao ADD COLUMN aviso_dias INTEGER;
ALTER TABLE publicacao_prescricao ADD CONSTRAINT ck_publicacao_vigencia CHECK (
    (vigencia_inicio IS NULL AND vigencia_fim IS NULL AND aviso_dias IS NULL)
    OR (vigencia_inicio IS NOT NULL AND vigencia_fim IS NOT NULL AND aviso_dias IS NOT NULL
        AND vigencia_inicio <= vigencia_fim AND aviso_dias BETWEEN 0 AND 30)
);
