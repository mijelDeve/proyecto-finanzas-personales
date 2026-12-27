import { describe, expect, it } from "vitest";
import { calcularMeses, calcularPlan, crearPlanSiguiente, estadoDelMes, type PlanMensual } from "./plan-mensual";

const plan: PlanMensual = {
  id: "dic", slug: "diciembre-2026", nombre: "Diciembre 2026", anio: 2026, mes: 12,
  inicioPeriodo: "2026-12-01", finPeriodo: "2026-12-31",
  sueldo: 3000, otrosIngresos: 1054,
  pagosFijos: [
    { id: "1", concepto: "Casa", monto: 500, enTarjeta: false, palabrasClave: [] },
    { id: "2", concepto: "Apple", monto: 20, enTarjeta: true, palabrasClave: [] },
  ],
  pasajesCostoDia: 7, pasajesDias: 20,
  deudaAnterior: 100, gastoEstimado: 1000, gastosExtra: 200,
  tarjeta: { consumidoSegunBanco: 800, gastosDesde: "2026-12-17", fechaCorte: "2026-12-26" },
  ahorroReal: null, notas: "",
};

describe("calcularPlan (plantilla Diciembre)", () => {
  it("aplica las fórmulas de las filas 7 a 40", () => {
    const r = calcularPlan(plan, { gastado: 600, gastosNuevosTarjeta: 150, gastosDelCiclo: 999, deudaArrastrada: 70 }, "2026-12-21");
    expect(r.totalIngresos).toBe(4054); // B7
    expect(r.pasajesDelMes).toBe(140); // B19
    expect(r.totalPagosFijos).toBe(660); // B20
    expect(r.gastoMensualAplicado).toBe(1000); // MAX(B24,B37)
    expect(r.teSobraria).toBe(4054 - 660 - 100 - 1000 - 200); // B32
    expect(r.teQueda).toBe(400); // B38
    expect(r.diasQueFaltan).toBe(11); // 21 → 31 inclusive
    expect(r.puedesGastarPorDia).toBeCloseTo(36.36, 2);
    expect(r.tarjeta.total).toBe(950);
    expect(r.estado).toBe("En curso");
  });

  it("usa lo gastado cuando supera lo estimado y no da días negativos al cerrar", () => {
    const r = calcularPlan(plan, { gastado: 1300, gastosNuevosTarjeta: 0, gastosDelCiclo: 0, deudaArrastrada: 0 }, "2027-01-05");
    expect(r.gastoMensualAplicado).toBe(1300);
    expect(r.teQueda).toBe(-300);
    expect(r.diasQueFaltan).toBe(0);
    expect(r.puedesGastarPorDia).toBe(0);
    expect(r.estado).toBe("Cerrado");
  });

  it("si el periodo no empezó, cuenta los días desde el inicio", () => {
    const r = calcularPlan(plan, { gastado: 0, gastosNuevosTarjeta: 0, gastosDelCiclo: 0, deudaArrastrada: 0 }, "2026-11-20");
    expect(r.diasQueFaltan).toBe(31);
    expect(estadoDelMes(plan, "2026-11-20")).toBe("Estimado");
  });
});

describe("crearPlanSiguiente", () => {
  it("corre el periodo, deja la deuda en automático y reinicia la tarjeta", () => {
    let n = 0;
    const siguiente = crearPlanSiguiente(plan, 26, () => `id-${++n}`);
    expect(siguiente.slug).toBe("enero-2027");
    expect(siguiente.anio).toBe(2027);
    expect(siguiente.mes).toBe(1);
    expect(siguiente.inicioPeriodo).toBe("2027-01-01");
    expect(siguiente.finPeriodo).toBe("2027-01-31");
    expect(siguiente.deudaAnterior).toBeNull();
    expect(siguiente.tarjeta).toEqual({ consumidoSegunBanco: 0, gastosDesde: null, fechaCorte: "2027-01-26" });
    expect(siguiente.pagosFijos.map((p) => p.concepto)).toEqual(["Casa", "Apple"]);
  });

  it("enero → febrero termina el último día de febrero", () => {
    const enero = crearPlanSiguiente(plan, 31, () => "x");
    const febrero = crearPlanSiguiente(enero, 31, () => "y");
    expect(febrero.finPeriodo).toBe("2027-02-28");
    expect(febrero.tarjeta.fechaCorte).toBe("2027-02-28");
  });
});

describe("deuda por mes", () => {
  const gastos = { gastado: 0, gastosNuevosTarjeta: 0, gastosDelCiclo: 0 };
  const mes = (cambio: Partial<PlanMensual>): PlanMensual => ({
    ...plan, sueldo: 1000, otrosIngresos: 0, pagosFijos: [], pasajesCostoDia: 0, deudaAnterior: null, gastosExtra: 0, ...cambio,
  });

  it("el negativo pasa solo al mes siguiente y se encadena", () => {
    const r = calcularMeses([
      { plan: mes({ gastoEstimado: 1200 }), gastos },
      { plan: mes({ gastoEstimado: 900 }), gastos },
      { plan: mes({ gastoEstimado: 500 }), gastos },
    ], "2026-12-21");
    expect(r.map((x) => x.deudaAnterior)).toEqual([0, 200, 100]);
    expect(r.map((x) => x.teSobraria)).toEqual([-200, -100, 400]);
    // 3000 de ingresos − 2600 de gastos: el negativo no se resta dos veces.
    expect(r.reduce((t, x) => t + x.ahorroDelMes, 0)).toBe(400);
  });

  it("lo que escribes a mano manda, incluso 0", () => {
    const r = calcularMeses([
      { plan: mes({ gastoEstimado: 1200 }), gastos },
      { plan: mes({ gastoEstimado: 900, deudaAnterior: 0 }), gastos },
    ], "2026-12-21");
    expect(r[1].deudaAnterior).toBe(0);
    expect(r[1].deudaEsManual).toBe(true);
    expect(r.map((x) => x.ahorroDelMes)).toEqual([-200, 100]);
  });

  it("no cambia la plata real que anotaste", () => {
    const r = calcularMeses([
      { plan: mes({ gastoEstimado: 1200, ahorroReal: 430 }), gastos },
      { plan: mes({ gastoEstimado: 900 }), gastos },
    ], "2026-12-21");
    expect(r[0].ahorroDelMes).toBe(430);
    expect(r[1].deudaAnterior).toBe(200);
  });

  it("sin datos del banco, la tarjeta sale del ciclo y no baja lo que te sobraría", () => {
    const vacia = { consumidoSegunBanco: 0, gastosDesde: null, fechaCorte: null };
    const datos = { ...gastos, gastosDelCiclo: 350, deudaArrastrada: 0 };
    const r = calcularPlan(mes({ gastoEstimado: 500, tarjeta: vacia }), datos, "2026-12-21");
    expect(r.tarjeta).toEqual({ consumido: 0, gastosNuevos: 350, total: 350, esAutomatica: true });
    expect(r.teSobraria).toBe(500);
    expect(r.efectivoTrasPagos).toBe(650);
    const conBanco = calcularPlan(mes({ tarjeta: { ...vacia, consumidoSegunBanco: 800 } }), datos, "2026-12-21");
    expect(conBanco.tarjeta.total).toBe(800);
  });
});
