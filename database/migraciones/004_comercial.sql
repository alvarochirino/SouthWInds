-- =====================================================================
-- 004 Desarrollos comerciales Atlas (Paraíso Escondido, Punta Rucia)
-- Modelo relacional de lo que la interfaz genera con seed(p) en
-- js/app/data/05-datos-demo-comercial.js. La semilla carga exactamente esos datos ficticios.
-- =====================================================================
CREATE TABLE comercial.proyectos (
  id            text PRIMARY KEY,                -- sart, prucia
  nombre        text NOT NULL,
  lugar         text NOT NULL,
  precio_m2     numeric NOT NULL,                -- US$ por m² de lote
  semilla       int NOT NULL,                    -- semilla del generador de demostración
  fv_mwp        numeric NOT NULL,                -- potencia fotovoltaica instalada
  bess_mwh      numeric NOT NULL,                -- baterías
  habitaciones_hotel int NOT NULL,
  cuotas_min    int NOT NULL,
  cuotas_max    int NOT NULL,
  dias_mes      int NOT NULL DEFAULT 31
);

CREATE TABLE comercial.canales_venta (
  codigo     text PRIMARY KEY,                   -- booking, airbnb, expedia, directo, trivago, google
  nombre     text NOT NULL,
  tipo       text NOT NULL,
  comision   numeric NOT NULL CHECK (comision BETWEEN 0 AND 1)
);

CREATE TABLE comercial.unidades (
  proyecto_id   text NOT NULL REFERENCES comercial.proyectos(id) ON DELETE CASCADE,
  id            text NOT NULL,                   -- M1-01 (manzano-número)
  manzano       int NOT NULL,
  numero        int NOT NULL,
  tipo          text NOT NULL CHECK (tipo IN ('lote','casa','depto')),
  modelo        text,                            -- villa, pilotes, criolla, deptos…
  superficie_m2 numeric NOT NULL,
  precio        numeric NOT NULL,
  esquina       boolean NOT NULL DEFAULT false,
  estado        text NOT NULL CHECK (estado IN ('disponible','reservado','vendido','mora')),
  propietario   text,
  modo_pago     text CHECK (modo_pago IN ('credito','contado')),
  cuotas_pagadas int NOT NULL DEFAULT 0,
  en_pool_alquiler boolean NOT NULL DEFAULT false,
  tarifa_noche  numeric,                         -- ADR de la unidad en el pool
  vendedor      text,
  kwh_mes       numeric NOT NULL DEFAULT 0,
  m3_mes        numeric NOT NULL DEFAULT 0,
  PRIMARY KEY (proyecto_id, id)
);
CREATE INDEX ON comercial.unidades (proyecto_id, estado);

CREATE TABLE comercial.reservas_alquiler (
  proyecto_id text NOT NULL REFERENCES comercial.proyectos(id) ON DELETE CASCADE,
  id          text NOT NULL,
  unidad_id   text NOT NULL,
  dia_inicio  int NOT NULL,
  dia_fin     int NOT NULL CHECK (dia_fin > dia_inicio),
  canal       text NOT NULL REFERENCES comercial.canales_venta(codigo),
  noches      int NOT NULL,
  tarifa      numeric NOT NULL,
  huesped     text,
  PRIMARY KEY (proyecto_id, id),
  FOREIGN KEY (proyecto_id, unidad_id) REFERENCES comercial.unidades(proyecto_id, id)
);

CREATE TABLE comercial.cargos (
  proyecto_id text NOT NULL REFERENCES comercial.proyectos(id) ON DELETE CASCADE,
  id          text NOT NULL,
  unidad_id   text NOT NULL,
  propietario text,
  concepto    text NOT NULL,
  monto       numeric NOT NULL,
  estado      text NOT NULL CHECK (estado IN ('Pagado','Pendiente','Vencido')),
  medio_pago  text,
  PRIMARY KEY (proyecto_id, id),
  FOREIGN KEY (proyecto_id, unidad_id) REFERENCES comercial.unidades(proyecto_id, id)
);

CREATE TABLE comercial.visitas (
  proyecto_id text NOT NULL REFERENCES comercial.proyectos(id) ON DELETE CASCADE,
  id          text NOT NULL,
  nombre      text NOT NULL,
  correo      text,
  fecha       date NOT NULL,
  hora        text NOT NULL,
  unidad_id   text,
  vendedor    text,
  canal       text,
  estado      text NOT NULL CHECK (estado IN ('Agendada','Realizada','No asistió','Reservó')),
  PRIMARY KEY (proyecto_id, id)
);

CREATE TABLE comercial.obras (
  proyecto_id   text NOT NULL REFERENCES comercial.proyectos(id) ON DELETE CASCADE,
  id            text NOT NULL,                  -- O1…O8
  nombre        text NOT NULL,
  monto         numeric NOT NULL,
  contratista   text,
  avance_fisico numeric NOT NULL CHECK (avance_fisico BETWEEN 0 AND 1),
  avance_financiero numeric NOT NULL CHECK (avance_financiero BETWEEN 0 AND 1),
  etapa         int NOT NULL,                   -- índice de ETAPAS (0 Preinversión … 6 Cierre)
  ultimo_informe date,
  vence_garantia date,
  unidad_operativa text,
  documentos    jsonb NOT NULL DEFAULT '{}',    -- {"etapa|documento": true/false}
  coordinacion  jsonb NOT NULL DEFAULT '{}',    -- {"Comercial":"Conforme"|"Observado"…}
  PRIMARY KEY (proyecto_id, id)
);

CREATE TABLE comercial.plantas_agua (
  proyecto_id text NOT NULL REFERENCES comercial.proyectos(id) ON DELETE CASCADE,
  nombre      text NOT NULL,
  capacidad_m3d numeric NOT NULL,
  consumo_kwh_m3 numeric NOT NULL,
  recuperacion numeric NOT NULL,
  produccion_14d jsonb NOT NULL,                 -- m³ por día, últimos 14 días
  conductividad_14d jsonb NOT NULL,              -- µS/cm
  PRIMARY KEY (proyecto_id, nombre)
);

CREATE TABLE comercial.zonas_presion (
  proyecto_id text NOT NULL REFERENCES comercial.proyectos(id) ON DELETE CASCADE,
  zona text NOT NULL, presion_bar numeric NOT NULL, minimo_bar numeric NOT NULL, maximo_bar numeric NOT NULL,
  PRIMARY KEY (proyecto_id, zona));

CREATE TABLE comercial.tanques (
  proyecto_id text NOT NULL REFERENCES comercial.proyectos(id) ON DELETE CASCADE,
  nombre text NOT NULL, nivel numeric NOT NULL CHECK (nivel BETWEEN 0 AND 1), capacidad_m3 numeric NOT NULL,
  PRIMARY KEY (proyecto_id, nombre));

CREATE TABLE comercial.demanda_agua (
  proyecto_id text NOT NULL REFERENCES comercial.proyectos(id) ON DELETE CASCADE,
  dia int NOT NULL, m3 numeric NOT NULL, PRIMARY KEY (proyecto_id, dia));

CREATE TABLE comercial.energia_horaria (
  proyecto_id text NOT NULL REFERENCES comercial.proyectos(id) ON DELETE CASCADE,
  hora        int NOT NULL CHECK (hora BETWEEN 0 AND 23),
  generacion_kw numeric NOT NULL, carga_kw numeric NOT NULL, soc numeric NOT NULL,
  importacion_kw numeric NOT NULL, exportacion_kw numeric NOT NULL,
  PRIMARY KEY (proyecto_id, hora));

CREATE TABLE comercial.mrv_fuentes (
  proyecto_id text NOT NULL REFERENCES comercial.proyectos(id) ON DELETE CASCADE,
  id text NOT NULL, etiqueta text NOT NULL, fuente text NOT NULL,
  dato numeric NOT NULL, unidad text NOT NULL, factor_emision numeric NOT NULL, unidad_factor text NOT NULL,
  emisiones_proyecto numeric NOT NULL DEFAULT 0, metodologia text, etapa int,
  PRIMARY KEY (proyecto_id, id));

CREATE TABLE comercial.mrv_bitacora (
  proyecto_id text NOT NULL REFERENCES comercial.proyectos(id) ON DELETE CASCADE,
  id bigint GENERATED ALWAYS AS IDENTITY, fecha date NOT NULL, fuente text NOT NULL, detalle text NOT NULL, responsable text,
  PRIMARY KEY (proyecto_id, id));

CREATE TABLE comercial.servicios_condominio (
  nombre text PRIMARY KEY, precio_usd numeric NOT NULL);

CREATE TABLE comercial.parametros (
  clave text PRIMARY KEY, valor numeric NOT NULL, descripcion text NOT NULL);

-- Vistas de negocio
CREATE VIEW comercial.v_ventas_por_proyecto AS
SELECT proyecto_id,
       count(*) AS unidades,
       count(*) FILTER (WHERE estado IN ('vendido','mora')) AS vendidas,
       count(*) FILTER (WHERE estado = 'reservado') AS reservadas,
       count(*) FILTER (WHERE estado = 'mora') AS en_mora,
       sum(precio) FILTER (WHERE estado IN ('vendido','mora')) AS monto_comprometido
FROM comercial.unidades GROUP BY proyecto_id;

CREATE VIEW comercial.v_alquiler_por_canal AS
SELECT r.proyecto_id, r.canal, c.nombre, count(*) AS reservas, sum(r.noches) AS noches,
       sum(r.noches * r.tarifa) AS bruto, sum(r.noches * r.tarifa * c.comision) AS comision
FROM comercial.reservas_alquiler r JOIN comercial.canales_venta c ON c.codigo = r.canal
GROUP BY r.proyecto_id, r.canal, c.nombre;

-- Vínculo del usuario propietario con su unidad
ALTER TABLE seguridad.usuarios
  ADD CONSTRAINT usuarios_unidad_fk FOREIGN KEY (proyecto_id, unidad_id)
  REFERENCES comercial.unidades(proyecto_id, id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE seguridad.usuarios
  ADD CONSTRAINT usuarios_prop_unidad CHECK (rol <> 'prop' OR (proyecto_id IS NOT NULL AND unidad_id IS NOT NULL));
