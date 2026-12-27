# Mis finanzas

App web (Next.js 16 + PostgreSQL, todo en Docker) que reemplaza la hoja **"Plan de gastos"** descrita en [CLAUDE.md](CLAUDE.md): plan mensual, movimientos de la tarjeta, resumen y plan de ahorro para la mudanza. Pensada primero para el celular.

## Levantarla

```bash
cp .env.example .env          # cambia POSTGRES_PASSWORD y API_TOKEN
docker compose up -d --build  # app en http://localhost:3000
```

Al arrancar, el contenedor aplica las migraciones (`migrations/*.sql`) y crea los meses de noviembre 2026 a febrero 2027 con los pagos fijos de la plantilla (montos en 0: se llenan en **Mes**).

| Comando | Para qué |
|---|---|
| `docker compose up -d --build` | Producción: Postgres + app (imagen standalone, usuario sin privilegios) |
| `docker compose --profile dev up app-dev` | Desarrollo con recarga en caliente en http://localhost:3001 |
| `docker compose --profile test build test` | Chequeo de tipos y pruebas del dominio |
| `docker compose down` | Apagar (los datos quedan en el volumen `datos-postgres`) |

## Pantallas

| Ruta | Equivale a | Qué hace |
|---|---|---|
| `/` | Mensaje diario | Te queda, por día, te sobraría, tarjeta al corte, alertas, meta de la mudanza, últimos movimientos |
| `/movimientos` | Movimientos | Lista por día, filtro por mes, búsqueda, agregar / editar / borrar |
| `/movimientos/importar` | Parte A de la tarea | Pegar avisos de Interbank, o subir un **CSV** con las columnas de Movimientos (vista previa antes de guardar) |
| `/movimientos/hoja` | Movimientos de la hoja | Trae lo nuevo de la pestaña Movimientos de Google Sheets, leer ahora, filas con problema |
| `/movimientos/correo` | Parte A, opcional | Leer Gmail directamente (apagado por defecto) |
| `/meses`, `/meses/[mes]` | Pestañas de mes | Plan editable con recálculo en vivo, tarjeta, pendientes, crear el mes siguiente, **día de corte** de la tarjeta |
| `/resumen` | Resumen, Por categoría, Status mensual | Comparativo, ahorro por mes, gasto por categoría |
| `/mudanza` | Mudanza con 1/2 amigos, Plan mudanza marzo | Escenarios, meta, ahorro mínimo mensual y "¿Vas bien?" |

**Corte y deuda.** El día de corte se cambia en `/meses` (mueve los meses que aún no cierran, salvo los que tengan una fecha puesta a mano). Cada mes muestra dos deudas:

- **Tarjeta al corte**: lo copiado de Interbank más los gastos nuevos; si no copiaste nada, tus movimientos con tarjeta entre el corte anterior y el de ese mes. No baja "Te sobraría" (esas compras ya cuentan como gasto), pero sí "Te queda en efectivo".
- **Deuda del mes anterior**: si un mes termina en negativo, pasa sola al siguiente y se resta. Si escribes un monto (incluso 0), manda ese.

Convención de la hoja: **azul** = dato que puedes cambiar; **resaltado amarillo** = resultado clave.

## Sincronización automática

El servicio `sincronizador` le pide a la app cada 15 minutos que traiga los movimientos nuevos de
la pestaña **Movimientos** de la hoja de Google (cuenta de servicio, solo lectura, no vence), sin
duplicar y respetando el Sí/No de la hoja: [docs/hoja.md](docs/hoja.md).

También puede leer los avisos directamente de Gmail (`FUENTES=hoja,gmail`), pero Google exige
reconectar cada 7 días si la app no está publicada: [docs/gmail.md](docs/gmail.md).

## API para la tarea programada

Con `API_TOKEN` en `.env`:

```bash
# Agregar movimientos (deduplica por fecha + hora + monto, clasifica y marca Sí/No)
curl -X POST http://localhost:3000/api/movimientos/importar \
  -H "Authorization: Bearer $API_TOKEN" -H "Content-Type: application/json" \
  -d '{"movimientos":[{"fecha":"2026-12-20","hora":"12:15","tipo":"Consumo","comercio":"Uber","monto":6.5}]}'
# o con el texto de los correos: {"avisos": ["Realizaste un consumo..."]}
# o un CSV (con "simular": true solo revisa, no guarda): {"csv": "fecha,hora,tipo,...", "simular": true}

# Traer lo nuevo de la hoja ahora (lo mismo que hace el sincronizador)
curl -X POST http://localhost:3000/api/hoja/sincronizar -H "Authorization: Bearer $API_TOKEN"

# Datos del mensaje diario
curl http://localhost:3000/api/tablero -H "Authorization: Bearer $API_TOKEN"
```

`GET /api/salud` responde `{"estado":"ok"}` si hay conexión a la base (lo usa el healthcheck del contenedor).

## Arquitectura

**Screaming architecture**: las carpetas de primer nivel dicen de qué trata el sistema, no qué framework usa. Cada módulo es **hexagonal** (puertos y adaptadores):

```
src/
├── movimientos/            registro de gastos, categorías y regla "¿cuenta para el presupuesto?"
├── presupuesto-mensual/    plan del mes (fórmulas de la plantilla), tarjeta y pendientes
├── importacion-bancaria/   lectura de avisos de Interbank e importación sin duplicados
├── plan-mudanza/           escenarios con 1/2 amigos y meta de ahorro
├── resumen/                comparativo de meses y totales por categoría
├── tablero/                pantalla de inicio y alertas (el "mensaje diario")
├── shared/                 dinero, fechas (America/Lima), Postgres, raíz de composición y UI común
└── app/                    rutas de Next.js: solo componen (adaptador de entrada)
```

Dentro de cada módulo:

| Capa | Contiene | Depende de |
|---|---|---|
| `domain/` | Entidades, reglas puras y **puertos** (interfaces de repositorio) | nada externo |
| `application/` | Casos de uso (`ImportarMovimientos`, `GuardarPlan`, `CrearMesSiguiente`…) | dominio |
| `infrastructure/` | Adaptadores: repositorios Postgres y puentes entre módulos | dominio, `pg` |
| `ui/` | Componentes React y Server Actions (adaptadores de entrada) | casos de uso vía `contenedor()` |

`src/shared/infrastructure/contenedor.ts` es el único lugar que une casos de uso con adaptadores concretos. Las reglas de negocio (fórmulas, columna G, deduplicación, lectura de avisos) son funciones puras con pruebas en `*.test.ts`.

## Desarrollo sin Docker

```bash
npm install
docker compose up -d db   # descomenta "ports" del servicio db en compose.yaml
DATABASE_URL=postgres://finanzas:finanzas@localhost:5432/finanzas npm run db:migrate
DATABASE_URL=... npm run dev
npm test
```

## Importar un CSV

Encabezado: `fecha,hora,tipo,comercio,categoria,monto,cuenta_presupuesto,nota` (también acepta `;`, fechas `dd/mm/aaaa` y los títulos de la hoja). Se respetan tu categoría, tu "Sí/No" y tu nota; si alguno viene vacío se calcula como en la importación de avisos. No entra lo que ya existe (misma fecha, hora y monto).

| Dato | Qué se hace |
|---|---|
| Sin hora | Se usa `00:00` |
| Tipo "Gasto" | Se importa como "Consumo" (la nota se conserva) |
| Sin monto | La fila no se importa y se avisa |
| Categoría "Mascota" | Se une con "Mascotas" |
| Categoría que no existe | Queda en "Otros" y se avisa |
