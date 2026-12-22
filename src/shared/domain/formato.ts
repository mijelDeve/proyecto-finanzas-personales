import type { FechaISO } from "./fecha";

const soles = new Intl.NumberFormat("es-PE", {
  style: "currency", currency: "PEN", minimumFractionDigits: 2, maximumFractionDigits: 2,
});
const solesCortos = new Intl.NumberFormat("es-PE", {
  style: "currency", currency: "PEN", minimumFractionDigits: 0, maximumFractionDigits: 0,
});

export function formatearSoles(valor: number, opciones: { cortos?: boolean; signo?: boolean } = {}): string {
  const formato = opciones.cortos ? solesCortos : soles;
  const texto = formato.format(Math.abs(valor)).replace(/ /g, " ");
  if (valor < 0) return `−${texto}`;
  if (opciones.signo && valor > 0) return `+${texto}`;
  return texto;
}

export function formatearPorcentaje(valor: number): string {
  return `${(valor * 100).toLocaleString("es-PE", { maximumFractionDigits: 1 })} %`;
}

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** "20/12/2026" */
export function formatearFechaCorta(fecha: FechaISO): string {
  return `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}/${fecha.slice(0, 4)}`;
}

/** "sáb 20 dic" */
export function formatearFechaLarga(fecha: FechaISO): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`;
}

/** "20 dic" */
export function formatearDiaMes(fecha: FechaISO): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  return `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`;
}
