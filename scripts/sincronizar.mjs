// Le pide a la app que traiga movimientos nuevos cada SINCRONIZAR_CADA_MIN minutos.
// FUENTES: "hoja" (pestaña Movimientos de Google Sheets, por defecto), "gmail" o "hoja,gmail".
// Corre como servicio aparte en Docker ("sincronizador"); no tiene acceso a Google ni a la base.
const url = process.env.APP_URL ?? "http://app:3000";
const token = process.env.API_TOKEN;
const minutos = Math.max(2, Number(process.env.SINCRONIZAR_CADA_MIN || 15));
const fuentes = (process.env.FUENTES || "hoja").split(",").map((f) => f.trim()).filter(Boolean);
const RUTAS = { hoja: "/api/hoja/sincronizar", gmail: "/api/correo/sincronizar" };

if (!token) {
  console.error("[sincronizador] Falta API_TOKEN: no puedo llamar a la app.");
  process.exit(1);
}

const hora = () => new Date().toLocaleString("es-PE", { timeZone: "America/Lima" });
const avisado = new Set();

async function vuelta(fuente) {
  const ruta = RUTAS[fuente];
  if (!ruta) return console.error(`[sincronizador] Fuente desconocida: ${fuente}`);
  try {
    const r = await fetch(`${url}${ruta}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(120_000),
    });
    const datos = await r.json().catch(() => ({}));
    if (r.status === 409) {
      if (!avisado.has(fuente)) console.log(`[sincronizador] ${hora()} · ${fuente}: ${datos.error}`);
      avisado.add(fuente);
      return;
    }
    avisado.delete(fuente);
    if (!r.ok) return console.error(`[sincronizador] ${hora()} · ${fuente}: error ${r.status}: ${datos.error ?? "sin detalle"}`);
    if (datos.estado === "ocupado") return;
    const nuevos = datos.agregadas ?? datos.agregados ?? 0;
    if (nuevos) console.log(`[sincronizador] ${hora()} · ${fuente}: ${nuevos} movimientos nuevos`);
    for (const a of datos.alertas ?? []) console.log(`[sincronizador]   alerta: ${a}`);
  } catch (error) {
    console.error(`[sincronizador] ${hora()} · ${fuente}: no pude llamar a la app: ${error.message}`);
  }
}

const todas = () => fuentes.reduce((p, f) => p.then(() => vuelta(f)), Promise.resolve());

console.log(`[sincronizador] Fuentes: ${fuentes.join(", ")} · cada ${minutos} min · ${url}`);
await new Promise((r) => setTimeout(r, 20_000)); // deja que la app arranque
await todas();
setInterval(todas, minutos * 60_000);
