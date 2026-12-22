import Link from "next/link";
import type { Metadata } from "next";
import { Download, Search } from "lucide-react";
import { contenedor } from "@/shared/infrastructure/contenedor";
import { sumar } from "@/shared/domain/dinero";
import { Encabezado } from "@/shared/ui/encabezado";
import { Monto } from "@/shared/ui/monto";
import { ListaMovimientos } from "@/movimientos/ui/lista-movimientos";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Movimientos" };

interface Props {
  searchParams: Promise<{ mes?: string; q?: string }>;
}

export default async function PaginaMovimientos({ searchParams }: Props) {
  const { mes: slugMes, q } = await searchParams;
  const c = contenedor();
  const [meses, actual] = await Promise.all([c.listarMeses.ejecutar(), c.obtenerMesActual.ejecutar()]);
  const elegido = slugMes === "todos" ? null : (meses.find((m) => m.plan.slug === slugMes) ?? actual);
  const movimientos = await c.listarMovimientos.ejecutar({
    desde: elegido?.plan.inicioPeriodo,
    hasta: elegido?.plan.finPeriodo,
    texto: q?.trim() || undefined,
  });
  const cuentan = sumar(movimientos.filter((m) => m.cuentaParaPresupuesto).map((m) => m.monto));
  const enlace = (slug: string) => `/movimientos?mes=${slug}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <div className="entrada">
      <Encabezado
        titulo="Movimientos"
        subtitulo={<>{movimientos.length} movimientos · <Monto valor={cuentan} /> cuentan para tu presupuesto</>}
        accion={
          <Link href="/movimientos/importar" className="boton boton-suave boton-chico">
            <Download size={16} aria-hidden /> Importar
          </Link>
        }
      />

      <div className="space-y-3 pb-5">
        <nav aria-label="Filtrar por mes" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {[...meses.map((m) => ({ slug: m.plan.slug, nombre: m.plan.nombre })), { slug: "todos", nombre: "Todos" }].map((m) => {
            const activo = m.slug === "todos" ? !elegido : elegido?.plan.slug === m.slug;
            return (
              <Link
                key={m.slug}
                href={enlace(m.slug)}
                aria-current={activo ? "true" : undefined}
                className="chip h-9 shrink-0 border border-linea bg-superficie px-3.5 text-[14px] font-medium text-tinta-2 transition-colors duration-150 aria-[current=true]:border-tinta aria-[current=true]:bg-tinta aria-[current=true]:text-papel"
              >
                {m.nombre}
              </Link>
            );
          })}
        </nav>

        <form role="search" className="relative">
          {elegido && <input type="hidden" name="mes" value={elegido.plan.slug} />}
          {!elegido && <input type="hidden" name="mes" value="todos" />}
          <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-tinta-3" aria-hidden />
          <input name="q" defaultValue={q} placeholder="Buscar comercio o nota" aria-label="Buscar" className="campo pl-10 text-tinta" type="search" />
        </form>
      </div>

      <ListaMovimientos
        movimientos={movimientos}
        conBotonAgregar
        vacio={q ? "No hay movimientos que coincidan." : "No hay movimientos en este periodo."}
      />
    </div>
  );
}
