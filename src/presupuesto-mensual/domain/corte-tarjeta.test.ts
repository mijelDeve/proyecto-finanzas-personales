import { describe, expect, it } from "vitest";
import { cicloDeTarjeta, cortesPorMover, validarDiaDeCorte } from "./corte-tarjeta";
import type { PlanMensual } from "./plan-mensual";

const mes = (anio: number, n: number, fechaCorte: string | null, finPeriodo = ""): PlanMensual =>
  ({ id: `${anio}-${n}`, anio, mes: n, finPeriodo, tarjeta: { consumidoSegunBanco: 0, gastosDesde: null, fechaCorte } }) as unknown as PlanMensual;

describe("cicloDeTarjeta", () => {
  it("va del día siguiente al corte anterior hasta el corte del mes", () => {
    expect(cicloDeTarjeta(mes(2027, 1, "2027-01-26"), mes(2026, 12, "2026-12-24"), 26)).toEqual({ desde: "2026-12-25", hasta: "2027-01-26" });
  });

  it("usa el día configurado si no hay fecha ni mes anterior, y se ajusta a meses cortos", () => {
    expect(cicloDeTarjeta(mes(2027, 1, null), null, 10)).toEqual({ desde: "2026-12-11", hasta: "2027-01-10" });
    expect(cicloDeTarjeta(mes(2027, 2, null), null, 31)).toEqual({ desde: "2027-02-01", hasta: "2027-02-28" });
  });
});

describe("cambiar el día de corte", () => {
  it("mueve los meses abiertos y respeta los cerrados y los puestos a mano", () => {
    const planes = [
      mes(2026, 11, "2026-11-26", "2026-11-30"),
      mes(2026, 12, "2026-12-26", "2026-12-31"),
      mes(2027, 1, "2027-01-24", "2027-01-31"),
      mes(2027, 2, "2027-02-26", "2027-02-28"),
    ];
    expect(cortesPorMover(planes, 26, 31, "2026-12-27")).toEqual([
      { mesId: "2026-12", fechaCorte: "2026-12-31" },
      { mesId: "2027-2", fechaCorte: "2027-02-28" },
    ]);
  });

  it("solo acepta días del 1 al 31", () => {
    expect(validarDiaDeCorte(31)).toBe(31);
    for (const malo of [0, 32, 2.5, NaN]) expect(() => validarDiaDeCorte(malo)).toThrow("entre 1 y 31");
  });
});
