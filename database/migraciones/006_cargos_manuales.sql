-- =====================================================================
-- 006 Cargos creados desde Contabilidad
-- Numeración propia (C1, C2…) para que no choque con los cargos del período (F…) ni con los de
-- servicios pedidos desde la app (SV…). No cambia ninguna tabla.
-- =====================================================================
CREATE SEQUENCE IF NOT EXISTS comercial.cargos_manual_seq START 1;
