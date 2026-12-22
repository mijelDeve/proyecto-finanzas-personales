import { describe, expect, it } from "vitest";
import { calcularEscenario, calcularPlanDeAhorro, SUPUESTOS_POR_DEFECTO, type SupuestosMudanza } from "./plan-mudanza";

const s: SupuestosMudanza = {
  ...SUPUESTOS_POR_DEFECTO,
  sueldoBruto: 4000, bonoMensual: 300, alquilerTotal: 2400, servicios: 300,
  comida: 800, pasajes: 150, telefono: 60, gym: 100,
  mesesGarantia: 1, mesesAdelanto: 1, costoMudanza: 300, mesesColchon: 1, companerosElegidos: 1,
};

describe("calcularEscenario", () => {
  it("con 1 amigo pagas la mitad", () => {
    const e = calcularEscenario(s, 1);
    expect(e.ingresoNeto).toBeCloseTo(4000 * (1 - 0.1137) + 300, 2);
    expect(e.vivienda).toBe(1350);
    expect(e.entrada.total).toBe(1200 + 1200 + 300);
  });

  it("con 2 amigos pagas un tercio", () => {
    expect(calcularEscenario(s, 2).vivienda).toBe(900);
  });
});

describe("calcularPlanDeAhorro", () => {
  it("divide lo que falta entre los meses que no han cerrado", () => {
    const plan = calcularPlanDeAhorro(s, [
      { nombre: "Nov", finPeriodo: "2026-11-30", ahorro: 1000, esReal: true, cerrado: true },
      { nombre: "Dic", finPeriodo: "2026-12-31", ahorro: 900, esReal: false, cerrado: false },
      { nombre: "Ene", finPeriodo: "2027-01-31", ahorro: 900, esReal: false, cerrado: false },
      { nombre: "Feb", finPeriodo: "2027-02-28", ahorro: 900, esReal: false, cerrado: false },
      { nombre: "Mar", finPeriodo: "2027-03-31", ahorro: 900, esReal: false, cerrado: false },
    ]);
    const meta = 2700 + calcularEscenario(s, 1).totalMes;
    expect(plan.meta).toBe(meta);
    expect(plan.filas).toHaveLength(4);
    expect(plan.yaTienes).toBe(1000);
    expect(plan.ahorroMinimoMensual).toBeCloseTo((meta - 1000) / 3, 2);
    expect(plan.totalAlFinal).toBe(3700);
    expect(plan.llegas).toBe(3700 >= meta);
  });
});
