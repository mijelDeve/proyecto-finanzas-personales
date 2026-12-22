-- Lectura automática de los avisos del banco desde Gmail.

CREATE TABLE conexion_correo (
  id                     smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  email                  text NOT NULL,
  refresh_token_cifrado  text NOT NULL,
  conectado_en           timestamptz NOT NULL DEFAULT now(),
  ultimo_error           text
);

CREATE TABLE correos_procesados (
  id             text PRIMARY KEY,
  recibido_en    timestamptz NOT NULL,
  asunto         text NOT NULL DEFAULT '',
  resultado      text NOT NULL CHECK (resultado IN ('agregado','duplicado','ignorado','incompleto','rechazado')),
  detalle        text NOT NULL DEFAULT '',
  movimiento_id  uuid REFERENCES movimientos(id) ON DELETE SET NULL,
  procesado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX correos_procesados_recibido_idx ON correos_procesados (recibido_en DESC);

CREATE TABLE sincronizaciones_correo (
  id         serial PRIMARY KEY,
  inicio     timestamptz NOT NULL,
  fin        timestamptz,
  revisados  integer NOT NULL DEFAULT 0,
  agregados  integer NOT NULL DEFAULT 0,
  error      text
);
CREATE INDEX sincronizaciones_correo_inicio_idx ON sincronizaciones_correo (inicio DESC);
