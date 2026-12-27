import Link from "next/link";
import { formatearSoles } from "@/shared/domain/formato";
import { FilaDato } from "@/shared/ui/fila-dato";
import { ChipEstado } from "@/presupuesto-mensual/ui/chip-estado";
import type { Resumen } from "../application/construir-resumen";

export const FILAS = [
  { campo: "ingresos", etiqueta: "Ingresos", fuerte: false },
  { campo: "pagosFijosYExtras", etiqueta: "Pagos fijos y extras", fuerte: false },
  { campo: "deudaAnterior", etiqueta: "Deuda del mes anterior", fuerte: false },
  { campo: "presupuesto", etiqueta: "Presupuesto para tus cosas", fuerte: false },
  { campo: "gastado", etiqueta: "Gastado en tus cosas", fuerte: false },
  { campo: "disponible", etiqueta: "Disponible para tus cosas", fuerte: false },
  { campo: "teSobra", etiqueta: "Te sobra", fuerte: true },
] as const;

/** Las deudas no se suman entre meses: la de un mes ya contiene la que arrastra del anterior. */
export function totalDeFila(total: Resumen["total"], campo: (typeof FILAS)[number]["campo"]): number | null {
  return campo === "deudaAnterior" ? null : total[campo];
}

const monto = (valor: number) => <span className={valor < 0 ? "text-mal" : ""}>{formatearSoles(valor)}</span>;

/** Status mensual en el móvil: una tarjeta por mes en lugar de la tabla ancha. */
export function StatusMensualTarjetas({ columnas, total }: Pick<Resumen, "columnas" | "total">) {
  return (
    <div className="space-y-3">
      {columnas.map((col) => (
        <article key={col.slug} className="panel px-5 pb-3 pt-4" aria-labelledby={`mes-${col.slug}`}>
          <header className="mb-1 flex items-center justify-between gap-3">
            <h3 id={`mes-${col.slug}`} className="text-[17px] font-semibold">
              <Link href={`/meses/${col.slug}`} className="text-tinta">{col.nombre}</Link>
            </h3>
            <ChipEstado estado={col.estado} />
          </header>
          <div className="divide-y divide-linea">
            {FILAS.map((f) => (
              <FilaDato key={f.campo} etiqueta={f.etiqueta} valor={monto(col[f.campo])} fuerte={f.fuerte} resaltado={f.fuerte && col[f.campo] >= 0} />
            ))}
            <FilaDato etiqueta="Deuda de la tarjeta" nota="Al corte. No se resta en “Te sobra”" valor={monto(col.deudaTarjeta)} />
            <FilaDato
              etiqueta="Plata real que juntas"
              nota={col.ahorroEsReal ? undefined : "Estimado"}
              valor={monto(col.ahorro)}
            />
            <FilaDato etiqueta="Ahorro acumulado" valor={monto(col.ahorroAcumulado)} />
          </div>
        </article>
      ))}

      <article className="panel bg-hundido px-5 pb-3 pt-4" aria-labelledby="mes-total">
        <h3 id="mes-total" className="mb-1 text-[17px] font-semibold">Total</h3>
        <div className="divide-y divide-linea">
          {FILAS.map((f) => {
            const valor = totalDeFila(total, f.campo);
            return valor === null ? null : (
              <FilaDato key={f.campo} etiqueta={f.etiqueta} valor={monto(valor)} fuerte={f.fuerte} resaltado={f.fuerte && valor >= 0} />
            );
          })}
          <FilaDato etiqueta="Plata real que juntas" valor={monto(total.ahorro)} fuerte />
        </div>
      </article>
    </div>
  );
}
