import { sumar } from "@/shared/domain/dinero";
import type { MesCalculado } from "@/presupuesto-mensual/application/calcular-mes";
import type { ListarMeses } from "@/presupuesto-mensual/application/gestionar-meses";
import type { EstadoMes } from "@/presupuesto-mensual/domain/plan-mensual";
import type { TotalPorCategoria } from "@/movimientos/domain/movimiento-repository";

export interface FuenteDeCategorias {
  totalesPorCategoria(): Promise<TotalPorCategoria[]>;
}

export interface ColumnaResumen {
  slug: string;
  nombre: string;
  estado: EstadoMes;
  ingresos: number;
  pagosFijosYDeudas: number;
  presupuesto: number;
  gastado: number;
  disponible: number;
  teSobra: number;
  ahorro: number;
  ahorroEsReal: boolean;
  ahorroAcumulado: number;
}

export interface Resumen {
  columnas: ColumnaResumen[];
  total: Omit<ColumnaResumen, "slug" | "nombre" | "estado" | "ahorroEsReal" | "ahorroAcumulado">;
  porCategoria: TotalPorCategoria[];
  totalMovimientos: number;
}

/** Pestañas "Resumen", "Por categoría" y "Status mensual". */
export class ConstruirResumen {
  constructor(private readonly listarMeses: ListarMeses, private readonly categorias: FuenteDeCategorias) {}

  async ejecutar(): Promise<Resumen> {
    const [meses, porCategoria] = await Promise.all([this.listarMeses.ejecutar(), this.categorias.totalesPorCategoria()]);
    let acumulado = 0;
    const columnas = meses.map(({ plan, resultado }: MesCalculado): ColumnaResumen => {
      acumulado += resultado.ahorroDelMes;
      return {
        slug: plan.slug,
        nombre: plan.nombre,
        estado: resultado.estado,
        ingresos: resultado.totalIngresos,
        pagosFijosYDeudas: sumar([resultado.totalPagosFijos, plan.deudaAnterior, plan.gastosExtra]),
        presupuesto: plan.gastoEstimado,
        gastado: resultado.gastado,
        disponible: resultado.teQueda,
        teSobra: resultado.teSobraria,
        ahorro: resultado.ahorroDelMes,
        ahorroEsReal: resultado.ahorroEsReal,
        ahorroAcumulado: sumar([acumulado]),
      };
    });
    const total = (campo: keyof Resumen["total"]) => sumar(columnas.map((c) => c[campo]));
    return {
      columnas,
      total: {
        ingresos: total("ingresos"),
        pagosFijosYDeudas: total("pagosFijosYDeudas"),
        presupuesto: total("presupuesto"),
        gastado: total("gastado"),
        disponible: total("disponible"),
        teSobra: total("teSobra"),
        ahorro: total("ahorro"),
      },
      porCategoria,
      totalMovimientos: porCategoria.reduce((n, c) => n + c.cantidad, 0),
    };
  }
}
