import { redondear } from "@/shared/domain/dinero";
import type { TipoMovimiento } from "./movimiento";

/** Lo que el clasificador necesita saber del mes en curso. */
export interface ContextoPresupuesto {
  pagosFijos: ReadonlyArray<{ concepto: string; monto: number; palabrasClave: readonly string[] }>;
  /** Si los pasajes ya están estimados en el mes (costo por día × días > 0). */
  pasajesEstimados: boolean;
}

export interface DecisionPresupuesto {
  cuentaParaPresupuesto: boolean;
  nota: string;
  esPagoFijo: boolean;
  /** Mensaje para avisar a Miguel (p. ej. monto que coincide con un pago fijo sin confirmar). */
  alerta: string | null;
}

const TRANSPORTE_PUBLICO = /\b(metropolitano|corredor|bus|buses|combi|tren|l[ií]nea\s*[12]|atu|expreso|cruz\s+del\s+sur|oltursa|movil\s+bus|flores)\b/i;

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Columna G (sección 4, paso 4):
 * - Pago fijo → "No" solo si el comercio lo confirma. Si solo coincide el monto → "Sí" + alerta.
 * - Bus o transporte público con pasajes estimados → "No".
 * - Pago de tarjeta → "No" (no es gasto).
 * - Todo lo demás → "Sí".
 */
export function decidirPresupuesto(
  comercio: string,
  monto: number,
  tipo: TipoMovimiento,
  contexto: ContextoPresupuesto,
): DecisionPresupuesto {
  if (tipo === "Pago de tarjeta") {
    return { cuentaParaPresupuesto: false, nota: "Pago de la tarjeta", esPagoFijo: false, alerta: null };
  }

  const comercioNormal = normalizar(comercio);
  const confirmado = contexto.pagosFijos.find((p) =>
    p.palabrasClave.some((clave) => clave.trim() && comercioNormal.includes(normalizar(clave.trim()))),
  );
  if (confirmado) {
    return {
      cuentaParaPresupuesto: false,
      nota: `Pago fijo: ${confirmado.concepto.toLowerCase()}`,
      esPagoFijo: true,
      alerta: null,
    };
  }

  if (contexto.pasajesEstimados && TRANSPORTE_PUBLICO.test(comercio)) {
    return { cuentaParaPresupuesto: false, nota: "Pasajes (ya está en el estimado)", esPagoFijo: false, alerta: null };
  }

  const montoAbs = redondear(Math.abs(monto));
  const porMonto = contexto.pagosFijos.find((p) => p.monto > 0 && redondear(p.monto) === montoAbs);
  return {
    cuentaParaPresupuesto: true,
    nota: "",
    esPagoFijo: false,
    alerta: porMonto
      ? `${comercio} (S/ ${montoAbs.toFixed(2)}) coincide con el pago fijo "${porMonto.concepto}", pero el comercio no lo confirma. Quedó como "Sí".`
      : null,
  };
}
