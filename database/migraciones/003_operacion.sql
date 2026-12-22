-- =====================================================================
-- 003 Datos operativos que editan los usuarios
-- Cada colección de la plataforma es una tabla. El documento completo vive en «datos» (jsonb)
-- para que la interfaz reciba exactamente lo que envía; las columnas generadas exponen los
-- campos de negocio para consultas, índices y restricciones.
-- =====================================================================

-- Plantilla común: id, datos, version (control de concurrencia), auditoría
-- ---------- Imágenes del sistema (fichas por desarrollo y espacio) ----------
CREATE TABLE operacion.imagenes (
  id         text PRIMARY KEY,                                   -- «<proyecto>__<espacio>», p. ej. sart__portada
  datos      jsonb NOT NULL,
  proyecto   text GENERATED ALWAYS AS (datos->>'proj') STORED,
  espacio    text GENERATED ALWAYS AS (datos->>'slot') STORED,
  version    int NOT NULL DEFAULT 1,
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_por text,
  CONSTRAINT imagenes_max_8 CHECK (jsonb_array_length(COALESCE(datos->'items','[]'::jsonb)) <= 8)
);

-- ---------- Módulos (paquete del Data Room aplicado, configuraciones) ----------
CREATE TABLE operacion.modulos (
  id         text PRIMARY KEY,                                   -- p. ej. «dataroom»
  datos      jsonb NOT NULL,
  version    int NOT NULL DEFAULT 1,
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_por text
);

-- ---------- Evidencias MRV / finanzas climáticas ----------
CREATE TABLE operacion.evidencias (
  id         text PRIMARY KEY,
  datos      jsonb NOT NULL,
  indicador  text GENERATED ALWAYS AS (datos->>'ind') STORED,
  estado     text GENERATED ALWAYS AS (datos->>'estado') STORED,
  sha256     text GENERATED ALWAYS AS (datos->>'sha') STORED,
  version    int NOT NULL DEFAULT 1,
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_por text,
  CONSTRAINT evidencias_estado CHECK (datos->>'estado' IS NULL OR datos->>'estado' IN ('Cargada','Verificada','Observada'))
);

-- ---------- POA 2027: partidas presupuestarias ----------
CREATE TABLE operacion.poa_partidas (
  id         text PRIMARY KEY,                                   -- código de partida, p. ej. SW-01-001
  datos      jsonb NOT NULL,
  codigo     text GENERATED ALWAYS AS (datos->>'codigo') STORED,
  capitulo   int  GENERATED ALWAYS AS ((datos->>'cap')::int) STORED,
  categoria  text GENERATED ALWAYS AS (datos->>'categoria') STORED,
  tipo       text GENERATED ALWAYS AS (datos->>'tipo') STORED,  -- CAPEX / OPEX
  tramo      text GENERATED ALWAYS AS (datos->>'tramo') STORED,
  total      numeric GENERATED ALWAYS AS ((datos->>'total')::numeric) STORED,
  avance     numeric GENERATED ALWAYS AS ((datos->>'avance')::numeric) STORED,
  estado     text GENERATED ALWAYS AS (datos->>'estado') STORED,
  responsable text GENERATED ALWAYS AS (datos->>'responsable') STORED,
  version    int NOT NULL DEFAULT 1,
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_por text,
  CONSTRAINT poa_partidas_avance CHECK ((datos->>'avance') IS NULL OR (datos->>'avance')::numeric BETWEEN 0 AND 100),
  CONSTRAINT poa_partidas_total  CHECK ((datos->>'total') IS NULL OR (datos->>'total')::numeric >= 0)
);
CREATE INDEX ON operacion.poa_partidas (capitulo);
CREATE INDEX ON operacion.poa_partidas (estado);

-- ---------- POA 2027: movimientos (compromiso, gasto, pago) ----------
CREATE TABLE operacion.poa_mov (
  id         text PRIMARY KEY,                                   -- MV-xxxx
  datos      jsonb NOT NULL,
  partida    text GENERATED ALWAYS AS (datos->>'partida') STORED,
  tipo       text GENERATED ALWAYS AS (datos->>'tipo') STORED,
  monto      numeric GENERATED ALWAYS AS ((datos->>'monto')::numeric) STORED,
  fecha      text GENERATED ALWAYS AS (datos->>'fecha') STORED,
  version    int NOT NULL DEFAULT 1,
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_por text,
  CONSTRAINT poa_mov_tipo  CHECK (datos->>'tipo' IN ('comp','gasto','pago')),
  CONSTRAINT poa_mov_monto CHECK ((datos->>'monto')::numeric > 0)
);
CREATE INDEX ON operacion.poa_mov (partida);

-- ---------- POA 2027: indicadores, hitos y permisos ----------
CREATE TABLE operacion.poa_indicadores (
  id text PRIMARY KEY, datos jsonb NOT NULL,
  grupo text GENERATED ALWAYS AS (datos->>'grupo') STORED,
  semaforo text GENERATED ALWAYS AS (datos->>'semaforo') STORED,
  version int NOT NULL DEFAULT 1, actualizado_en timestamptz NOT NULL DEFAULT now(), actualizado_por text);

CREATE TABLE operacion.poa_hitos (
  id text PRIMARY KEY, datos jsonb NOT NULL,
  mes int GENERATED ALWAYS AS ((datos->>'mes')::int) STORED,
  estado text GENERATED ALWAYS AS (datos->>'estado') STORED,
  version int NOT NULL DEFAULT 1, actualizado_en timestamptz NOT NULL DEFAULT now(), actualizado_por text);

CREATE TABLE operacion.poa_permisos (
  id text PRIMARY KEY, datos jsonb NOT NULL,
  area text GENERATED ALWAYS AS (datos->>'area') STORED,
  estado text GENERATED ALWAYS AS (datos->>'estado') STORED,
  version int NOT NULL DEFAULT 1, actualizado_en timestamptz NOT NULL DEFAULT now(), actualizado_por text);

CREATE TABLE operacion.poa_riesgos (
  id text PRIMARY KEY, datos jsonb NOT NULL,
  estado text GENERATED ALWAYS AS (datos->>'estado') STORED,
  version int NOT NULL DEFAULT 1, actualizado_en timestamptz NOT NULL DEFAULT now(), actualizado_por text);

-- ---------- Archivos (fotos, documentos de obra, evidencias) ----------
CREATE TABLE operacion.archivos (
  id            char(32) PRIMARY KEY,                -- identificador opaco (igual formato que el prototipo)
  nombre        text NOT NULL,
  tipo_contenido text NOT NULL,
  bytes         bigint NOT NULL CHECK (bytes > 0 AND bytes <= 20971520),
  sha256        char(64) NOT NULL,
  ruta          text NOT NULL,                       -- ubicación en el almacenamiento (disco o S3)
  subido_por    text NOT NULL,
  subido_en     timestamptz NOT NULL DEFAULT now()
);

-- Vista de ejecución del POA por partida (misma regla que poaExec() en la interfaz)
CREATE VIEW operacion.v_poa_ejecucion AS
SELECT p.id AS partida, p.total,
       COALESCE(sum(m.monto) FILTER (WHERE m.tipo='comp'),0)  AS comprometido,
       COALESCE(sum(m.monto) FILTER (WHERE m.tipo='gasto'),0) AS gastado,
       COALESCE(sum(m.monto) FILTER (WHERE m.tipo='pago'),0)  AS pagado,
       p.total - COALESCE(sum(m.monto) FILTER (WHERE m.tipo='comp'),0) AS saldo
FROM operacion.poa_partidas p LEFT JOIN operacion.poa_mov m ON m.partida = p.id
GROUP BY p.id, p.total;

-- Regla de negocio en la base (respaldo de la validación del backend):
-- el compromiso acumulado no supera el presupuesto y el pago no supera el gasto.
CREATE OR REPLACE FUNCTION operacion.validar_movimiento() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE tot numeric; comp numeric; gas numeric; pag numeric;
BEGIN
  SELECT total INTO tot FROM operacion.poa_partidas WHERE id = NEW.datos->>'partida';
  IF tot IS NULL THEN RAISE EXCEPTION 'La partida % no existe', NEW.datos->>'partida' USING ERRCODE = 'P0001'; END IF;
  SELECT COALESCE(sum(monto) FILTER (WHERE tipo='comp'),0), COALESCE(sum(monto) FILTER (WHERE tipo='gasto'),0), COALESCE(sum(monto) FILTER (WHERE tipo='pago'),0)
    INTO comp, gas, pag FROM operacion.poa_mov WHERE partida = NEW.datos->>'partida' AND id <> NEW.id;
  IF NEW.datos->>'tipo' = 'comp' AND comp + (NEW.datos->>'monto')::numeric > tot * 1.0001 THEN
    RAISE EXCEPTION 'El compromiso supera el presupuesto de la partida' USING ERRCODE = 'P0001'; END IF;
  IF NEW.datos->>'tipo' = 'pago' AND pag + (NEW.datos->>'monto')::numeric > gas + 0.01 THEN
    RAISE EXCEPTION 'El pago supera el gasto ejecutado registrado' USING ERRCODE = 'P0001'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER poa_mov_validar BEFORE INSERT OR UPDATE ON operacion.poa_mov
  FOR EACH ROW EXECUTE FUNCTION operacion.validar_movimiento();
