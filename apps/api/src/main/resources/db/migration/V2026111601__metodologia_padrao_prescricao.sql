-- Upgrade de uma base V1 que já possui metodologia_profissional.
ALTER TABLE metodologia_profissional ADD COLUMN padrao_prescricao JSON NULL;
