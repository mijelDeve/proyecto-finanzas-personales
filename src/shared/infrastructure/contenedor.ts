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
import { PostgresConfiguracionTarjetaRepository } from "@/presupuesto-mensual/infrastructure/postgres-configuracion-tarjeta-repository";
import { GastosDesdeMovimientos } from "@/presupuesto-mensual/infrastructure/gastos-desde-movimientos";
import { CalcularMeses } from "@/presupuesto-mensual/application/calcular-mes";
import { GuardarDiaDeCorte, ObtenerDiaDeCorte } from "@/presupuesto-mensual/application/gestionar-corte";
import {
  CrearMesSiguiente, GuardarPlan, ListarMeses, ObtenerMesActual,
} from "@/presupuesto-mensual/application/gestionar-meses";
import { GestionarPendientes } from "@/presupuesto-mensual/application/gestionar-pendientes";
import { ContextoDesdePlan } from "@/importacion-bancaria/infrastructure/contexto-desde-plan";
import {
  ImportarAvisosDeTexto, ImportarMovimientos,
} from "@/importacion-bancaria/application/importar-movimientos";
import { ImportarArchivoCsv } from "@/importacion-bancaria/application/importar-archivo-csv";
import { SincronizarCorreo } from "@/importacion-bancaria/application/sincronizar-correo";
import { SincronizarHoja } from "@/importacion-bancaria/application/sincronizar-hoja";
import { AccesoCuentaDeServicio, credencialesDeEntorno } from "@/importacion-bancaria/infrastructure/google/cuenta-servicio";
import { LectorHojaGoogle } from "@/importacion-bancaria/infrastructure/google/lector-hoja-google";
import { PostgresRegistroDeHoja } from "@/importacion-bancaria/infrastructure/postgres-hoja";
import { BuzonGmail } from "@/importacion-bancaria/infrastructure/gmail/buzon-gmail";
import { ConexionGmail } from "@/importacion-bancaria/infrastructure/gmail/conexion-gmail";
import { PostgresConexionCorreo, PostgresRegistroDeCorreos } from "@/importacion-bancaria/infrastructure/postgres-correo";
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

  const configuracionTarjeta = new PostgresConfiguracionTarjetaRepository(pool);

  const calcularMeses = new CalcularMeses(new GastosDesdeMovimientos(movimientos), configuracionTarjeta, reloj);
  const listarMeses = new ListarMeses(planes, calcularMeses);
  const listarMovimientos = new ListarMovimientos(movimientos);
  const obtenerPlanMudanza = new ObtenerPlanMudanza(supuestos, new AhorrosDesdeMeses(listarMeses));
  const importar = (origen: OrigenMovimiento) =>
    new ImportarMovimientos(movimientos, new ContextoDesdePlan(planes), origen);
  const conexionGmail = new ConexionGmail(new PostgresConexionCorreo(pool));
  const registroCorreos = new PostgresRegistroDeCorreos(pool);
  const registroHoja = new PostgresRegistroDeHoja(pool);
  const credencialesHoja = credencialesDeEntorno();
  const accesoHoja = credencialesHoja
    ? new AccesoCuentaDeServicio(credencialesHoja, "https://www.googleapis.com/auth/spreadsheets.readonly")
    : null;
  const hoja = {
    id: process.env.HOJA_ID?.trim() || null,
    pestana: process.env.HOJA_PESTANA?.trim() || "Movimientos",
    emailCuenta: accesoHoja?.email ?? null,
    configurada: Boolean(accesoHoja && process.env.HOJA_ID?.trim()),
    credencialesInvalidas: Boolean(process.env.HOJA_CREDENCIALES_B64?.trim()) && !accesoHoja,
  };

  return {
    reloj,
    registrarMovimiento: new RegistrarMovimiento(movimientos),
    editarMovimiento: new EditarMovimiento(movimientos),
    eliminarMovimiento: new EliminarMovimiento(movimientos),
    listarMovimientos,
    importarMovimientos: importar,
    importarAvisos: () => new ImportarAvisosDeTexto(importar("interbank")),
    importarCsv: () => new ImportarArchivoCsv(importar("csv")),
    conexionGmail,
    registroCorreos,
    hoja,
    registroHoja,
    /** null si falta HOJA_ID o HOJA_CREDENCIALES_B64. */
    sincronizarHoja: () =>
      hoja.configurada && accesoHoja
        ? new SincronizarHoja(new LectorHojaGoogle(hoja.id!, hoja.pestana, accesoHoja.obtener), registroHoja, new ImportarArchivoCsv(importar("hoja")))
        : null,
    sincronizarCorreo: () => new SincronizarCorreo(new BuzonGmail(conexionGmail.obtenerAcceso), registroCorreos, importar("interbank")),
    listarMeses,
    obtenerMesActual: new ObtenerMesActual(listarMeses, reloj),
    guardarPlan: new GuardarPlan(planes),
    crearMesSiguiente: new CrearMesSiguiente(planes, configuracionTarjeta, randomUUID),
    obtenerDiaDeCorte: new ObtenerDiaDeCorte(configuracionTarjeta),
    guardarDiaDeCorte: new GuardarDiaDeCorte(configuracionTarjeta, planes, reloj),
    pendientes: new GestionarPendientes(pendientes, randomUUID),
    obtenerPlanMudanza,
    guardarSupuestosMudanza: new GuardarSupuestosMudanza(supuestos),
    construirResumen: new ConstruirResumen(listarMeses, new CategoriasDesdeMovimientos(movimientos)),
    obtenerTablero: new ObtenerTablero(listarMeses, listarMovimientos, obtenerPlanMudanza, reloj),
  };
}
