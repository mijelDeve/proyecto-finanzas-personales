import { sumar } from "@/shared/domain/dinero";
import type { MesCalculado } from "@/presupuesto-mensual/application/calcular-mes";
import type { ListarMeses } from "@/presupuesto-mensual/application/gestionar-meses";
import { deudaQueDeja, type EstadoMes } from "@/presupuesto-mensual/domain/plan-mensual";
import type { TotalPorCategoria } from "@/movimientos/domain/movimiento-repository";

export interface FuenteDeCategorias {
  totalesPorCategoria(): Promise<TotalPorCategoria[]>;
}

export interface ColumnaResumen {
  slug: string;
  nombre: string;
  estado: EstadoMes;
  ingresos: number;
  pagosFijosYExtras: number;
  /** Lo que dejó en negativo el mes anterior (o lo que escribiste). */
  deudaAnterior: number;
  /** Lo que se debe de la tarjeta al corte. Informativo: no se resta en "Te sobra". */
  deudaTarjeta: number;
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
  total: Omit<ColumnaResumen, "slug" | "nombre" | "estado" | "ahorroEsReal" | "ahorroAcumulado" | "deudaAnterior" | "deudaTarjeta">;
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
        pagosFijosYExtras: sumar([resultado.totalPagosFijos, plan.gastosExtra]),
        deudaAnterior: resultado.deudaAnterior,
        deudaTarjeta: resultado.tarjeta.total,
        presupuesto: plan.gastoEstimado,
        gastado: resultado.gastado,
        disponible: resultado.teQueda,
        teSobra: resultado.teSobraria,
        ahorro: resultado.ahorroDelMes,
        ahorroEsReal: resultado.ahorroEsReal,
        ahorroAcumulado: sumar([acumulado]),
      };
    });
    // El negativo que pasó al mes siguiente ya se resta allí: en el total cuenta una sola vez.
    const deudaTrasladada = sumar(
      meses.slice(1).map(({ resultado }, i) => Math.min(resultado.deudaAnterior, deudaQueDeja(meses[i].resultado))),
    );
    const total = (campo: keyof Resumen["total"]) => sumar(columnas.map((c) => c[campo]));
    return {
      columnas,
      total: {
        ingresos: total("ingresos"),
        pagosFijosYExtras: total("pagosFijosYExtras"),
        presupuesto: total("presupuesto"),
        gastado: total("gastado"),
        disponible: total("disponible"),
        teSobra: sumar([total("teSobra"), deudaTrasladada]),
        ahorro: total("ahorro"),
      },
      porCategoria,
      totalMovimientos: porCategoria.reduce((n, c) => n + c.cantidad, 0),
    };
  }
}
