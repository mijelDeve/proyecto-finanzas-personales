import Link from "next/link";
import type { Metadata } from "next";
import { ChevronLeft, CircleCheck, CircleSlash, Copy, MailWarning, Plus } from "lucide-react";
import { contenedor } from "@/shared/infrastructure/contenedor";
import { Encabezado } from "@/shared/ui/encabezado";
import { REMITENTE_INTERBANK } from "@/importacion-bancaria/domain/aviso-interbank";
import type { ResultadoCorreo } from "@/importacion-bancaria/domain/correo";
import { AccionesConectado, PasosConexion } from "@/importacion-bancaria/ui/conexion-gmail";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Gmail" };

const fechaHora = new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const RESULTADOS: Record<ResultadoCorreo, { etiqueta: string; clase: string; Icono: typeof Plus }> = {
  agregado: { etiqueta: "Agregado", clase: "bg-bien-suave text-bien", Icono: Plus },
  duplicado: { etiqueta: "Ya estaba", clase: "bg-hundido text-tinta-2", Icono: Copy },
  ignorado: { etiqueta: "No cuenta", clase: "bg-hundido text-tinta-3", Icono: CircleSlash },
  incompleto: { etiqueta: "No se pudo leer", clase: "bg-mal-suave text-mal", Icono: MailWarning },
  rechazado: { etiqueta: "Rechazado", clase: "bg-mal-suave text-mal", Icono: MailWarning },
};

export default async function PaginaCorreo() {
  const c = contenedor();
  const [estado, historial] = await Promise.all([c.conexionGmail.estado(), c.registroCorreos.historial(40)]);
  const ultima = historial.vueltas[0];
  const cada = Number(process.env.SINCRONIZAR_CADA_MIN || 15);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/movimientos/importar" className="mt-4 inline-flex items-center gap-1 text-[14px] font-medium text-tinta-2">
        <ChevronLeft size={16} aria-hidden /> Importar
      </Link>
      <Encabezado titulo="Gmail" subtitulo={`Lee los avisos de ${REMITENTE_INTERBANK} y agrega los gastos solos.`} />

      {(!estado.configurado || estado.faltaClave) && (
        <div className="panel space-y-2 p-4 text-[14px] leading-relaxed">
          <p className="font-semibold">Falta configurar el servidor</p>
          <ul className="list-disc space-y-1 pl-5 text-tinta-2">
            {!estado.configurado && <li>Agrega <code>GMAIL_CLIENT_ID</code> y <code>GMAIL_CLIENT_SECRET</code> en el <code>.env</code> (cliente OAuth de tipo “App de escritorio”).</li>}
            {estado.faltaClave && <li>Agrega <code>CLAVE_TOKENS</code> (una clave larga al azar) para guardar el acceso cifrado.</li>}
            <li>Reinicia con <code>docker compose up -d</code>. Los pasos están en <code>docs/gmail.md</code>.</li>
          </ul>
        </div>
      )}

      {estado.configurado && !estado.faltaClave && !estado.conectado && <PasosConexion />}

      {estado.conectado && (
        <section className="panel space-y-4 p-4 md:p-5">
          <div className="flex items-start gap-3">
            <CircleCheck size={22} className={estado.ultimoError ? "text-mal" : "text-bien"} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold">Conectado a {estado.email}</p>
              <p className="text-[13px] text-tinta-2">
                Solo lectura · se revisa cada {cada} min
                {ultima ? ` · última lectura ${fechaHora.format(ultima.inicio)}` : " · aún no se ha leído"}
              </p>
            </div>
          </div>
          {estado.ultimoError && (
            <p role="alert" className="rounded-xl bg-mal-suave px-3.5 py-2.5 text-[14px] text-mal">{estado.ultimoError}</p>
          )}
          {ultima?.error && !estado.ultimoError && (
            <p role="alert" className="rounded-xl bg-mal-suave px-3.5 py-2.5 text-[14px] text-mal">La última lectura falló: {ultima.error}</p>
          )}
          <AccionesConectado />
        </section>
      )}

      {historial.correos.length > 0 && (
        <section className="panel overflow-hidden">
          <h2 className="titulo-seccion px-4 pt-4 md:px-5">Correos leídos</h2>
          <ul className="mt-2 divide-y divide-linea border-t border-linea">
            {historial.correos.map((correo) => {
              const { etiqueta, clase, Icono } = RESULTADOS[correo.resultado];
              return (
                <li key={correo.id} className="flex gap-3 px-4 py-3 md:px-5">
                  <span className={`grid size-8 shrink-0 place-items-center rounded-full ${clase}`}><Icono size={15} aria-hidden /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-[14px] font-medium">{correo.asunto || "(sin asunto)"}</p>
                      <span className="shrink-0 text-[12px] text-tinta-3">{fechaHora.format(correo.recibidoEn)}</span>
                    </div>
                    <p className="text-[13px] text-tinta-2"><span className="font-medium">{etiqueta}</span> · {correo.detalle}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <p className="px-1 text-[12.5px] leading-snug text-tinta-3">
        Solo se leen los correos de Interbank; nunca se envía, borra ni cambia nada en tu Gmail. Los avisos que no se
        pudieron leer quedan aquí con un fragmento para revisar el formato.
      </p>
    </div>
  );
}
