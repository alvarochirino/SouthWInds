-- =====================================================================
-- 005 App móvil de residentes (propietarios)
-- Lo que el propietario envía desde la app y la administración atiende desde la web:
--   · pagos declarados (con comprobante) que la administración valida o rechaza
--   · solicitudes de servicios para su casa (generan un cargo pendiente, igual que en la web)
--   · avisos de la administración y su lectura
--   · teléfonos registrados para notificaciones push (Expo)
-- Ninguna tabla cambia las existentes: las reglas de cuotas, cargos y permisos siguen iguales.
-- =====================================================================
CREATE SCHEMA IF NOT EXISTS residente;

-- Archivos privados (comprobantes de pago): /_blob/:id no los entrega; solo la API con sesión,
-- al dueño del pago o a la administración.
ALTER TABLE operacion.archivos ADD COLUMN privado boolean NOT NULL DEFAULT false;

-- Teléfonos que reciben notificaciones push de una cuenta
CREATE TABLE residente.dispositivos (
  token          text PRIMARY KEY CHECK (token ~ '^Expo(nent)?PushToken\[.+\]$'),
  usuario_id     uuid NOT NULL REFERENCES seguridad.usuarios(id) ON DELETE CASCADE,
  plataforma     text NOT NULL CHECK (plataforma IN ('ios', 'android')),
  registrado_en  timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON residente.dispositivos (usuario_id);

-- Avisos de la administración a los propietarios de un desarrollo
CREATE TABLE residente.avisos (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  proyecto_id   text NOT NULL REFERENCES comercial.proyectos(id) ON DELETE CASCADE,
  tipo          text NOT NULL CHECK (tipo IN ('general', 'servicio', 'clima', 'pagos')),
  titulo        text NOT NULL CHECK (char_length(titulo) BETWEEN 3 AND 120),
  cuerpo        text NOT NULL CHECK (char_length(cuerpo) BETWEEN 3 AND 2000),
  publicado_por text NOT NULL,
  publicado_en  timestamptz NOT NULL DEFAULT now(),
  retirado_en   timestamptz
);
CREATE INDEX ON residente.avisos (proyecto_id, publicado_en DESC);

CREATE TABLE residente.avisos_leidos (
  aviso_id   bigint NOT NULL REFERENCES residente.avisos(id) ON DELETE CASCADE,
  usuario_id uuid NOT NULL REFERENCES seguridad.usuarios(id) ON DELETE CASCADE,
  leido_en   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (aviso_id, usuario_id)
);

-- Pagos declarados por el propietario. No cambian el estado de cuenta hasta que la administración
-- (módulo Contabilidad) los valida: entonces avanzan las cuotas pagadas o se marcan los cargos como pagados.
CREATE TABLE residente.pagos (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  proyecto_id    text NOT NULL,
  unidad_id      text NOT NULL,
  usuario_id     uuid NOT NULL REFERENCES seguridad.usuarios(id) ON DELETE CASCADE,
  tipo           text NOT NULL CHECK (tipo IN ('cuotas', 'cargos')),
  cuota_desde    int,
  cuota_hasta    int,
  cargos         text[] NOT NULL DEFAULT '{}',
  monto          numeric(12,2) NOT NULL CHECK (monto > 0),
  medio          text NOT NULL CHECK (medio IN ('Wire', 'Zelle', 'Transferencia', 'PayPal')),
  referencia     text NOT NULL CHECK (char_length(referencia) BETWEEN 3 AND 80),
  fecha_pago     date NOT NULL,
  comprobante_id char(32) REFERENCES operacion.archivos(id) ON DELETE SET NULL,
  estado         text NOT NULL DEFAULT 'En revisión' CHECK (estado IN ('En revisión', 'Validado', 'Rechazado')),
  motivo_rechazo text,
  revisado_por   text,
  revisado_en    timestamptz,
  recibo         text UNIQUE,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (proyecto_id, unidad_id) REFERENCES comercial.unidades(proyecto_id, id) ON DELETE CASCADE,
  CHECK ((tipo = 'cuotas' AND cuota_desde >= 1 AND cuota_hasta >= cuota_desde AND cardinality(cargos) = 0)
      OR (tipo = 'cargos' AND cuota_desde IS NULL AND cuota_hasta IS NULL AND cardinality(cargos) > 0)),
  CHECK (estado <> 'Rechazado' OR motivo_rechazo IS NOT NULL)
);
CREATE INDEX ON residente.pagos (proyecto_id, unidad_id, creado_en DESC);
CREATE INDEX ON residente.pagos (estado, creado_en);
-- Las cuotas se pagan en orden: una sola declaración de cuotas en revisión por unidad.
CREATE UNIQUE INDEX pagos_cuotas_en_revision ON residente.pagos (proyecto_id, unidad_id) WHERE tipo = 'cuotas' AND estado = 'En revisión';

-- Solicitudes de servicios del catálogo comercial.servicios_condominio
-- (se guarda el nombre y el precio del momento: el catálogo puede cambiar después).
CREATE TABLE residente.solicitudes (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  proyecto_id     text NOT NULL,
  unidad_id       text NOT NULL,
  usuario_id      uuid NOT NULL REFERENCES seguridad.usuarios(id) ON DELETE CASCADE,
  servicio        text NOT NULL,
  periodo         text NOT NULL CHECK (periodo IN ('día', 'mes')),
  cantidad        int NOT NULL CHECK (cantidad BETWEEN 1 AND 365),
  precio_unitario numeric(12,2) NOT NULL CHECK (precio_unitario >= 0),
  total           numeric(12,2) NOT NULL CHECK (total >= 0),
  fecha_inicio    date NOT NULL,
  nota            text CHECK (nota IS NULL OR char_length(nota) <= 500),
  estado          text NOT NULL DEFAULT 'Solicitada' CHECK (estado IN ('Solicitada', 'Programada', 'Completada', 'Cancelada')),
  cargo_id        text,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (proyecto_id, unidad_id) REFERENCES comercial.unidades(proyecto_id, id) ON DELETE CASCADE
);
CREATE INDEX ON residente.solicitudes (proyecto_id, unidad_id, creado_en DESC);
CREATE INDEX ON residente.solicitudes (estado, creado_en);
CREATE TRIGGER solicitudes_tocar BEFORE UPDATE ON residente.solicitudes FOR EACH ROW EXECUTE FUNCTION seguridad.tocar_actualizado();
