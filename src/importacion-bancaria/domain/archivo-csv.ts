import { interpretarMonto } from "@/shared/domain/dinero";
import { crearFecha, esFechaISO } from "@/shared/domain/fecha";
import { buscarCategoria } from "@/movimientos/domain/categoria";
import { normalizarHora, TIPOS_MOVIMIENTO, type TipoMovimiento } from "@/movimientos/domain/movimiento";
import type { EntradaImportacion } from "./entrada-importacion";

export const MAXIMO_FILAS_CSV = 5000;

/** Una fila del archivo ya interpretada: lista para importar o con el motivo por el que no entra. */
export type FilaCsv =
  | { linea: number; estado: "valida"; entrada: EntradaImportacion; ajustes: string[] }
  | { linea: number; estado: "error"; motivo: string; texto: string };

export interface LecturaCsv {
  filas: FilaCsv[];
  /** Problemas del archivo en sí (encabezado, tamaño). Si hay alguno, no se importa nada. */
  errores: string[];
}

type Campo = "fecha" | "hora" | "tipo" | "comercio" | "categoria" | "monto" | "cuenta" | "nota";

/** Encabezados aceptados: los de la hoja "Movimientos" y variantes comunes. */
const ENCABEZADOS: Record<Campo, string[]> = {
  fecha: ["fecha"],
  hora: ["hora"],
  tipo: ["tipo"],
  comercio: ["comercio", "comercio / destinatario", "comercio/destinatario", "destinatario", "descripcion"],
  categoria: ["categoria"],
  monto: ["monto", "monto (s/)", "importe"],
  cuenta: ["cuenta_presupuesto", "cuenta para mi presupuesto", "cuenta", "cuenta para presupuesto", "presupuesto"],
  nota: ["nota", "notas"],
};
const OBLIGATORIOS: Campo[] = ["fecha", "comercio", "monto"];

/** Tipos que no existen en la app y a qué se convierten (decisión de Miguel). */
const TIPOS_EQUIVALENTES: Record<string, TipoMovimiento> = {
  gasto: "Consumo",
  compra: "Consumo",
  plin: "Plin/Yape",
  yape: "Plin/Yape",
};

function normal(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
}

/** Divide el texto en filas y celdas respetando comillas ("a, b" y "" dentro de comillas). */
export function separarCeldas(texto: string, separador: string): string[][] {
  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = "";
  let entreComillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (entreComillas) {
      if (c === '"' && texto[i + 1] === '"') {
        celda += '"';
        i++;
      } else if (c === '"') entreComillas = false;
      else celda += c;
    } else if (c === '"' && celda.trim() === "") {
      entreComillas = true;
      celda = "";
    } else if (c === separador) {
      fila.push(celda);
      celda = "";
    } else if (c === "\n") {
      fila.push(celda);
      filas.push(fila);
      fila = [];
      celda = "";
    } else if (c !== "\r") celda += c;
  }
  if (celda !== "" || fila.length) {
    fila.push(celda);
    filas.push(fila);
  }
  return filas;
}

/** Excel en español suele guardar con ";". Se elige el separador que más aparece en el encabezado. */
function detectarSeparador(primeraLinea: string): string {
  const candidatos = [",", ";", "\t"];
  return candidatos.reduce((mejor, c) => (primeraLinea.split(c).length > primeraLinea.split(mejor).length ? c : mejor), ",");
}

function leerFecha(valor: string): string | null {
  const v = valor.trim();
  if (esFechaISO(v)) return v;
  const dmy = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const [d, m, a] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3])];
    const fecha = crearFecha(a, m, d);
    return m >= 1 && m <= 12 && d >= 1 && Number(fecha.slice(8)) === d ? fecha : null;
  }
  return null;
}

function leerCuenta(valor: string): boolean | undefined | "invalido" {
  const v = normal(valor);
  if (v === "") return undefined;
  if (["si", "s", "true", "1", "x"].includes(v)) return true;
  if (["no", "n", "false", "0"].includes(v)) return false;
  return "invalido";
}

/**
 * Lee un CSV con las columnas de "Movimientos" (sección 2.1).
 * Decisiones para datos incompletos:
 * - sin hora → "00:00"
 * - tipo "Gasto" → "Consumo" (se conserva la nota)
 * - sin monto → la fila no entra
 * - categoría que no existe → "Otros"; vacía → se calcula por el comercio
 * - "Sí/No" vacío → se calcula con la regla de siempre
 */
export function leerCsvMovimientos(texto: string): LecturaCsv {
  const limpio = texto.replace(/^﻿/, "");
  const primeraLinea = limpio.split(/\r?\n/, 1)[0] ?? "";
  const tabla = separarCeldas(limpio, detectarSeparador(primeraLinea));
  const [encabezado, ...resto] = tabla;
  if (!encabezado) return { filas: [], errores: ["El archivo está vacío."] };

  const columnas = new Map<Campo, number>();
  encabezado.forEach((titulo, indice) => {
    const t = normal(titulo);
    const campo = (Object.keys(ENCABEZADOS) as Campo[]).find((c) => ENCABEZADOS[c].includes(t));
    if (campo && !columnas.has(campo)) columnas.set(campo, indice);
  });
  const faltan = OBLIGATORIOS.filter((c) => !columnas.has(c));
  if (faltan.length) {
    return {
      filas: [],
      errores: [`Faltan columnas: ${faltan.join(", ")}. El encabezado debe ser: fecha,hora,tipo,comercio,categoria,monto,cuenta_presupuesto,nota`],
    };
  }

  const datos = resto
    .map((celdas, i) => ({ celdas, linea: i + 2 }))
    .filter(({ celdas }) => celdas.some((c) => c.trim() !== ""));
  if (datos.length > MAXIMO_FILAS_CSV) {
    return { filas: [], errores: [`El archivo tiene ${datos.length} filas; el máximo es ${MAXIMO_FILAS_CSV}.`] };
  }

  const filas = datos.map(({ celdas, linea }): FilaCsv => {
    const valor = (campo: Campo) => (columnas.has(campo) ? (celdas[columnas.get(campo)!] ?? "").trim() : "");
    const textoFila = celdas.join(", ").slice(0, 120);
    const error = (motivo: string): FilaCsv => ({ linea, estado: "error", motivo, texto: textoFila });
    const ajustes: string[] = [];

    const fecha = leerFecha(valor("fecha"));
    if (!fecha) return error(`Fecha inválida: "${valor("fecha")}".`);

    let hora = "00:00";
    if (valor("hora")) {
      try {
        hora = normalizarHora(valor("hora"));
      } catch {
        return error(`Hora inválida: "${valor("hora")}".`);
      }
    } else ajustes.push("Sin hora: se usa 00:00");

    const textoTipo = valor("tipo");
    let tipo: TipoMovimiento = "Consumo";
    if (textoTipo) {
      const encontrado = TIPOS_MOVIMIENTO.find((t) => normal(t) === normal(textoTipo)) ?? TIPOS_EQUIVALENTES[normal(textoTipo)];
      if (!encontrado) return error(`Tipo desconocido: "${textoTipo}".`);
      if (normal(encontrado) !== normal(textoTipo)) ajustes.push(`Tipo "${textoTipo}" → ${encontrado}`);
      tipo = encontrado;
    } else ajustes.push("Sin tipo: se usa Consumo");

    const comercio = valor("comercio");
    if (!comercio) return error("Falta el comercio o destinatario.");

    if (!valor("monto")) return error("Sin monto: la fila no se importa.");
    const monto = interpretarMonto(valor("monto"));
    if (!Number.isFinite(monto) || monto === 0) return error(`Monto inválido: "${valor("monto")}".`);

    const textoCategoria = valor("categoria");
    let categoria = textoCategoria ? buscarCategoria(textoCategoria) : null;
    if (textoCategoria && !categoria) {
      ajustes.push(`Categoría "${textoCategoria}" no existe: queda en Otros`);
      categoria = "Otros";
    } else if (categoria && categoria !== textoCategoria) {
      ajustes.push(`Categoría "${textoCategoria}" → ${categoria}`);
    }

    const cuenta = leerCuenta(valor("cuenta"));
    if (cuenta === "invalido") return error(`"¿Cuenta?" debe ser Sí o No, no "${valor("cuenta")}".`);

    return {
      linea,
      estado: "valida",
      ajustes,
      entrada: {
        fecha,
        hora,
        tipo,
        comercio,
        monto,
        categoria: categoria ?? undefined,
        cuentaParaPresupuesto: cuenta,
        nota: valor("nota"),
      },
    };
  });

  return { filas, errores: [] };
}
