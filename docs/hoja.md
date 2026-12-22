# Lectura automática de la hoja de Google

La tarea programada de Claude sigue leyendo los avisos de Interbank y escribiendo en la pestaña
**Movimientos** de la hoja. El servidor lee esa pestaña cada `SINCRONIZAR_CADA_MIN` minutos
(15 por defecto) y agrega a la app las filas que le falten.

```
Interbank ─► tarea de Claude ─► hoja "Movimientos"
                                      │  (cuenta de servicio, solo lectura)
sincronizador (Docker) ─cada 15 min─► POST /api/hoja/sincronizar ─► Movimientos de la app
```

- **No duplica**: una fila ya existe si coinciden fecha, hora y monto.
- **Respeta la hoja**: categoría, "Sí/No" y nota se toman tal cual.
- **Solo agrega**: si corriges una fila que ya entró, corrígela también en la app. Si borras un
  movimiento en la app y sigue en la hoja, vuelve a entrar en la próxima lectura.
- Las filas que no se pueden leer (sin monto, fecha inválida…) aparecen en
  **Movimientos → Importar → Hoja de Google** con su número de fila.

## Lo que ya está hecho en Google Cloud

- Proyecto **Mis finanzas** (`mis-finanzas-518503`) con la **Google Sheets API** activada.
- Cuenta de servicio `lector-hoja@mis-finanzas-518503.iam.gserviceaccount.com`, sin permisos en
  el proyecto.
- La hoja "Plan de gastos" está compartida con esa cuenta como **Lector** (solo puede leer esa hoja).
- Su clave JSON se descargó una vez (`mis-finanzas-518503-….json`). Google no la vuelve a mostrar:
  si se pierde, crea otra en *IAM → Cuentas de servicio → lector-hoja → Claves*.

## Configurar el servidor

En el `.env` del servidor:

```bash
HOJA_ID=1-XPhfQnprm9yypewcxWLyrCpq_Ce1hh19XFSJqpMvfg
HOJA_PESTANA=Movimientos
HOJA_CREDENCIALES_B64=<salida de: base64 -w0 mis-finanzas-518503-….json>
FUENTES=hoja
SINCRONIZAR_CADA_MIN=15
API_TOKEN=<el que ya tienes>
```

Y reinicia: `docker compose up -d --build`. No hay que autorizar nada en el navegador y el
acceso no vence.

## Seguridad

- La clave solo sirve para leer lo que compartas con la cuenta de servicio (hoy, solo esta hoja).
- Trata el `.env` como un secreto (`chmod 600 .env`) y no lo subas a git (ya está en `.gitignore`).
- Para cortar el acceso: quita a la cuenta de servicio en *Compartir* de la hoja, o borra la
  clave en Google Cloud.

## Problemas comunes

| Mensaje | Qué hacer |
|---|---|
| "Falta configurar HOJA_ID y HOJA_CREDENCIALES_B64" | Revisa el `.env` y reinicia |
| "La cuenta de servicio no puede abrir la hoja" | Comparte la hoja con la cuenta de servicio como Lector |
| "Google rechazó la cuenta de servicio" | La clave se borró o se copió mal: genera otra y vuelve a ponerla en base64 |

Logs: `docker compose logs -f sincronizador`.
