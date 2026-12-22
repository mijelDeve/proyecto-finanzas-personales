# Lectura automática de Gmail

La app lee los avisos de `servicioalcliente@netinterbank.com.pe` y agrega los movimientos solos,
cada `SINCRONIZAR_CADA_MIN` minutos (10 por defecto). Usa permiso de **solo lectura**
(`gmail.readonly`): nunca envía, borra, etiqueta ni archiva nada.

```
sincronizador (Docker) ──cada 10 min──► POST /api/correo/sincronizar (app)
                                            │
            Gmail API (solo lectura) ◄──────┘  from:servicioalcliente@netinterbank.com.pe
                                            │
     lector de avisos ─► reglas Sí/No ─► sin duplicados (fecha+hora+monto) ─► Movimientos
                                            │
                     bitácora: correos_procesados (cada correo se lee una sola vez)
```

## 1. Crear el acceso en Google Cloud (una sola vez, ~10 min)

1. Entra a <https://console.cloud.google.com/> con tu cuenta de Gmail y crea un proyecto
   (por ejemplo "Mis finanzas").
2. **APIs y servicios → Biblioteca** → busca **Gmail API** → **Habilitar**.
3. **APIs y servicios → Pantalla de consentimiento de OAuth** (o "Google Auth Platform"):
   - Tipo de usuario: **Externo**.
   - Nombre de la app: "Mis finanzas"; correo de asistencia y de contacto: el tuyo.
   - **Público / Usuarios de prueba**: agrega tu propio Gmail.
   - **Publicar la app** ("En producción"). Si la dejas "En prueba", Google corta el acceso a
     los 7 días y tendrías que reconectar. Para publicar, Google pide en *Información de la marca*
     una **página principal** y una **política de privacidad** con URL pública (en un dominio
     autorizado). Como es solo para ti no hace falta verificarla: al conectar verás "Google no
     verificó esta app" → *Configuración avanzada → Ir a Mis finanzas*.
4. **APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth**:
   - Tipo de aplicación: **App de escritorio**.
   - Copia el **ID de cliente** y el **Secreto del cliente**.

## 2. Configurar el servidor

En el `.env` del servidor:

```bash
GMAIL_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
GMAIL_CLIENT_SECRET=GOCSPX-xxxxxxxx
CLAVE_TOKENS=<openssl rand -base64 32>   # cifra el acceso guardado; no la cambies después
SINCRONIZAR_CADA_MIN=10
API_TOKEN=<el que ya tienes>             # el sincronizador lo usa para llamar a la app
```

Y reinicia: `docker compose up -d --build`.

## 3. Conectar tu Gmail

1. Abre la app → **Movimientos → Importar → Gmail** (`/movimientos/correo`).
2. **Autorizar en Google**: elige tu cuenta y acepta el permiso de lectura.
3. Google te manda a `http://127.0.0.1:8765/?state=…&code=…` y el navegador muestra un error
   de conexión. **Es lo esperado**: copia toda esa dirección, pégala en la app y toca
   **Conectar Gmail**. (Así funciona aunque la app esté en una IP privada sin HTTPS.)
4. Toca **Leer correo ahora** para la primera lectura. Desde ahí corre sola.

La primera lectura empieza en la fecha del último movimiento que ya tienes; las siguientes
repasan desde la vuelta anterior menos 2 días (por si un correo llega tarde). Cada correo queda
en la bitácora y no se vuelve a leer; los movimientos además se comparan por fecha, hora y
monto, así que nada se duplica.

## Qué pasa con cada correo

| Resultado | Cuándo |
|---|---|
| Agregado | Consumo o Plin TC reconocido y nuevo |
| Ya estaba | Ya había un movimiento con la misma fecha, hora y monto |
| No cuenta | Pago de la tarjeta, estado de cuenta, promoción, encuesta |
| No se pudo leer | Falta comercio, monto, fecha u hora: se guarda un fragmento para ajustar el lector |

Si el aviso no trae fecha u hora, se usa la de llegada del correo (hora de Lima) y la nota dice
"Fecha u hora tomada de la llegada del correo".

## Seguridad

- El token de Google se guarda **cifrado** (AES-256-GCM con `CLAVE_TOKENS`) en la tabla
  `conexion_correo`. Sin esa clave no sirve.
- `POST /api/correo/sincronizar` exige `Authorization: Bearer API_TOKEN`.
- **Desconectar** en la app revoca el acceso en Google y lo borra de la base. También puedes
  quitarlo en <https://myaccount.google.com/permissions>.
- El contenido de los correos es dato: la app solo extrae comercio, monto, fecha y hora.

## Problemas comunes

| Mensaje | Qué hacer |
|---|---|
| "Faltan GMAIL_CLIENT_ID y GMAIL_CLIENT_SECRET" | Revisa el `.env` y reinicia con `docker compose up -d` |
| "Google ya no acepta el acceso guardado" | Se revocó o la app quedó "En prueba" (7 días): publícala y vuelve a conectar |
| "Google no entregó un token de actualización" | Quita el acceso en myaccount.google.com/permissions y conecta otra vez |
| Avisos en "No se pudo leer" | Copia el fragmento y ajusta `src/importacion-bancaria/domain/aviso-interbank.ts` |

Logs del sincronizador: `docker compose logs -f sincronizador`.
