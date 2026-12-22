-- Importación automática desde la hoja de Google ("Movimientos").
ALTER TABLE movimientos DROP CONSTRAINT IF EXISTS movimientos_origen_check;
ALTER TABLE movimientos ADD CONSTRAINT movimientos_origen_check
  CHECK (origen IN ('manual','interbank','api','csv','hoja'));

CREATE TABLE sincronizaciones_hoja (
  id         serial PRIMARY KEY,
  inicio     timestamptz NOT NULL,
  fin        timestamptz,
  filas      integer NOT NULL DEFAULT 0,
  agregadas  integer NOT NULL DEFAULT 0,
  repetidas  integer NOT NULL DEFAULT 0,
  -- Filas que no entraron: [{ linea, comercio, motivo }]
  con_error  jsonb NOT NULL DEFAULT '[]',
  -- Movimientos agregados en esta vuelta: [{ fecha, hora, comercio, monto }]
  nuevas     jsonb NOT NULL DEFAULT '[]',
  error      text
);
CREATE INDEX sincronizaciones_hoja_inicio_idx ON sincronizaciones_hoja (inicio DESC);
