import Link from "next/link";
import type { Metadata } from "next";
import { ChevronRight, Plus } from "lucide-react";
import { contenedor } from "@/shared/infrastructure/contenedor";
import { formatearDiaMes, formatearSoles } from "@/shared/domain/formato";
import { nombreDeMes } from "@/presupuesto-mensual/domain/plan-mensual";
import { crearMesSiguienteAccion } from "@/presupuesto-mensual/ui/acciones";
import { ChipEstado } from "@/presupuesto-mensual/ui/chip-estado";
import { FormularioCorte } from "@/presupuesto-mensual/ui/formulario-corte";
import { Encabezado } from "@/shared/ui/encabezado";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Meses" };

export default async function PaginaMeses() {
  const c = contenedor();
  const [meses, diaCorte] = await Promise.all([c.listarMeses.ejecutar(), c.obtenerDiaDeCorte.ejecutar()]);
  const ultimo = meses[meses.length - 1]?.plan;
  const siguiente = ultimo ? nombreDeMes(ultimo.mes === 12 ? ultimo.anio + 1 : ultimo.anio, (ultimo.mes % 12) + 1) : null;

  return (
    <div className="entrada">
      <Encabezado titulo="Meses" subtitulo="El plan de cada mes: ingresos, pagos fijos y gasto." />
      <ul className="grid gap-3 md:grid-cols-2">
        {meses.map(({ plan, resultado: r, ciclo }) => (
          <li key={plan.id}>
            <Link href={`/meses/${plan.slug}`} className="panel presionable flex items-center gap-4 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-[17px] font-semibold tracking-tight">{plan.nombre}</p>
                  <ChipEstado estado={r.estado} />
                </div>
                <p className="mt-0.5 text-[13px] text-tinta-3">{formatearDiaMes(plan.inicioPeriodo)} – {formatearDiaMes(plan.finPeriodo)}</p>
                <div className="mt-3 grid grid-cols-2 gap-3 text-[13px]">
                  <div>
                    <p className="text-tinta-2">Te sobraría</p>
                    <p className={`cifra text-[16px] font-semibold ${r.teSobraria < 0 ? "text-mal" : ""}`}>{formatearSoles(r.teSobraria)}</p>
                  </div>
                  <div>
                    <p className="text-tinta-2">{r.teQueda < 0 ? "Te pasaste" : "Queda del gasto"}</p>
                    <p className={`cifra text-[16px] font-semibold ${r.teQueda < 0 ? "text-mal" : ""}`}>{formatearSoles(Math.abs(r.teQueda))}</p>
                  </div>
                  <div>
                    <p className="text-tinta-2">Tarjeta al {formatearDiaMes(ciclo.hasta)}</p>
                    <p className="cifra text-[16px] font-semibold">{formatearSoles(r.tarjeta.total)}</p>
                  </div>
                  <div>
                    <p className="text-tinta-2">Deuda anterior</p>
                    <p className={`cifra text-[16px] font-semibold ${r.deudaAnterior > 0 ? "text-mal" : ""}`}>{formatearSoles(r.deudaAnterior)}</p>
                  </div>
                </div>
              </div>
              <ChevronRight size={18} className="shrink-0 text-tinta-3" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      {siguiente && (
        <form action={crearMesSiguienteAccion} className="mt-4">
          <button type="submit" className="boton boton-suave w-full md:w-auto">
            <Plus size={18} aria-hidden /> Crear {siguiente} desde {ultimo!.nombre}
          </button>
          <p className="mt-2 text-[13px] text-tinta-3">Copia pagos fijos, pasajes y gasto estimado. Si el mes anterior termina en negativo, pasa solo como deuda.</p>
        </form>
      )}
      <FormularioCorte dia={diaCorte} />
    </div>
  );
}
