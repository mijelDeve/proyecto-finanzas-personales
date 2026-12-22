import { redondear, sumar } from "@/shared/domain/dinero";
import { diasEntre, sumarDias } from "@/shared/domain/fecha";
import type { Reloj } from "@/shared/domain/reloj";
import type { Movimiento } from "@/movimientos/domain/movimiento";
import type { ListarMovimientos } from "@/movimientos/application/gestionar-movimientos";
import type { MesCalculado } from "@/presupuesto-mensual/application/calcular-mes";
import type { ListarMeses, ObtenerMesActual } from "@/presupuesto-mensual/application/gestionar-meses";
import type { ObtenerPlanMudanza } from "@/plan-mudanza/application/gestionar-plan-mudanza";
import type { PlanDeAhorro } from "@/plan-mudanza/domain/plan-mudanza";

export type NivelAlerta = "atencion" | "info";

export interface Alerta {
  nivel: NivelAlerta;
  titulo: string;
  detalle?: string;
}

export interface Tablero {
  hoy: string;
  mes: MesCalculado | null;
  ultimos: Movimiento[];
  gastadoAyer: number;
  alertas: Alerta[];
  ahorro: PlanDeAhorro;
  mesVacio: boolean;
}

/** El "mensaje diario" (parte C) convertido en pantalla de inicio. */
export class ObtenerTablero {
  constructor(
    private readonly mesActual: ObtenerMesActual,
    private readonly listarMeses: ListarMeses,
    private readonly movimientos: ListarMovimientos,
    private readonly mudanza: ObtenerPlanMudanza,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(): Promise<Tablero> {
    const hoy = this.reloj.hoy();
    const ayer = sumarDias(hoy, -1);
    const [mes, meses, ultimos, delPeriodo, vistaMudanza] = await Promise.all([
      this.mesActual.ejecutar(),
      this.listarMeses.ejecutar(),
      this.movimientos.ejecutar({ limite: 6 }),
      this.movimientos.ejecutar({ desde: sumarDias(hoy, -45), hasta: hoy }),
      this.mudanza.ejecutar(),
    ]);

    const gastadoAyer = sumar(delPeriodo.filter((m) => m.fecha === ayer && m.cuentaParaPresupuesto).map((m) => m.monto));
    const alertas: Alerta[] = [];

    if (mes) {
      const { plan, resultado } = mes;
      const enPeriodo = delPeriodo.filter((m) => m.fecha >= plan.inicioPeriodo && m.fecha <= plan.finPeriodo);

      if (resultado.teQueda < 0) {
        alertas.push({ nivel: "atencion", titulo: `Te pasaste del gasto mensual por S/ ${(-resultado.teQueda).toFixed(2)}` });
      }
      if (resultado.puedesGastarPorDia > 0 && gastadoAyer > 2 * resultado.puedesGastarPorDia) {
        alertas.push({
          nivel: "atencion",
          titulo: `Ayer gastaste S/ ${gastadoAyer.toFixed(2)}`,
          detalle: `Es más del doble de lo que puedes por día (S/ ${resultado.puedesGastarPorDia.toFixed(2)}).`,
        });
      }
      if (plan.tarjeta.fechaCorte) {
        const faltan = diasEntre(hoy, plan.tarjeta.fechaCorte);
        if (faltan >= 0 && faltan <= 3) {
          alertas.push({
            nivel: "atencion",
            titulo: faltan === 0 ? "Hoy es el corte de la tarjeta" : `El corte de la tarjeta es en ${faltan} ${faltan === 1 ? "día" : "días"}`,
            detalle: `Total a la fecha: S/ ${resultado.tarjeta.total.toFixed(2)}.`,
          });
        }
      }
      const recientesFijos = enPeriodo.filter((m) => m.nota.startsWith("Pago fijo") && m.fecha >= sumarDias(hoy, -2));
      for (const m of recientesFijos) {
        alertas.push({ nivel: "info", titulo: `Apareció un pago fijo: ${m.comercio}`, detalle: `S/ ${m.monto.toFixed(2)} · ${m.nota}` });
      }
      const montosFijos = new Map(plan.pagosFijos.filter((p) => p.monto > 0).map((p) => [redondear(p.monto), p.concepto]));
      for (const m of enPeriodo) {
        const concepto = montosFijos.get(redondear(m.monto));
        if (concepto && m.cuentaParaPresupuesto && !m.nota.startsWith("Pago fijo")) {
          alertas.push({
            nivel: "info",
            titulo: `${m.comercio} coincide con "${concepto}"`,
            detalle: `S/ ${m.monto.toFixed(2)} el ${m.fecha.slice(8)}/${m.fecha.slice(5, 7)}. El comercio no lo confirma: quedó como "Sí". Revísalo.`,
          });
        }
      }
      const yape = plan.pagosFijos.find((p) => /yape/i.test(p.concepto));
      if (yape && yape.monto === 0) {
        alertas.push({ nivel: "info", titulo: "Falta la cuota del crédito Yape", detalle: `Llénala en ${plan.nombre}.` });
      }
      const indice = meses.findIndex((m) => m.plan.id === plan.id);
      const anterior = indice > 0 ? meses[indice - 1] : null;
      if (anterior && anterior.resultado.teSobraria < 0 && plan.deudaAnterior === 0) {
        alertas.push({
          nivel: "atencion",
          titulo: `${anterior.plan.nombre} terminó en negativo`,
          detalle: `Anota S/ ${(-anterior.resultado.teSobraria).toFixed(2)} como deuda del mes anterior.`,
        });
      }
    }

    return {
      hoy,
      mes,
      ultimos,
      gastadoAyer,
      alertas,
      ahorro: vistaMudanza.plan,
      mesVacio: !mes || (mes.plan.sueldo === 0 && mes.plan.gastoEstimado === 0),
    };
  }
}
