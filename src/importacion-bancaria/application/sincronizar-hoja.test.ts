import { describe, expect, it } from "vitest";
import type { DatosMovimiento, Movimiento } from "@/movimientos/domain/movimiento";
import type { MovimientoRepository } from "@/movimientos/domain/movimiento-repository";
import { claveDeDuplicado } from "@/movimientos/domain/movimiento";
import type { CeldaHoja, SincronizacionHoja } from "../domain/hoja";
import type { RegistroDeHoja } from "../domain/puertos";
import { ImportarArchivoCsv } from "./importar-archivo-csv";
import { ImportarMovimientos } from "./importar-movimientos";
import { SincronizarHoja } from "./sincronizar-hoja";

const ENCABEZADO = ["Fecha", "Hora", "Tipo", "Comercio / destinatario", "Categoría", "Monto (S/)", "Cuenta para mi presupuesto", "Nota"];

function armar(filas: () => Promise<CeldaHoja[][]>, existentes: Array<Pick<Movimiento, "fecha" | "hora" | "monto">> = []) {
  const guardados: DatosMovimiento[] = [];
  const vueltas: Array<Omit<SincronizacionHoja, "inicio" | "fin">> = [];
  const repo = {
    clavesExistentes: async () => new Set([...existentes, ...guardados].map(claveDeDuplicado)),
    crearVarios: async (d: DatosMovimiento[]) => { guardados.push(...d); return d.map((x, i) => ({ ...x, id: String(i) })); },
  } as unknown as MovimientoRepository;
  const registro: RegistroDeHoja = {
    ultimas: async () => [], iniciar: async () => 1, terminar: async (_id, d) => { vueltas.push(d); }, conBloqueo: (t) => t(),
  };
  const contexto = { contextoPara: async () => ({ pasajesEstimados: true, pagosFijos: [] }) };
  const caso = new SincronizarHoja({ leerFilas: filas }, registro, new ImportarArchivoCsv(new ImportarMovimientos(repo, contexto, "hoja")));
  return { caso, guardados, vueltas };
}

describe("SincronizarHoja", () => {
  it("agrega solo lo que falta, respeta el Sí/No de la hoja y anota las filas con problema", async () => {
    const { caso, guardados, vueltas } = armar(async () => [
      ENCABEZADO,
      [46376, "12:15", "Consumo", "Uber", "Transporte", 6.5, "Sí"],
      [46377, "09:00", "Consumo", "Metropolitano", "Transporte", 3.2, "Sí", "lo marqué yo"],
      [46361, "20:20", "Pago de tarjeta", "Pago en dólares", "Pago de deuda", "", "No"],
    ], [{ fecha: "2026-12-20", hora: "12:15", monto: 6.5 }]);
    const r = await caso.ejecutar();
    expect(r).toMatchObject({ estado: "listo", agregadas: 1, repetidas: 1 });
    expect(guardados).toHaveLength(1);
    expect(guardados[0]).toMatchObject({ comercio: "Metropolitano", cuentaParaPresupuesto: true, origen: "hoja" });
    expect(vueltas[0].conError).toEqual([{ linea: 4, comercio: expect.any(String), motivo: expect.stringMatching(/monto/i) }]);
    expect(vueltas[0].nuevas).toEqual([{ fecha: "2026-12-21", hora: "09:00", comercio: "Metropolitano", monto: 3.2 }]);
  });

  it("si Google falla, deja el error en la bitácora", async () => {
    const { caso, vueltas } = armar(async () => { throw new Error("La cuenta de servicio no puede abrir la hoja"); });
    await expect(caso.ejecutar()).rejects.toThrow("no puede abrir");
    expect(vueltas[0].error).toContain("no puede abrir");
  });
});
