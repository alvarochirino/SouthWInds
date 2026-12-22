-- =====================================================================
-- Atlas Ocoro · Southwinds — 001 Esquemas y seguridad
-- Motor: PostgreSQL 15+   ·   Ejecutar con: npm run db:migrar (backend)
-- =====================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid()

CREATE SCHEMA IF NOT EXISTS seguridad;   -- usuarios, roles, permisos, sesiones, auditoría
CREATE SCHEMA IF NOT EXISTS contenido;   -- conjuntos de datos de referencia (Southwinds, POA, plano)
CREATE SCHEMA IF NOT EXISTS operacion;   -- datos que los usuarios editan (colecciones de la plataforma)
CREATE SCHEMA IF NOT EXISTS comercial;   -- desarrollos comerciales Atlas (lotes, ventas, alquiler, servicios)

-- ---------------------------------------------------------------------
-- Roles del sistema (los cinco perfiles del prototipo)
-- ---------------------------------------------------------------------
CREATE TABLE seguridad.roles (
  codigo        text PRIMARY KEY CHECK (codigo IN ('admin','operativo','tecnico','inversor','prop')),
  nombre        text NOT NULL,
  insignia      text NOT NULL,            -- texto de la insignia en la barra superior
  clase_css     text NOT NULL,            -- rb-admin, rb-op, rb-tec, rb-inv, rb-prop
  descripcion   text NOT NULL,
  elige_proyecto boolean NOT NULL DEFAULT false, -- ROLE_META.proj: puede cambiar de desarrollo comercial
  solo_lectura_total boolean NOT NULL DEFAULT false -- ROLE_META.ro = '*'
);

-- Catálogo de módulos (vistas) de la interfaz
CREATE TABLE seguridad.modulos (
  codigo      text PRIMARY KEY,           -- clave de la vista: portal, resumen, poa, geohabitat…
  nombre      text NOT NULL,
  grupo       text NOT NULL               -- grupo del menú lateral por defecto
);

-- Qué módulos ve cada rol, en qué grupo y orden del menú, y si es solo lectura (NAV + ROLE_META.ro)
CREATE TABLE seguridad.rol_modulos (
  rol         text NOT NULL REFERENCES seguridad.roles(codigo) ON DELETE CASCADE,
  modulo      text NOT NULL REFERENCES seguridad.modulos(codigo) ON DELETE CASCADE,
  grupo_menu  text NOT NULL,
  etiqueta    text NOT NULL,
  orden       int  NOT NULL,
  acceso      char(1) NOT NULL CHECK (acceso IN ('L','E')),   -- L = solo lectura · E = lectura y escritura
  PRIMARY KEY (rol, modulo)
);

-- Usuarios
CREATE TABLE seguridad.usuarios (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email           text NOT NULL UNIQUE CHECK (email = lower(email)),
  hash_contrasena text NOT NULL,                     -- bcrypt (costo 12)
  nombre          text NOT NULL,
  cargo           text NOT NULL,
  rol             text NOT NULL REFERENCES seguridad.roles(codigo),
  iniciales       varchar(3) NOT NULL,
  color           varchar(7) NOT NULL CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  proyecto_id     text,                              -- propietario: desarrollo de su unidad
  unidad_id       text,                              -- propietario: unidad adquirida
  activo          boolean NOT NULL DEFAULT true,
  mostrar_en_acceso boolean NOT NULL DEFAULT true,  -- aparece como tarjeta en la pantalla de acceso
  orden_acceso    int NOT NULL DEFAULT 100,
  intentos_fallidos int NOT NULL DEFAULT 0,
  bloqueado_hasta timestamptz,
  ultimo_ingreso  timestamptz,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now()
);

-- Permisos por colección de datos (equivalen a las reglas de la base compartida del prototipo)
CREATE TABLE seguridad.permisos_coleccion (
  coleccion   text NOT NULL,
  rol         text NOT NULL REFERENCES seguridad.roles(codigo) ON DELETE CASCADE,
  lectura     boolean NOT NULL DEFAULT true,
  escritura   boolean NOT NULL DEFAULT false,
  PRIMARY KEY (coleccion, rol)
);

-- Capacidades globales por rol (subir archivos, administrar usuarios, publicar conjuntos de datos)
CREATE TABLE seguridad.capacidades_rol (
  rol         text NOT NULL REFERENCES seguridad.roles(codigo) ON DELETE CASCADE,
  capacidad   text NOT NULL CHECK (capacidad IN ('archivos','usuarios','conjuntos_datos','auditoria')),
  PRIMARY KEY (rol, capacidad)
);

-- Sesiones emitidas (permite cerrar sesión y revocar tokens)
CREATE TABLE seguridad.sesiones (
  jti         uuid PRIMARY KEY,
  usuario_id  uuid NOT NULL REFERENCES seguridad.usuarios(id) ON DELETE CASCADE,
  emitida_en  timestamptz NOT NULL DEFAULT now(),
  expira_en   timestamptz NOT NULL,
  revocada_en timestamptz,
  ip          inet,
  agente      text
);
CREATE INDEX ON seguridad.sesiones (usuario_id);

-- Auditoría de cambios (toda escritura de la API deja rastro)
CREATE TABLE seguridad.auditoria (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ocurrido_en timestamptz NOT NULL DEFAULT now(),
  usuario_email text,
  accion      text NOT NULL,          -- ingresar, salir, crear, actualizar, reemplazar, eliminar, subir_archivo…
  entidad     text NOT NULL,          -- colección o tabla
  entidad_id  text,
  antes       jsonb,
  despues     jsonb,
  ip          inet
);
CREATE INDEX ON seguridad.auditoria (entidad, entidad_id);
CREATE INDEX ON seguridad.auditoria (ocurrido_en DESC);

-- Mantener actualizado_en
CREATE OR REPLACE FUNCTION seguridad.tocar_actualizado() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.actualizado_en := now(); RETURN NEW; END $$;
CREATE TRIGGER usuarios_actualizado BEFORE UPDATE ON seguridad.usuarios
  FOR EACH ROW EXECUTE FUNCTION seguridad.tocar_actualizado();
