-- Movimientos importados desde un archivo CSV.
ALTER TABLE movimientos DROP CONSTRAINT IF EXISTS movimientos_origen_check;
ALTER TABLE movimientos ADD CONSTRAINT movimientos_origen_check
  CHECK (origen IN ('manual','interbank','api','csv'));
