-- =====================================================================
-- 002 Conjuntos de datos de referencia
-- Fuente única: el JSON que consume la interfaz (mismo formato que el prototipo).
-- Las vistas v_* lo exponen como tablas relacionales para reportes y BI.
-- =====================================================================
CREATE TABLE contenido.conjuntos_datos (
  clave         text PRIMARY KEY CHECK (clave IN ('sw','poa','geo')),
  descripcion   text NOT NULL,
  version       int  NOT NULL DEFAULT 1,
  datos         json NOT NULL,               -- json (no jsonb): conserva el orden de claves que la interfaz recorre
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_por text
);

-- Historial: cada publicación guarda la versión anterior
CREATE TABLE contenido.conjuntos_datos_historial (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clave       text NOT NULL REFERENCES contenido.conjuntos_datos(clave),
  version     int NOT NULL,
  datos       json NOT NULL,
  guardado_en timestamptz NOT NULL DEFAULT now(),
  guardado_por text
);

CREATE OR REPLACE FUNCTION contenido.versionar() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.datos::text IS DISTINCT FROM OLD.datos::text THEN
    INSERT INTO contenido.conjuntos_datos_historial(clave, version, datos, guardado_por)
      VALUES (OLD.clave, OLD.version, OLD.datos, OLD.actualizado_por);
    NEW.version := OLD.version + 1;
    NEW.actualizado_en := now();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER conjuntos_versionar BEFORE UPDATE ON contenido.conjuntos_datos
  FOR EACH ROW EXECUTE FUNCTION contenido.versionar();

-- ---------- Vistas relacionales: Southwinds ----------
CREATE VIEW contenido.v_distritos AS
SELECT d->>'id' AS id, d->>'nombre' AS nombre, d->>'corto' AS corto, d->>'entidad' AS entidad,
       (d->>'area_ac')::numeric AS area_ac, d->>'paquetes' AS paquetes, (d->>'etapa')::int AS etapa,
       (d->>'fisico')::numeric AS avance_fisico, (d->>'programado')::numeric AS avance_programado,
       (d->>'financiero')::numeric AS avance_financiero, (d->>'presupuesto_musd')::numeric AS presupuesto_musd,
       (d#>>'{ventas,unidades}')::int AS unidades_venta, (d#>>'{ventas,precio_kusd}')::numeric AS precio_kusd,
       (d#>>'{hotel,llaves}')::int AS llaves_hotel, (d#>>'{hotel,adr_usd}')::numeric AS adr_usd,
       (d->'infra')::jsonb AS avance_infraestructura, (d->'geo')::jsonb AS variables_geohabitat
FROM contenido.conjuntos_datos c, json_array_elements(c.datos->'distritos') d
WHERE c.clave = 'sw';

CREATE VIEW contenido.v_paquetes_financiamiento AS
SELECT p->>'id' AS id, (p->>'monto')::numeric AS monto_musd, p->>'fuente' AS fuente, p->>'estado' AS estado
FROM contenido.conjuntos_datos c, json_array_elements(c.datos#>'{finanzas,paquetes}') p
WHERE c.clave = 'sw';

-- ---------- Vistas relacionales: POA 2027 (línea base) ----------
CREATE VIEW contenido.v_poa_capitulos AS
SELECT x->>'id' AS id, (x->>'n')::int AS numero, x->>'nombre' AS nombre, x->>'parte' AS parte,
       (x->>'presupuesto')::numeric AS presupuesto, (x->>'partidas')::int AS partidas,
       (x->>'mes_ini')::int AS mes_ini, (x->>'mes_fin')::int AS mes_fin
FROM contenido.conjuntos_datos c, json_array_elements(c.datos->'capitulos') x
WHERE c.clave = 'poa';

CREATE VIEW contenido.v_poa_riesgos AS
SELECT x::jsonb AS riesgo FROM contenido.conjuntos_datos c, json_array_elements(c.datos->'riesgos') x WHERE c.clave = 'poa';
