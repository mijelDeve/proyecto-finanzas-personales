import { describe, expect, it } from "vitest";
import { categorizar } from "./categoria";
import { claveDeDuplicado, normalizarHora, validarMovimiento } from "./movimiento";
import { decidirPresupuesto, type ContextoPresupuesto } from "./regla-presupuesto";

const contexto: ContextoPresupuesto = {
  pasajesEstimados: true,
  pagosFijos: [
    { concepto: "Teléfono", monto: 59.9, palabrasClave: ["claro"] },
    { concepto: "Gym", monto: 120, palabrasClave: ["smart fit"] },
  ],
};

describe("categorizar", () => {
  it.each([
    ["UBER *TRIP", "Consumo", "Transporte"],
    ["TAMBO+ LARCO", "Consumo", "Tiendas de conveniencia"],
    ["PLAZA VEA SURCO", "Consumo", "Supermercado"],
    ["INKAFARMA 123", "Consumo", "Salud y farmacia"],
    ["APPLE.COM/BILL", "Consumo", "Suscripciones"],
    ["ASTURIAS BUSINESS SAC", "Consumo", "Alojamiento"],
    ["RAPPI PERU", "Consumo", "Comida"],
    ["Juan Pérez", "Plin con tarjeta", "Transferencias a personas"],
    ["GRIFO PRIMAX", "Consumo", "Otros"],
    ["METROPOLITANO", "Consumo", "Otros"],
  ] as const)("%s → %s", (comercio, tipo, esperada) => {
    expect(categorizar(comercio, tipo)).toBe(esperada);
  });
});

describe("decidirPresupuesto (columna G)", () => {
  it("marca No cuando el comercio confirma el pago fijo", () => {
    const d = decidirPresupuesto("CLARO PERU", 59.9, "Consumo", contexto);
    expect(d).toMatchObject({ cuentaParaPresupuesto: false, nota: "Pago fijo: teléfono", esPagoFijo: true });
  });

  it("si solo coincide el monto queda Sí y avisa", () => {
    const d = decidirPresupuesto("TIENDA X", 120, "Consumo", contexto);
    expect(d.cuentaParaPresupuesto).toBe(true);
    expect(d.alerta).toContain("Gym");
  });

  it("bus con pasajes estimados → No; Uber → Sí", () => {
    expect(decidirPresupuesto("METROPOLITANO", 3.2, "Consumo", contexto)).toMatchObject({
      cuentaParaPresupuesto: false, nota: "Pasajes (ya está en el estimado)",
    });
    expect(decidirPresupuesto("UBER", 3.2, "Consumo", contexto).cuentaParaPresupuesto).toBe(true);
  });
});

describe("validarMovimiento", () => {
  const base = {
    fecha: "2026-12-20", hora: "'2:15 p. m.", tipo: "Devolución" as const, comercio: "  Uber  ",
    categoria: "Transporte" as const, monto: 6.5, cuentaParaPresupuesto: true, nota: "", origen: "manual" as const,
  };

  it("normaliza hora y deja la devolución en negativo", () => {
    const m = validarMovimiento(base);
    expect(m.hora).toBe("14:15");
    expect(m.monto).toBe(-6.5);
    expect(m.comercio).toBe("Uber");
  });

  it("rechaza fechas y horas inválidas", () => {
    expect(() => validarMovimiento({ ...base, fecha: "2026-02-30" })).toThrow();
    expect(() => normalizarHora("25:00")).toThrow();
  });

  it("la clave de duplicado es fecha|hora|monto", () => {
    expect(claveDeDuplicado({ fecha: "2026-12-20", hora: "12:15", monto: 6.5 })).toBe("2026-12-20|12:15|6.50");
  });
});
