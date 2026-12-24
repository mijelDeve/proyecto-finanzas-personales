import Link from "next/link";
import type { Metadata } from "next";
import { Download, Search } from "lucide-react";
import { contenedor } from "@/shared/infrastructure/contenedor";
import { sumar } from "@/shared/domain/dinero";
import { Encabezado } from "@/shared/ui/encabezado";
import { Monto } from "@/shared/ui/monto";
import { buscarCategoria, type Categoria } from "@/movimientos/domain/categoria";
import { ListaMovimientos } from "@/movimientos/ui/lista-movimientos";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Movimientos" };

interface Props {
  searchParams: Promise<{ mes?: string; q?: string; categoria?: string }>;
}

const CHIP =
  "chip h-9 shrink-0 border border-linea bg-superficie px-3.5 text-[14px] font-medium text-tinta-2 transition-colors duration-150 aria-[current=true]:border-tinta aria-[current=true]:bg-tinta aria-[current=true]:text-papel";

export default async function PaginaMovimientos({ searchParams }: Props) {
  const { mes: slugMes, q, categoria: categoriaParam } = await searchParams;
  // Una categoría que no existe se ignora
  const categoria = categoriaParam ? buscarCategoria(categoriaParam) : null;
  const c = contenedor();
  const [meses, actual] = await Promise.all([c.listarMeses.ejecutar(), c.obtenerMesActual.ejecutar()]);
  const elegido = slugMes === "todos" ? null : (meses.find((m) => m.plan.slug === slugMes) ?? actual);
  const delPeriodo = await c.listarMovimientos.ejecutar({
    desde: elegido?.plan.inicioPeriodo,
    hasta: elegido?.plan.finPeriodo,
    texto: q?.trim() || undefined,
  });
  const movimientos = categoria ? delPeriodo.filter((m) => m.categoria === categoria) : delPeriodo;
  const cuentan = sumar(movimientos.filter((m) => m.cuentaParaPresupuesto).map((m) => m.monto));
  // Todo lo filtrado, cuente o no para el presupuesto; las devoluciones (negativas) lo reducen
  const total = sumar(movimientos.map((m) => m.monto));
  // «Gastado en Transporte · Diciembre 2026», «Gastado · Todos los meses · "uber"»
  const etiquetaTotal = [
    categoria ? `Gastado en ${categoria}` : "Gastado",
    elegido ? elegido.plan.nombre : "Todos los meses",
    q?.trim() ? `«${q.trim()}»` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  // Solo las categorías con movimientos en el periodo, de la que más suma a la que menos
  const porCategoria = new Map<Categoria, number>();
  for (const m of delPeriodo) porCategoria.set(m.categoria, (porCategoria.get(m.categoria) ?? 0) + m.monto);
  const categorias = [...porCategoria.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([nombre]) => nombre)
    .filter((nombre) => nombre !== categoria);
  // La elegida va primera, para que se vea activa sin desplazar los chips en el móvil
  if (categoria) categorias.unshift(categoria);

  const slugElegido = elegido?.plan.slug ?? "todos";
  const enlace = (cambios: { mes?: string; categoria?: Categoria | null }) => {
    const params = new URLSearchParams({ mes: cambios.mes ?? slugElegido });
    if (q) params.set("q", q);
    const cat = cambios.categoria === undefined ? categoria : cambios.categoria;
    if (cat) params.set("categoria", cat);
    return `/movimientos?${params.toString()}`;
  };

  const vacio = categoria
    ? `No hay movimientos de ${categoria} ${q ? "que coincidan" : "en este periodo"}.`
    : q
      ? "No hay movimientos que coincidan."
      : "No hay movimientos en este periodo.";

  return (
    <div className="entrada">
      <Encabezado
        titulo="Movimientos"
        accion={
          <Link href="/movimientos/importar" className="boton boton-suave boton-chico">
            <Download size={16} aria-hidden /> Importar
          </Link>
        }
      />

      <div className="space-y-3 pb-5">
        <nav aria-label="Filtrar por mes" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {[...meses.map((m) => ({ slug: m.plan.slug, nombre: m.plan.nombre })), { slug: "todos", nombre: "Todos" }].map((m) => (
            <Link
              key={m.slug}
              href={enlace({ mes: m.slug })}
              aria-current={m.slug === slugElegido ? "true" : undefined}
              className={CHIP}
            >
              {m.nombre}
            </Link>
          ))}
        </nav>

        <form role="search" className="relative">
          <input type="hidden" name="mes" value={slugElegido} />
          {categoria && <input type="hidden" name="categoria" value={categoria} />}
          <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-tinta-3" aria-hidden />
          <input name="q" defaultValue={q} placeholder="Buscar comercio o nota" aria-label="Buscar" className="campo pl-10 text-tinta" type="search" />
        </form>

        {categorias.length > 0 && (
          <nav aria-label="Filtrar por categoría" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            <Link href={enlace({ categoria: null })} aria-current={!categoria ? "true" : undefined} className={CHIP}>
              Todas
            </Link>
            {categorias.map((nombre) => (
              <Link
                key={nombre}
                href={enlace({ categoria: nombre })}
                aria-current={categoria === nombre ? "true" : undefined}
                className={CHIP}
              >
                {nombre}
              </Link>
            ))}
          </nav>
        )}
      </div>

      {movimientos.length > 0 && (
        <section aria-label="Total gastado" className="panel mb-5 px-5 py-4">
          <p className="text-[14px] text-tinta-2">{etiquetaTotal}</p>
          <p className="mt-1 text-[30px] font-semibold leading-tight tracking-[-0.02em]">
            <Monto valor={total} />
          </p>
          <p className="mt-1.5 text-[13px] text-tinta-3">
            {movimientos.length === 1 ? "1 movimiento" : `${movimientos.length} movimientos`} ·{" "}
            <Monto valor={cuentan} className="text-tinta-2" /> cuentan para tu presupuesto
          </p>
        </section>
      )}

      <ListaMovimientos movimientos={movimientos} conBotonAgregar vacio={vacio} />
    </div>
  );
}
