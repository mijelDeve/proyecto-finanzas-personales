import Link from "next/link";
import type { Metadata } from "next";
import { contenedor } from "@/shared/infrastructure/contenedor";
import { formatearSoles } from "@/shared/domain/formato";
import { Encabezado } from "@/shared/ui/encabezado";
import { ChipEstado } from "@/presupuesto-mensual/ui/chip-estado";
import { BarrasCategoria } from "@/resumen/ui/barras-categoria";
import { GraficoAhorro } from "@/resumen/ui/grafico-ahorro";
import { FILAS, StatusMensualTarjetas, totalDeFila } from "@/resumen/ui/status-mensual";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Resumen" };

export default async function PaginaResumen() {
  const c = contenedor();
  const [resumen, mudanza] = await Promise.all([c.construirResumen.ejecutar(), c.obtenerPlanMudanza.ejecutar()]);
  const { plan } = mudanza;
  const totalCategorias = resumen.porCategoria.reduce((t, x) => t + x.total, 0);

  return (
    <div className="entrada space-y-4">
      <Encabezado titulo="Resumen" subtitulo="Cómo van los meses y cuánta plata real juntas." />

      <section className="panel p-5">
        <p className="text-[15px] text-tinta-2">A inicios de marzo</p>
        <p className={`mt-1 text-[30px] font-semibold leading-tight tracking-[-0.02em] ${plan.llegas ? "" : "text-mal"}`}>
          <span className={plan.llegas ? "cifra resaltado" : "cifra"}>
            {plan.llegas ? `Te sobran ${formatearSoles(plan.diferencia)}` : `Te faltan ${formatearSoles(-plan.diferencia)}`}
          </span>
        </p>
        <p className="mt-2 text-[14px] text-tinta-2">
          Juntarías <b className="cifra font-semibold text-tinta">{formatearSoles(plan.totalAlFinal)}</b> y la meta es{" "}
          <b className="cifra font-semibold text-tinta">{formatearSoles(plan.meta)}</b> (entrada al depa + colchón).{" "}
          <Link href="/mudanza" className="font-medium text-azul">Ver plan</Link>
        </p>
      </section>

      <section className="panel p-5">
        <h2 className="titulo-seccion mb-4">Ahorro por mes</h2>
        <GraficoAhorro columnas={resumen.columnas} />
      </section>

      {/* Móvil: una tarjeta por mes. Desde 768 px: la tabla comparativa. */}
      <section className="md:hidden" aria-labelledby="status-movil">
        <h2 id="status-movil" className="titulo-seccion mb-2 px-1">Status mensual</h2>
        <StatusMensualTarjetas columnas={resumen.columnas} total={resumen.total} />
      </section>

      <section className="panel hidden overflow-hidden md:block">
        <h2 className="titulo-seccion px-5 pb-1 pt-5">Status mensual</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-[14px]">
            <thead>
              <tr className="text-left text-[12.5px] text-tinta-3">
                <th scope="col" className="sticky left-0 bg-superficie px-5 py-3 font-medium">Concepto</th>
                {resumen.columnas.map((col) => (
                  <th key={col.slug} scope="col" className="px-3 py-3 text-right font-medium">
                    <Link href={`/meses/${col.slug}`} className="text-tinta">{col.nombre.split(" ")[0]}</Link>
                    <div className="mt-1"><ChipEstado estado={col.estado} /></div>
                  </th>
                ))}
                <th scope="col" className="px-5 py-3 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linea border-t border-linea">
              {FILAS.map((f) => {
                const total = totalDeFila(resumen.total, f.campo);
                return (
                <tr key={f.campo} className={f.fuerte ? "font-semibold" : ""}>
                  <th scope="row" className={`sticky left-0 bg-superficie px-5 py-3 text-left ${f.fuerte ? "" : "font-normal text-tinta-2"}`}>{f.etiqueta}</th>
                  {resumen.columnas.map((col) => (
                    <td key={col.slug} className={`cifra px-3 py-3 text-right ${col[f.campo] < 0 ? "text-mal" : ""}`}>
                      {formatearSoles(col[f.campo])}
                    </td>
                  ))}
                  <td className="cifra px-5 py-3 text-right">
                    {total === null ? "" : f.fuerte ? <span className="resaltado">{formatearSoles(total)}</span> : formatearSoles(total)}
                  </td>
                </tr>
                );
              })}
              <tr>
                <th scope="row" className="sticky left-0 bg-superficie px-5 py-3 text-left font-normal text-tinta-2">
                  Deuda de la tarjeta
                  <span className="block text-[11.5px] text-tinta-3">al corte, no se resta en “Te sobra”</span>
                </th>
                {resumen.columnas.map((col) => (
                  <td key={col.slug} className="cifra px-3 py-3 text-right">{formatearSoles(col.deudaTarjeta)}</td>
                ))}
                <td className="px-5 py-3" />
              </tr>
              <tr>
                <th scope="row" className="sticky left-0 bg-superficie px-5 py-3 text-left font-normal text-tinta-2">Plata real que juntas</th>
                {resumen.columnas.map((col) => (
                  <td key={col.slug} className="cifra px-3 py-3 text-right">
                    {formatearSoles(col.ahorro)}
                    {!col.ahorroEsReal && <span className="block text-[11.5px] text-tinta-3">estimado</span>}
                  </td>
                ))}
                <td className="cifra px-5 py-3 text-right font-semibold">{formatearSoles(resumen.total.ahorro)}</td>
              </tr>
              <tr>
                <th scope="row" className="sticky left-0 bg-superficie px-5 py-3 text-left font-normal text-tinta-2">Ahorro acumulado</th>
                {resumen.columnas.map((col) => (
                  <td key={col.slug} className="cifra px-3 py-3 text-right">{formatearSoles(col.ahorroAcumulado)}</td>
                ))}
                <td className="px-5 py-3" />
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel p-5">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="titulo-seccion">Por categoría</h2>
          <span className="cifra text-[13px] text-tinta-3">{resumen.totalMovimientos} mov. · {formatearSoles(totalCategorias)}</span>
        </div>
        <BarrasCategoria datos={resumen.porCategoria} />
        <p className="mt-4 text-[12.5px] text-tinta-3">Suma todos los movimientos, cuenten o no para el presupuesto.</p>
      </section>
    </div>
  );
}
