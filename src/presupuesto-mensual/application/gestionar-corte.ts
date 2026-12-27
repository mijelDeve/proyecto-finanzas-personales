import type { Reloj } from "@/shared/domain/reloj";
import { cortesPorMover, validarDiaDeCorte } from "../domain/corte-tarjeta";
import type { ConfiguracionTarjetaRepository, PlanMensualRepository } from "../domain/plan-mensual-repository";

export class ObtenerDiaDeCorte {
  constructor(private readonly configuracion: ConfiguracionTarjetaRepository) {}

  ejecutar(): Promise<number> {
    return this.configuracion.obtenerDiaDeCorte();
  }
}

/** Guarda el día y mueve el corte de los meses abiertos. Devuelve cuántos meses cambió. */
export class GuardarDiaDeCorte {
  constructor(
    private readonly configuracion: ConfiguracionTarjetaRepository,
    private readonly planes: PlanMensualRepository,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(dia: number): Promise<number> {
    const nuevo = validarDiaDeCorte(dia);
    const [anterior, planes] = await Promise.all([this.configuracion.obtenerDiaDeCorte(), this.planes.listar()]);
    if (anterior === nuevo) return 0;
    const cortes = cortesPorMover(planes, anterior, nuevo, this.reloj.hoy());
    await this.configuracion.guardarDiaDeCorte(nuevo, cortes);
    return cortes.length;
  }
}
