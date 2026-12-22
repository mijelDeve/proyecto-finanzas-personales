import { describe, expect, it } from "vitest";
import { leerCsvMovimientos } from "./archivo-csv";
import { filasHojaACsv, serialAFecha } from "./hoja";

const ENCABEZADO = ["Fecha", "Hora", "Tipo", "Comercio / destinatario", "Categoría", "Monto (S/)", "Cuenta para mi presupuesto", "Nota"];

describe("filasHojaACsv", () => {
  it("convierte fechas de serie de Sheets", () => {
    expect(serialAFecha(46327)).toBe("2026-11-01");
    expect(serialAFecha(46376)).toBe("2026-12-20");
  });

  it("produce un CSV que el importador lee con la misma numeración de filas que la hoja", () => {
    const csv = filasHojaACsv([
      ENCABEZADO,
      [46376, "12:15", "Consumo", "Uber", "Transporte", 6.5, "Sí"],
      [],
      [46377, 0.5, "Consumo", 'Tienda "La, Esquina"', "Otros", 10, "No", "con, coma"],
      [46361, "20:20", "Pago de tarjeta", "Pago parte en dólares (US$ 9.14)", "Pago de deuda", "", "No"],
    ]);
    const lectura = leerCsvMovimientos(csv);
    expect(lectura.errores).toEqual([]);
    expect(lectura.filas.map((f) => [f.linea, f.estado])).toEqual([[2, "valida"], [4, "valida"], [5, "error"]]);
    const [uber, tienda] = lectura.filas.flatMap((f) => (f.estado === "valida" ? [f.entrada] : []));
    expect(uber).toMatchObject({ fecha: "2026-12-20", hora: "12:15", comercio: "Uber", monto: 6.5, cuentaParaPresupuesto: true });
    expect(tienda).toMatchObject({ fecha: "2026-12-21", hora: "12:00", comercio: 'Tienda "La, Esquina"', cuentaParaPresupuesto: false, nota: "con, coma" });
  });
});
