import "server-only";
import { randomUUID } from "node:crypto";
import { hoyEnLima } from "@/shared/domain/fecha";
import type { Reloj } from "@/shared/domain/reloj";
import { obtenerPool } from "./postgres";

import { PostgresMovimientoRepository } from "@/movimientos/infrastructure/postgres-movimiento-repository";
import {
  EditarMovimiento, EliminarMovimiento, ListarMovimientos, RegistrarMovimiento,
} from "@/movimientos/application/gestionar-movimientos";
import {
  PostgresPendienteRepository, PostgresPlanMensualRepository,
} from "@/presupuesto-mensual/infrastructure/postgres-plan-mensual-repository";
import { GastosDesdeMovimientos } from "@/presupuesto-mensual/infrastructure/gastos-desde-movimientos";
import { CalcularMes } from "@/presupuesto-mensual/application/calcular-mes";
import {
  CrearMesSiguiente, GuardarPlan, ListarMeses, ObtenerMes, ObtenerMesActual,
} from "@/presupuesto-mensual/application/gestionar-meses";
import { GestionarPendientes } from "@/presupuesto-mensual/application/gestionar-pendientes";
import { ContextoDesdePlan } from "@/importacion-bancaria/infrastructure/contexto-desde-plan";
import {
  ImportarAvisosDeTexto, ImportarMovimientos,
} from "@/importacion-bancaria/application/importar-movimientos";
import { ImportarArchivoCsv } from "@/importacion-bancaria/application/importar-archivo-csv";
import type { OrigenMovimiento } from "@/movimientos/domain/movimiento";
import { PostgresSupuestosMudanzaRepository } from "@/plan-mudanza/infrastructure/postgres-supuestos-repository";
import { AhorrosDesdeMeses } from "@/plan-mudanza/infrastructure/ahorros-desde-meses";
import { GuardarSupuestosMudanza, ObtenerPlanMudanza } from "@/plan-mudanza/application/gestionar-plan-mudanza";
import { ConstruirResumen } from "@/resumen/application/construir-resumen";
import { CategoriasDesdeMovimientos } from "@/resumen/infrastructure/categorias-desde-movimientos";
import { ObtenerTablero } from "@/tablero/application/obtener-tablero";

/**
 * Raíz de composición: el único lugar que conoce a la vez los casos de uso y los
 * adaptadores concretos (Postgres). Las páginas y acciones piden casos de uso aquí.
 */
export function contenedor() {
  const pool = obtenerPool();
  const reloj: Reloj = { hoy: () => hoyEnLima() };

  const movimientos = new PostgresMovimientoRepository(pool);
  const planes = new PostgresPlanMensualRepository(pool);
  const pendientes = new PostgresPendienteRepository(pool);
  const supuestos = new PostgresSupuestosMudanzaRepository(pool);

  const calcularMes = new CalcularMes(new GastosDesdeMovimientos(movimientos), reloj);
  const listarMeses = new ListarMeses(planes, calcularMes);
  const listarMovimientos = new ListarMovimientos(movimientos);
  const obtenerMesActual = new ObtenerMesActual(planes, calcularMes, reloj);
  const obtenerPlanMudanza = new ObtenerPlanMudanza(supuestos, new AhorrosDesdeMeses(listarMeses));
  const importar = (origen: OrigenMovimiento) =>
    new ImportarMovimientos(movimientos, new ContextoDesdePlan(planes), origen);

  return {
    reloj,
    registrarMovimiento: new RegistrarMovimiento(movimientos),
    editarMovimiento: new EditarMovimiento(movimientos),
    eliminarMovimiento: new EliminarMovimiento(movimientos),
    listarMovimientos,
    importarMovimientos: importar,
    importarAvisos: () => new ImportarAvisosDeTexto(importar("interbank")),
    importarCsv: () => new ImportarArchivoCsv(importar("csv")),
    listarMeses,
    obtenerMes: new ObtenerMes(planes, calcularMes),
    obtenerMesActual,
    guardarPlan: new GuardarPlan(planes),
    crearMesSiguiente: new CrearMesSiguiente(planes, calcularMes, randomUUID),
    pendientes: new GestionarPendientes(pendientes, randomUUID),
    obtenerPlanMudanza,
    guardarSupuestosMudanza: new GuardarSupuestosMudanza(supuestos),
    construirResumen: new ConstruirResumen(listarMeses, new CategoriasDesdeMovimientos(movimientos)),
    obtenerTablero: new ObtenerTablero(obtenerMesActual, listarMeses, listarMovimientos, obtenerPlanMudanza, reloj),
  };
}
