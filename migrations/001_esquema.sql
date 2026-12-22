-- Esquema del sistema de finanzas personales.

CREATE TABLE meses (
  id                    uuid PRIMARY KEY,
  slug                  text NOT NULL UNIQUE,
  nombre                text NOT NULL,
  anio                  integer NOT NULL,
  mes                   integer NOT NULL CHECK (mes BETWEEN 1 AND 12),
  inicio_periodo        date NOT NULL,
  fin_periodo           date NOT NULL,
  sueldo                numeric(12,2) NOT NULL DEFAULT 0,
  otros_ingresos        numeric(12,2) NOT NULL DEFAULT 0,
  pasajes_costo_dia     numeric(12,2) NOT NULL DEFAULT 0,
  pasajes_dias          integer NOT NULL DEFAULT 0,
  deuda_anterior        numeric(12,2) NOT NULL DEFAULT 0,
  gasto_estimado        numeric(12,2) NOT NULL DEFAULT 0,
  gastos_extra          numeric(12,2) NOT NULL DEFAULT 0,
  tarjeta_consumido     numeric(12,2) NOT NULL DEFAULT 0,
  tarjeta_gastos_desde  date,
  tarjeta_fecha_corte   date,
  ahorro_real           numeric(12,2),
  notas                 text NOT NULL DEFAULT '',
  creado_en             timestamptz NOT NULL DEFAULT now(),
  actualizado_en        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (anio, mes),
  CHECK (fin_periodo >= inicio_periodo)
);

CREATE TABLE pagos_fijos (
  id              uuid PRIMARY KEY,
  mes_id          uuid NOT NULL REFERENCES meses(id) ON DELETE CASCADE,
  concepto        text NOT NULL,
  monto           numeric(12,2) NOT NULL DEFAULT 0,
  en_tarjeta      boolean NOT NULL DEFAULT false,
  palabras_clave  text[] NOT NULL DEFAULT '{}',
  orden           integer NOT NULL DEFAULT 0
);
CREATE INDEX pagos_fijos_mes_idx ON pagos_fijos (mes_id, orden);

CREATE TABLE movimientos (
  id                  uuid PRIMARY KEY,
  fecha               date NOT NULL,
  hora                text NOT NULL CHECK (hora ~ '^[0-2][0-9]:[0-5][0-9]$'),
  tipo                text NOT NULL CHECK (tipo IN ('Consumo','Plin/Yape','Plin con tarjeta','Devolución','Ajuste','Pago de tarjeta')),
  comercio            text NOT NULL,
  categoria           text NOT NULL,
  monto               numeric(12,2) NOT NULL,
  cuenta_presupuesto  boolean NOT NULL DEFAULT true,
  nota                text NOT NULL DEFAULT '',
  origen              text NOT NULL DEFAULT 'manual' CHECK (origen IN ('manual','interbank','api')),
  creado_en           timestamptz NOT NULL DEFAULT now(),
  actualizado_en      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX movimientos_fecha_idx ON movimientos (fecha DESC, hora DESC);
CREATE INDEX movimientos_duplicado_idx ON movimientos (fecha, hora, monto);
CREATE INDEX movimientos_categoria_idx ON movimientos (categoria);

CREATE TABLE pendientes (
  id           uuid PRIMARY KEY,
  mes_id       uuid NOT NULL REFERENCES meses(id) ON DELETE CASCADE,
  descripcion  text NOT NULL,
  monto        numeric(12,2) NOT NULL DEFAULT 0,
  tipo         text NOT NULL CHECK (tipo IN ('por_pagar','por_cobrar')),
  hecho        boolean NOT NULL DEFAULT false,
  creado_en    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE plan_mudanza (
  id              smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  supuestos       jsonb NOT NULL DEFAULT '{}'::jsonb,
  actualizado_en  timestamptz NOT NULL DEFAULT now()
);
