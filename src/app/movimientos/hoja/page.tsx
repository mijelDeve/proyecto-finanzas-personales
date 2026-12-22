import Link from "next/link";
import type { Metadata } from "next";
import { ChevronLeft, CircleAlert, CircleCheck, ExternalLink } from "lucide-react";
import { contenedor } from "@/shared/infrastructure/contenedor";
import { Encabezado } from "@/shared/ui/encabezado";
import { formatearSoles } from "@/shared/domain/formato";
import { LeerHojaAhora } from "@/importacion-bancaria/ui/leer-hoja";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Hoja de Google" };

const fechaHora = new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const fechaCorta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export default async function PaginaHoja() {
  const c = contenedor();
  const { hoja } = c;
  const [ultimas, conNovedades] = await Promise.all([c.registroHoja.ultimas(1), c.registroHoja.conNovedades(5)]);
  const ultima = ultimas[0];
  const cada = Number(process.env.SINCRONIZAR_CADA_MIN || 15);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/movimientos/importar" className="mt-4 inline-flex items-center gap-1 text-[14px] font-medium text-tinta-2">
        <ChevronLeft size={16} aria-hidden /> Importar
      </Link>
      <Encabezado titulo="Hoja de Google" subtitulo={`Trae lo nuevo de la pestaña “${hoja.pestana}” cada ${cada} min.`} />

      {!hoja.configurada ? (
        <div className="panel space-y-2 p-4 text-[14px] leading-relaxed">
          <p className="font-semibold">Falta configurar el servidor</p>
          <ul className="list-disc space-y-1 pl-5 text-tinta-2">
            {!hoja.id && <li>Agrega <code>HOJA_ID</code> en el <code>.env</code> (el código largo de la URL de la hoja).</li>}
            {hoja.credencialesInvalidas
              ? <li><code>HOJA_CREDENCIALES_B64</code> no es una clave JSON válida en base64.</li>
              : !hoja.emailCuenta && <li>Agrega <code>HOJA_CREDENCIALES_B64</code>: la clave JSON de la cuenta de servicio en base64.</li>}
            <li>Reinicia con <code>docker compose up -d</code>. Los pasos están en <code>docs/hoja.md</code>.</li>
          </ul>
        </div>
      ) : (
        <section className="panel space-y-4 p-4 md:p-5">
          <div className="flex items-start gap-3">
            {ultima?.error ? <CircleAlert size={22} className="text-mal" aria-hidden /> : <CircleCheck size={22} className="text-bien" aria-hidden />}
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold">
                {ultima ? (ultima.error ? "La última lectura falló" : "Conectada") : "Lista para la primera lectura"}
              </p>
              <p className="text-[13px] text-tinta-2">
                Solo lectura
                {ultima ? ` · última lectura ${fechaHora.format(ultima.inicio)}` : ""}
                {ultima && !ultima.error ? ` · ${ultima.filas} filas en la hoja` : ""}
              </p>
            </div>
            <a href={`https://docs.google.com/spreadsheets/d/${hoja.id}/edit`} target="_blank" rel="noopener noreferrer" className="boton boton-suave boton-chico shrink-0">
              <ExternalLink size={14} aria-hidden /> Abrir
            </a>
          </div>
          {ultima?.error && <p role="alert" className="rounded-xl bg-mal-suave px-3.5 py-2.5 text-[14px] text-mal">{ultima.error}</p>}
          <LeerHojaAhora />
          <p className="text-[12.5px] leading-snug text-tinta-3 break-all">
            Lee con la cuenta <code>{hoja.emailCuenta}</code>, que debe tener la hoja compartida como Lector.
          </p>
        </section>
      )}

      {ultima && ultima.conError.length > 0 && (
        <section className="panel p-4 md:p-5">
          <h2 className="titulo-seccion">Filas de la hoja que no entran</h2>
          <p className="mt-1 text-[13px] text-tinta-2">Corrígelas en la hoja; en la próxima lectura entran solas.</p>
          <ul className="mt-3 space-y-2">
            {ultima.conError.map((f) => (
              <li key={f.linea} className="rounded-xl bg-hundido px-3.5 py-2.5 text-[13.5px]">
                <span className="font-semibold">Fila {f.linea}</span> · {f.comercio}
                <span className="block text-tinta-2">{f.motivo}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {conNovedades.length > 0 && (
        <section className="panel overflow-hidden">
          <h2 className="titulo-seccion px-4 pt-4 md:px-5">Lo último que entró</h2>
          <ul className="mt-2 divide-y divide-linea border-t border-linea">
            {conNovedades.flatMap((v) =>
              v.nuevas.map((m, i) => (
                <li key={`${v.inicio.toISOString()}-${i}`} className="flex items-baseline justify-between gap-3 px-4 py-2.5 text-[14px] md:px-5">
                  <span className="min-w-0 truncate">
                    <span className="text-tinta-3">{fechaCorta(m.fecha)} {m.hora}</span> · {m.comercio}
                  </span>
                  <span className="shrink-0 tabular-nums">{formatearSoles(m.monto)}</span>
                </li>
              )),
            )}
          </ul>
        </section>
      )}

      <p className="px-1 text-[12.5px] leading-snug text-tinta-3">
        Solo se agregan filas nuevas (fecha + hora + monto). Si corriges una fila que ya entró, cámbiala también
        aquí en la app; si borras un movimiento en la app y sigue en la hoja, vuelve a entrar.
      </p>
    </div>
  );
}
