-- Día de corte de la tarjeta configurable (antes fijo en 26).
CREATE TABLE configuracion (
  id              smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  dia_corte       smallint NOT NULL DEFAULT 26 CHECK (dia_corte BETWEEN 1 AND 31),
  actualizado_en  timestamptz NOT NULL DEFAULT now()
);
INSERT INTO configuracion (id) VALUES (1);

-- Deuda del mes anterior: NULL = se calcula sola; un número = la escribiste tú.
-- Las que ya tenían monto se respetan.
ALTER TABLE meses ALTER COLUMN deuda_anterior DROP NOT NULL;
ALTER TABLE meses ALTER COLUMN deuda_anterior DROP DEFAULT;
UPDATE meses SET deuda_anterior = NULL WHERE deuda_anterior = 0;
