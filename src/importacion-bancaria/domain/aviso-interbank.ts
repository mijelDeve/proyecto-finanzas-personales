import { interpretarMonto } from "@/shared/domain/dinero";
import { crearFecha, esFechaISO, type FechaISO } from "@/shared/domain/fecha";
import { normalizarHora, type TipoMovimiento } from "@/movimientos/domain/movimiento";

export const REMITENTE_INTERBANK = "servicioalcliente@netinterbank.com.pe";

export interface AvisoReconocido {
  tipo: TipoMovimiento;
  comercio: string;
  monto: number;
  moneda: "PEN" | "USD";
  fecha: FechaISO;
  hora: string;
  /** Aclaración para la nota del movimiento (p. ej. si se usó la hora de llegada del correo). */
  nota?: string;
}

/** Fecha y hora de llegada del correo (en Lima), por si el aviso no las trae. */
export interface MomentoDeRespaldo {
  fecha: FechaISO;
  hora: string;
}

export type ResultadoAnalisis =
  | { estado: "reconocido"; aviso: AvisoReconocido }
  | { estado: "ignorado"; motivo: string; fragmento: string }
  | { estado: "incompleto"; motivo: string; fragmento: string };

const MESES: Record<string, number> = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7,
  agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
};

/** Varios avisos pegados juntos: se separan con una línea "---" o con dos líneas en blanco. */
export function separarAvisos(texto: string): string[] {
  return texto
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*-{3,}\s*\n|\n\s*\n\s*\n/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function fragmento(texto: string): string {
  const linea = texto.replace(/\s+/g, " ").trim();
  return linea.length > 90 ? `${linea.slice(0, 90)}…` : linea;
}

function limpiarNombre(valor: string): string {
  return valor
    .replace(/\s+/g, " ")
    .replace(/[.,;:]+$/, "")
    .trim();
}

function buscarComercio(texto: string, esPlin: boolean): string | null {
  const etiquetas = esPlin
    ? /(?:destinatario|enviado a|para|beneficiario|nombre)\s*:?\s*([^\n]+?)(?=\s*(?:\n|destino|celular|n[uú]mero|monto|importe|fecha|hora|$))/i
    : /(?:comercio|establecimiento|negocio)\s*:?\s*([^\n]+?)(?=\s*(?:\n|monto|importe|fecha|hora|tarjeta|$))/i;
  const porEtiqueta = texto.match(etiquetas);
  if (porEtiqueta?.[1]) return limpiarNombre(porEtiqueta[1]);

  if (!esPlin) {
    const enLinea = texto.match(/consumo\s+(?:de\s+(?:S\/\.?|US\$|\$)\s*[\d.,]+\s+)?en\s+([^\n]+?)(?=\s+(?:por\b|el\s+d[ií]a\b|el\s+\d|con\s+tu\b|a\s+las\b)|[.\n]|$)/i);
    if (enLinea?.[1]) return limpiarNombre(enLinea[1]);
  }
  return null;
}

function buscarMonto(texto: string): { monto: number; moneda: "PEN" | "USD" } | null {
  const patron = /(S\/\.?|PEN|US\$|USD|\$)\s*(\d[\d.,]*)/gi;
  const etiquetado = texto.match(/(?:monto|importe|total)\s*(?:del\s+consumo|pagado|enviado)?\s*:?\s*(S\/\.?|PEN|US\$|USD|\$)\s*(\d[\d.,]*)/i);
  const coincidencia = etiquetado ?? patron.exec(texto);
  if (!coincidencia) return null;
  const monto = interpretarMonto(coincidencia[2]);
  if (!Number.isFinite(monto) || monto <= 0) return null;
  const simbolo = coincidencia[1].toUpperCase();
  return { monto, moneda: simbolo.startsWith("S") || simbolo === "PEN" ? "PEN" : "USD" };
}

function buscarFecha(texto: string): FechaISO | null {
  const numerica = texto.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if (numerica) {
    const fecha = crearFecha(Number(numerica[3]), Number(numerica[2]), Number(numerica[1]));
    return esFechaISO(fecha) && Number(numerica[1]) <= 31 ? fecha : null;
  }
  const iso = texto.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso && esFechaISO(iso[0])) return iso[0];
  const larga = texto.match(/\b(\d{1,2})\s+de\s+([a-záéíóú]+)\s+(?:de|del)\s+(\d{4})\b/i);
  if (larga) {
    const mes = MESES[larga[2].toLowerCase()];
    if (mes) return crearFecha(Number(larga[3]), mes, Number(larga[1]));
  }
  return null;
}

function buscarHora(texto: string): string | null {
  const m = texto.match(/\b(\d{1,2}:\d{2})(?::\d{2})?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?/i);
  if (!m) return null;
  try {
    return normalizarHora(m[2] ? `${m[1]} ${m[2]}` : m[1]);
  } catch {
    return null;
  }
}

/**
 * Cuentan: "realizaste un consumo con tu Tarjeta…" y "Constancia de Pago Plin TC".
 * No cuentan: "Constancia de pago" (pago de la tarjeta), estados de cuenta, promociones, encuestas.
 */
export function analizarAviso(texto: string, respaldo?: MomentoDeRespaldo): ResultadoAnalisis {
  const plano = texto.replace(/\r\n?/g, "\n");
  const esPlin = /pago\s+plin|plin\s+tc|plin\s+con\s+(tu\s+)?tarjeta/i.test(plano);
  const esConsumo = /realizaste\s+un\s+consumo|consumo\s+con\s+tu\s+tarjeta/i.test(plano);

  if (!esPlin && !esConsumo) {
    const motivo = /constancia\s+de\s+pago/i.test(plano)
      ? "Pago de la tarjeta: no se registra como gasto."
      : /estado\s+de\s+cuenta/i.test(plano)
        ? "Estado de cuenta: no es un movimiento."
        : /promoci|oferta|encuesta|descuento/i.test(plano)
          ? "Promoción o encuesta: no cuenta."
          : "No parece un aviso de consumo ni de Plin.";
    return { estado: "ignorado", motivo, fragmento: fragmento(plano) };
  }

  const comercio = buscarComercio(plano, esPlin);
  const monto = buscarMonto(plano);
  const fechaDelAviso = buscarFecha(plano);
  const horaDelAviso = buscarHora(plano);
  // Regla: se usa la fecha y hora de Lima que dice el aviso; la de llegada solo si el aviso no la trae.
  const fecha = fechaDelAviso ?? respaldo?.fecha ?? null;
  const hora = horaDelAviso ?? (fechaDelAviso && fechaDelAviso !== respaldo?.fecha ? null : respaldo?.hora) ?? null;
  const usoRespaldo = Boolean(respaldo) && (!fechaDelAviso || !horaDelAviso) && Boolean(fecha && hora);
  const faltan = [
    !comercio && (esPlin ? "destinatario" : "comercio"),
    !monto && "monto",
    !fecha && "fecha",
    !hora && "hora",
  ].filter(Boolean);
  if (faltan.length || !comercio || !monto || !fecha || !hora) {
    return { estado: "incompleto", motivo: `No encontré: ${faltan.join(", ")}.`, fragmento: fragmento(plano) };
  }

  return {
    estado: "reconocido",
    aviso: {
      tipo: esPlin ? "Plin con tarjeta" : "Consumo",
      comercio,
      monto: monto.monto,
      moneda: monto.moneda,
      fecha,
      hora,
      ...(usoRespaldo ? { nota: "Fecha u hora tomada de la llegada del correo" } : {}),
    },
  };
}
