import type { Metadata } from "next";
import { Check, X } from "lucide-react";
import { contenedor } from "@/shared/infrastructure/contenedor";
import { formatearFechaCorta, formatearPorcentaje, formatearSoles } from "@/shared/domain/formato";
import { BarraProgreso } from "@/shared/ui/barra-progreso";
import { Encabezado } from "@/shared/ui/encabezado";
import { FilaDato } from "@/shared/ui/fila-dato";
import type { Escenario } from "@/plan-mudanza/domain/plan-mudanza";
import { FormularioSupuestos } from "@/plan-mudanza/ui/formulario-supuestos";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mudanza" };

function TarjetaEscenario({ e, elegido }: { e: Escenario; elegido: boolean }) {
  return (
    <div className={`panel p-4 ${elegido ? "ring-2 ring-tinta" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px] font-semibold">Con {e.companeros} {e.companeros === 1 ? "amigo" : "amigos"}</h3>
        {elegido && <span className="chip bg-tinta text-papel">Elegido</span>}
      </div>
      <p className="mt-0.5 text-[12.5px] text-tinta-3">Tu parte: {e.companeros === 1 ? "50 %" : "1/3"}</p>
      <div className="mt-2 divide-y divide-linea text-[14px]">
        <FilaDato etiqueta="Ingreso neto" valor={formatearSoles(e.ingresoNeto)} />
        <FilaDato
          etiqueta="Vivienda"
          nota={<span className={e.viviendaSana ? "text-bien" : "text-mal"}>{formatearPorcentaje(e.porcentajeVivienda)} de ingresos {e.viviendaSana ? "· sano" : "· alto (sano: 30–35 %)"}</span>}
          valor={formatearSoles(e.vivienda)}
        />
        <FilaDato etiqueta="Necesidades" valor={formatearSoles(e.necesidades)} />
        <FilaDato etiqueta="Deudas" valor={formatearSoles(e.deudas)} />
        <FilaDato etiqueta="Personal" valor={formatearSoles(e.personal)} />
        <FilaDato etiqueta="Total del mes" fuerte valor={formatearSoles(e.totalMes)} />
        <FilaDato etiqueta="Te sobra al mes" fuerte resaltado valor={formatearSoles(e.sobraAlMes)} />
        <FilaDato etiqueta="Costo de entrada" nota="Garantía + adelanto + mudanza" valor={formatearSoles(e.entrada.total)} />
      </div>
    </div>
  );
}

export default async function PaginaMudanza() {
  const { supuestos, escenarios, plan } = await contenedor().obtenerPlanMudanza.ejecutar();
  const condiciones = supuestos.condiciones.split("\n").map((s) => s.trim()).filter(Boolean);

  return (
    <div className="entrada space-y-4">
      <Encabezado titulo="Mudanza" subtitulo={`Meta de ahorro hasta el ${formatearFechaCorta(supuestos.fechaMudanza)}.`} />

      <section className="panel p-5 md:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[15px] text-tinta-2">¿Llegas a la meta?</p>
            <p className={`mt-1 text-[30px] font-semibold leading-tight tracking-[-0.02em] ${plan.llegas ? "" : "text-mal"}`}>
              <span className={plan.llegas ? "cifra resaltado" : "cifra"}>
                {plan.llegas ? `Sí, sobran ${formatearSoles(plan.diferencia)}` : `Faltan ${formatearSoles(-plan.diferencia)}`}
              </span>
            </p>
          </div>
        </div>
        <div className="mt-4">
          <BarraProgreso valor={plan.progreso} etiqueta="Avance hacia la meta" tono={plan.llegas ? "bien" : "normal"} />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-3 text-[13px]">
          <div><p className="text-tinta-2">Meta</p><p className="cifra text-[16px] font-semibold">{formatearSoles(plan.meta, { cortos: true })}</p></div>
          <div><p className="text-tinta-2">Ya tienes</p><p className="cifra text-[16px] font-semibold">{formatearSoles(plan.yaTienes, { cortos: true })}</p></div>
          <div><p className="text-tinta-2">Mínimo al mes</p><p className="cifra text-[16px] font-semibold">{formatearSoles(plan.ahorroMinimoMensual, { cortos: true })}</p></div>
        </div>
        <p className="mt-3 text-[12.5px] text-tinta-3">
          Meta = entrada {formatearSoles(plan.escenario.entrada.total)} + colchón {formatearSoles(plan.colchon)} ({supuestos.mesesColchon} {supuestos.mesesColchon === 1 ? "mes" : "meses"} de gastos).
        </p>
      </section>

      <section className="panel overflow-hidden">
        <h2 className="titulo-seccion px-5 pt-5">Mes a mes</h2>
        <ul className="mt-2 divide-y divide-linea border-t border-linea">
          {plan.filas.length === 0 && <li className="px-5 py-6 text-[14px] text-tinta-3">No hay meses antes de la fecha meta.</li>}
          {plan.filas.map((f) => (
            <li key={f.nombre} className="flex items-center gap-3 px-5 py-3">
              <span className={`grid size-7 shrink-0 place-items-center rounded-full ${f.vasBien ? "bg-bien-suave text-bien" : "bg-mal-suave text-mal"}`}>
                {f.vasBien ? <Check size={15} strokeWidth={2.6} aria-label="Vas bien" /> : <X size={15} strokeWidth={2.6} aria-label="Vas atrasado" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium">{f.nombre}</p>
                <p className="text-[12.5px] text-tinta-3">
                  Ahorro {formatearSoles(f.ahorro)} {f.esReal ? "real" : "estimado"} · meta acumulada {formatearSoles(f.metaAcumulada)}
                </p>
              </div>
              <span className="cifra shrink-0 text-right text-[15px] font-semibold">{formatearSoles(f.acumulado)}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-3 md:grid-cols-2">
        {escenarios.map((e) => <TarjetaEscenario key={e.companeros} e={e} elegido={e.companeros === supuestos.companerosElegidos} />)}
      </div>

      {condiciones.length > 0 && (
        <section className="panel p-5">
          <h2 className="titulo-seccion mb-2">Para que se cumpla</h2>
          <ul className="list-disc space-y-1 pl-5 text-[14.5px] text-tinta-2">
            {condiciones.map((c) => <li key={c}>{c}</li>)}
          </ul>
        </section>
      )}

      <details className="group">
        <summary className="boton boton-suave w-full cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">Cambiar supuestos</span>
          <span className="hidden group-open:inline">Ocultar supuestos</span>
        </summary>
        <div className="mt-4">
          <FormularioSupuestos supuestos={supuestos} />
        </div>
      </details>
    </div>
  );
}
