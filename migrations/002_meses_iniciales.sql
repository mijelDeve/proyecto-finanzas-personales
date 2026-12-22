-- Meses del plan (noviembre 2026 → febrero 2027) con los pagos fijos de la plantilla.
-- Los montos quedan en 0: son datos tuyos y se llenan desde la app.
DO $$
DECLARE
  meses_iniciales CONSTANT text[][] := ARRAY[
    ['noviembre-2026', 'Noviembre 2026', '2026', '11'],
    ['diciembre-2026', 'Diciembre 2026', '2026', '12'],
    ['enero-2027',     'Enero 2027',     '2027', '1'],
    ['febrero-2027',   'Febrero 2027',   '2027', '2']
  ];
  fila text[];
  nuevo_id uuid;
  inicio date;
BEGIN
  FOREACH fila SLICE 1 IN ARRAY meses_iniciales LOOP
    nuevo_id := gen_random_uuid();
    inicio := make_date(fila[3]::int, fila[4]::int, 1);
    INSERT INTO meses (id, slug, nombre, anio, mes, inicio_periodo, fin_periodo, tarjeta_fecha_corte)
    VALUES (nuevo_id, fila[1], fila[2], fila[3]::int, fila[4]::int, inicio,
            (inicio + interval '1 month' - interval '1 day')::date,
            make_date(fila[3]::int, fila[4]::int, 26));

    INSERT INTO pagos_fijos (id, mes_id, concepto, en_tarjeta, palabras_clave, orden) VALUES
      (gen_random_uuid(), nuevo_id, 'Casa',         false, '{}', 0),
      (gen_random_uuid(), nuevo_id, 'Teléfono',     false, '{claro}', 1),
      (gen_random_uuid(), nuevo_id, 'Apple',        true,  '{}', 2),
      (gen_random_uuid(), nuevo_id, 'Junta',        false, '{}', 3),
      (gen_random_uuid(), nuevo_id, 'Crédito Yape', false, '{yape credito,bcp}', 4),
      (gen_random_uuid(), nuevo_id, 'Gym',          false, '{gym,gimnasio,smart fit,bodytech}', 5),
      (gen_random_uuid(), nuevo_id, 'Gata',         false, '{}', 6);
  END LOOP;
END $$;

INSERT INTO plan_mudanza (id, supuestos) VALUES (1, '{}'::jsonb) ON CONFLICT DO NOTHING;
