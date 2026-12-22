import {
  validarMovimiento, MovimientoInvalido, type DatosMovimiento, type Movimiento,
} from "../domain/movimiento";
import type { FiltroMovimientos, MovimientoRepository } from "../domain/movimiento-repository";

export class RegistrarMovimiento {
  constructor(private readonly repositorio: MovimientoRepository) {}

  async ejecutar(datos: DatosMovimiento): Promise<Movimiento> {
    return this.repositorio.crear(validarMovimiento(datos));
  }
}

/** Corregir categoría, "Sí/No" o nota de un movimiento (rutina manual, sección 5). */
export class EditarMovimiento {
  constructor(private readonly repositorio: MovimientoRepository) {}

  async ejecutar(id: string, datos: DatosMovimiento): Promise<Movimiento> {
    const actual = await this.repositorio.buscarPorId(id);
    if (!actual) throw new MovimientoInvalido("El movimiento ya no existe.");
    const editado: Movimiento = { ...validarMovimiento({ ...datos, origen: actual.origen }), id };
    await this.repositorio.actualizar(editado);
    return editado;
  }
}

export class EliminarMovimiento {
  constructor(private readonly repositorio: MovimientoRepository) {}

  async ejecutar(id: string): Promise<void> {
    await this.repositorio.eliminar(id);
  }
}

export class ListarMovimientos {
  constructor(private readonly repositorio: MovimientoRepository) {}

  async ejecutar(filtro: FiltroMovimientos = {}): Promise<Movimiento[]> {
    return this.repositorio.listar(filtro);
  }
}
