import { describe, expect, it } from "vitest";
import type { DatosMovimiento, Movimiento } from "@/movimientos/domain/movimiento";
import type { MovimientoRepository } from "@/movimientos/domain/movimiento-repository";
import { claveDeDuplicado } from "@/movimientos/domain/movimiento";
import { ImportarMovimientos } from "./importar-movimientos";
import { ImportarArchivoCsv } from "./importar-archivo-csv";

function repositorioEnMemoria(iniciales: Array<Pick<Movimiento, "fecha" | "hora" | "monto">> = []) {
  const guardados: DatosMovimiento[] = [];
  const repo = {
    clavesExistentes: async () => new Set(iniciales.map(claveDeDuplicado)),
    crearVarios: async (datos: DatosMovimiento[]) => {
      guardados.push(...datos);
      return datos.map((d, i) => ({ ...d, id: String(i) }));
    },
  } as unknown as MovimientoRepository;
  return { repo, guardados };
}

const contextoConPagoFijo = {
  contextoPara: async () => ({ pasajesEstimados: true, pagosFijos: [{ concepto: "Teléfono", monto: 59.9, palabrasClave: ["claro"] }] }),
};

const CSV = `fecha,hora,tipo,comercio,categoria,monto,cuenta_presupuesto,nota
2026-12-19,19:05,Consumo,Claro Peru,Servicios,59.90,Sí,lo pagué yo
2026-12-20,12:15,Consumo,Uber,Transporte,6.50,Sí,
2026-12-21,,Consumo,Metropolitano,,3.20,,
2026-12-21,10:00,Consumo,Sin monto,,,Sí,`;

describe("ImportarArchivoCsv", () => {
  it("la revisión no escribe y clasifica cada fila", async () => {
    const { repo, guardados } = repositorioEnMemoria([{ fecha: "2026-12-20", hora: "12:15", monto: 6.5 }]);
    const r = await new ImportarArchivoCsv(new ImportarMovimientos(repo, contextoConPagoFijo, "csv")).revisar(CSV);
    expect(guardados).toHaveLength(0);
    expect(r.filas.map((f) => f.estado)).toEqual(["nueva", "repetida", "nueva", "error"]);
    expect([r.nuevas, r.repetidas, r.conError, r.agregadas]).toEqual([2, 1, 1, 0]);
  });

  it("al confirmar respeta tu Sí/No y nota; si faltan, usa la regla automática", async () => {
    const { repo, guardados } = repositorioEnMemoria();
    const r = await new ImportarArchivoCsv(new ImportarMovimientos(repo, contextoConPagoFijo, "csv")).confirmar(CSV);
    expect(r.agregadas).toBe(3);
    const claro = guardados.find((g) => g.comercio === "Claro Peru")!;
    expect(claro).toMatchObject({ cuentaParaPresupuesto: true, nota: "lo pagué yo", origen: "csv" });
    const bus = guardados.find((g) => g.comercio === "Metropolitano")!;
    expect(bus).toMatchObject({ hora: "00:00", cuentaParaPresupuesto: false, nota: "Pasajes (ya está en el estimado)" });
  });
});
