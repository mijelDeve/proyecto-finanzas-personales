import Link from "next/link";
import { ArrowRight, CreditCard, PiggyBank, Sparkles } from "lucide-react";
import { contenedor } from "@/shared/infrastructure/contenedor";
import { formatearDiaMes, formatearFechaLarga, formatearSoles } from "@/shared/domain/formato";
import { BarraProgreso } from "@/shared/ui/barra-progreso";
import { Encabezado } from "@/shared/ui/encabezado";
import { Monto } from "@/shared/ui/monto";
import { ListaMovimientos } from "@/movimientos/ui/lista-movimientos";
import { Alertas } from "@/tablero/ui/alertas";

export const dynamic = "force-dynamic";

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export default async function Inicio() {
  const t = await contenedor().obtenerTablero.ejecutar();
  const mes = t.mes;

  if (!mes) {
    return (
      <>
        <Encabezado titulo="Inicio" />
        <p className="panel px-5 py-10 text-center text-tinta-2">No hay meses configurados todavía.</p>
      </>
    );
  }

  const { plan, resultado: r } = mes;
  const pasado = r.teQueda < 0;

  return (
    <div className="entrada space-y-4">
      <Encabezado titulo={plan.nombre.split(" ")[0]} subtitulo={`${mayuscula(formatearFechaLarga(t.hoy))} · ${r.estado}`} />

      {t.mesVacio && (
        <Link href={`/meses/${plan.slug}`} className="presionable flex items-center gap-3 rounded-2xl border border-dashed border-azul/40 bg-azul-suave px-4 py-3.5">
          <Sparkles size={18} className="shrink-0 text-azul" aria-hidden />
          <span className="flex-1 text-[14px] leading-snug">
            <b className="font-semibold">Completa tu plan de {plan.nombre}.</b>{" "}
            <span className="text-tinta-2">Sueldo, pagos fijos y gasto estimado.</span>
          </span>
          <ArrowRight size={18} className="text-azul" aria-hidden />
        </Link>
      )}

      <section className="panel p-5 md:p-7" aria-labelledby="te-queda">
        <p id="te-queda" className="text-[15px] text-tinta-2">{pasado ? "Te pasaste del gasto mensual por" : "Te queda para tus cosas"}</p>
        <p className={`mt-1 text-[44px] font-semibold leading-none tracking-[-0.03em] md:text-[56px] ${pasado ? "text-mal" : ""}`}>
          <span className={pasado ? "cifra" : "cifra resaltado"}>{formatearSoles(Math.abs(r.teQueda))}</span>
        </p>
        {!pasado && (
          <p className="mt-3 text-[15px]">
            <Monto valor={r.puedesGastarPorDia} className="font-semibold" /> <span className="text-tinta-2">por día · {r.diasQueFaltan} {r.diasQueFaltan === 1 ? "día" : "días"}</span>
          </p>
        )}
        <div className="mt-5">
          <BarraProgreso valor={r.porcentajeGastado} etiqueta="Gastado del mes" tono={pasado ? "alerta" : r.porcentajeGastado > 0.85 ? "alerta" : "normal"} />
          <div className="mt-2 flex justify-between text-[13px] text-tinta-2">
            <span>Gastaste <Monto valor={r.gastado} /></span>
            <span>de <Monto valor={plan.gastoEstimado} /></span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Link href={`/meses/${plan.slug}`} className="panel presionable block p-4">
          <PiggyBank size={18} className="text-tinta-3" aria-hidden />
          <p className="mt-3 text-[13px] text-tinta-2">Te sobraría</p>
          <p className={`cifra mt-0.5 text-[20px] font-semibold tracking-tight ${r.teSobraria < 0 ? "text-mal" : ""}`}>
            {formatearSoles(r.teSobraria)}
          </p>
        </Link>
        <Link href={`/meses/${plan.slug}#tarjeta`} className="panel presionable block p-4">
          <CreditCard size={18} className="text-tinta-3" aria-hidden />
          <p className="mt-3 text-[13px] text-tinta-2">
            Tarjeta{plan.tarjeta.fechaCorte ? ` · corte ${formatearDiaMes(plan.tarjeta.fechaCorte)}` : ""}
          </p>
          <p className="cifra mt-0.5 text-[20px] font-semibold tracking-tight">{formatearSoles(r.tarjeta.total)}</p>
        </Link>
      </div>

      <Alertas alertas={t.alertas} />

      {t.ahorro.meta === 0 ? (
        <Link href="/mudanza" className="panel presionable flex items-center gap-3 p-5">
          <span className="flex-1">
            <span className="block text-[15px] font-semibold">Meta de la mudanza</span>
            <span className="block text-[14px] text-tinta-2">Completa alquiler, entrada y gastos para calcular cuánto ahorrar.</span>
          </span>
          <ArrowRight size={18} className="text-tinta-3" aria-hidden />
        </Link>
      ) : (
        <Link href="/mudanza" className="panel presionable block p-5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[15px] font-semibold">Meta de la mudanza</p>
            <span className={`chip ${t.ahorro.llegas ? "bg-bien-suave text-bien" : "bg-mal-suave text-mal"}`}>
              {t.ahorro.llegas ? "Llegas" : "Aún no llegas"}
            </span>
          </div>
          <div className="mt-4">
            <BarraProgreso valor={t.ahorro.progreso} etiqueta="Avance hacia la meta" tono={t.ahorro.llegas ? "bien" : "normal"} />
          </div>
          <div className="mt-2 flex justify-between text-[13px] text-tinta-2">
            <span>Juntarías <Monto valor={t.ahorro.totalAlFinal} cortos /></span>
            <span>Meta <Monto valor={t.ahorro.meta} cortos /></span>
          </div>
        </Link>
      )}

      <section className="pt-2">
        <div className="mb-2 flex items-baseline justify-between px-1">
          <h2 className="titulo-seccion">Últimos movimientos</h2>
          <Link href="/movimientos" className="text-[14px] font-medium text-azul">Ver todos</Link>
        </div>
        <ListaMovimientos movimientos={t.ultimos} agrupar={false} conBotonAgregar vacio="Todavía no registras gastos. Toca Agregar o importa un aviso de Interbank." />
      </section>
    </div>
  );
}
