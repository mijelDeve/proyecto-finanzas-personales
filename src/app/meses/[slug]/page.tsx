import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { contenedor } from "@/shared/infrastructure/contenedor";
import { formatearDiaMes } from "@/shared/domain/formato";
import { Encabezado } from "@/shared/ui/encabezado";
import { ChipEstado } from "@/presupuesto-mensual/ui/chip-estado";
import { deudaQueDeja } from "@/presupuesto-mensual/domain/plan-mensual";
import { FormularioPlan } from "@/presupuesto-mensual/ui/formulario-plan";
import { Pendientes } from "@/presupuesto-mensual/ui/pendientes";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const nombre = slug.replace(/-/g, " ");
  return { title: nombre.charAt(0).toUpperCase() + nombre.slice(1) };
}

export default async function PaginaMes({ params }: Props) {
  const { slug } = await params;
  const c = contenedor();
  const meses = await c.listarMeses.ejecutar();
  const indice = meses.findIndex((m) => m.plan.slug === slug);
  const mes = meses[indice];
  if (!mes) notFound();
  const anterior = meses[indice - 1] ?? null;
  const pendientes = await c.pendientes.listar(mes.plan.id);
  const { plan, resultado, ciclo, gastos } = mes;

  return (
    <div>
      <Link href="/meses" className="mt-4 inline-flex items-center gap-1 text-[14px] font-medium text-tinta-2">
        <ChevronLeft size={16} aria-hidden /> Meses
      </Link>
      <Encabezado
        titulo={plan.nombre}
        subtitulo={
          <span className="inline-flex items-center gap-2">
            {formatearDiaMes(plan.inicioPeriodo)} – {formatearDiaMes(plan.finPeriodo)} <ChipEstado estado={resultado.estado} />
          </span>
        }
      />
      <p className="-mt-2 mb-4 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-tinta-3">
        <span><span className="font-semibold text-azul">Azul</span> = dato que puedes cambiar</span>
        <span><span className="resaltado text-tinta">Resaltado</span> = resultado clave</span>
      </p>
      <FormularioPlan
        key={`${plan.id}-${plan.inicioPeriodo}-${plan.finPeriodo}-${plan.tarjeta.gastosDesde}-${plan.tarjeta.fechaCorte}`}
        plan={plan}
        datos={{ ...gastos, deudaArrastrada: anterior ? deudaQueDeja(anterior.resultado) : 0 }}
        ciclo={ciclo}
        nombreAnterior={anterior?.plan.nombre ?? null}
        hoy={c.reloj.hoy()}
      />
      <div className="mt-4 md:max-w-[calc(100%-356px)]">
        <Pendientes mesId={plan.id} pendientes={pendientes} />
      </div>
    </div>
  );
}
