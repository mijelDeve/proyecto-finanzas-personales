import { redondear } from "@/shared/domain/dinero";
import type { Pendiente, TipoPendiente } from "../domain/pendiente";
import { PlanInvalido } from "../domain/plan-mensual";
import type { PendienteRepository } from "../domain/plan-mensual-repository";

export class GestionarPendientes {
  constructor(private readonly repositorio: PendienteRepository, private readonly generarId: () => string) {}

  listar(mesId: string): Promise<Pendiente[]> {
    return this.repositorio.listarPorMes(mesId);
  }

  async agregar(datos: { mesId: string; descripcion: string; monto: number; tipo: TipoPendiente }): Promise<Pendiente> {
    const descripcion = datos.descripcion.trim();
    if (!descripcion) throw new PlanInvalido("Escribe qué está pendiente.");
    if (!Number.isFinite(datos.monto) || datos.monto < 0) throw new PlanInvalido("El monto no es válido.");
    const pendiente: Pendiente = { id: this.generarId(), ...datos, descripcion, monto: redondear(datos.monto), hecho: false };
    await this.repositorio.crear(pendiente);
    return pendiente;
  }

  marcar(id: string, hecho: boolean): Promise<void> {
    return this.repositorio.marcar(id, hecho);
  }

  eliminar(id: string): Promise<void> {
    return this.repositorio.eliminar(id);
  }
}
