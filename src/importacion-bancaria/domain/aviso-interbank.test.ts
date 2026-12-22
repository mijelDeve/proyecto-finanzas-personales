import { describe, expect, it } from "vitest";
import { analizarAviso, separarAvisos } from "./aviso-interbank";

describe("analizarAviso", () => {
  it("lee un consumo con tarjeta", () => {
    const r = analizarAviso(`Hola Miguel, realizaste un consumo con tu Tarjeta Interbank Visa Clásica
Comercio: UBER *TRIP
Monto: S/ 6.50
Fecha: 20/12/2026 Hora: 12:15`);
    expect(r).toEqual({
      estado: "reconocido",
      aviso: { tipo: "Consumo", comercio: "UBER *TRIP", monto: 6.5, moneda: "PEN", fecha: "2026-12-20", hora: "12:15" },
    });
  });

  it("lee un consumo en una sola línea y en dólares", () => {
    const r = analizarAviso("Realizaste un consumo de US$ 12.99 en SPOTIFY el 05/12/2026 a las 08:03 p. m. con tu tarjeta");
    expect(r.estado).toBe("reconocido");
    if (r.estado === "reconocido") {
      expect(r.aviso).toMatchObject({ comercio: "SPOTIFY", monto: 12.99, moneda: "USD", hora: "20:03" });
    }
  });

  it("lee una constancia de Pago Plin TC", () => {
    const r = analizarAviso(`Constancia de Pago Plin TC
Destinatario: Ana Torres
Destino: Interbank
Monto: S/ 1,250.00
Fecha y hora: 18 de diciembre de 2026 - 09:41`);
    expect(r).toMatchObject({ estado: "reconocido", aviso: { tipo: "Plin con tarjeta", comercio: "Ana Torres", monto: 1250, fecha: "2026-12-18" } });
  });

  it("ignora el pago de la tarjeta y promociones", () => {
    expect(analizarAviso("Constancia de pago de tu tarjeta por S/ 500.00").estado).toBe("ignorado");
    expect(analizarAviso("¡Promoción! 20% de descuento").estado).toBe("ignorado");
  });

  it("separa varios avisos", () => {
    expect(separarAvisos("a\n---\nb\n\n\nc")).toEqual(["a", "b", "c"]);
  });
});
