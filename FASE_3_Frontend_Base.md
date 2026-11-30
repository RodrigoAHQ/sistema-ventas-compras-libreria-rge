# Fase 3 – Frontend base (Angular 21) · Librería Bazar RGE

## Stack

- **Angular 21** (componentes standalone, signals, formularios reactivos tipados, rutas lazy, sin zone.js).
- **Angular Material 21** (tema azul sobrio, densidad compacta para 1366x768). Elegido frente a PrimeNG porque es la librería oficial de Angular, ya trae tabla, paginador, diálogos y notificaciones, y su estilo por defecto es sobrio.
- Fuentes **Roboto** y **Material Icons** empaquetadas en el proyecto (`@fontsource/roboto`, `material-icons`): la app funciona aunque la PC de la librería no tenga internet.
- Formato peruano (`es-PE`): `S/ 1,234.50`, `18/11/2026`. Paginador en español.

## Estructura

```
frontend/libreria-rge/src/app/
├── app.config.ts            # HttpClient + interceptores, router, locale es-PE, paginador en español
├── app.routes.ts            # rutas: login, shell protegido y módulos lazy con roles
├── core/
│   ├── auth/auth.service.ts # sesión con signals (usuario, rol, token), login/logout, cierre al expirar
│   ├── auth/guards.ts       # authGuard, invitadoGuard (login), rolGuard (data.roles)
│   ├── interceptors.ts      # agrega el JWT; maneja 401 (sesión expirada), 403 y errores con toast
│   ├── http-context.ts      # SIN_NOTIFICACION: para que un componente maneje su propio error
│   ├── menu.ts              # menú lateral con los roles de cada opción
│   └── models/              # Rol, PagedResult, ProblemDetails, sesión
├── shared/
│   ├── notificacion.service.ts  # toasts de éxito / error / info
│   ├── confirmacion.ts          # diálogo "¿Está seguro?" → await confirmacion.preguntar(...)
│   ├── paginador-es.ts          # textos del paginador en español
│   └── pendiente.ts             # pantalla temporal de módulos aún no construidos
├── layout/
│   ├── shell.*                  # barra superior + menú lateral por rol + contenido
│   └── cambiar-clave-dialogo.ts # cambiar la contraseña propia
└── features/                    # cada módulo se carga solo cuando se entra (lazy loading)
    ├── auth/login.*
    ├── inicio/ (inicio, acceso denegado)
    └── ventas/ compras/ productos/ catalogos/ clientes/ proveedores/ series/ usuarios/ configuracion/
        └── *.routes.ts          # por ahora con la pantalla "pendiente" (Fases 4 a 7)
```

## Cómo funciona la seguridad en el frontend

- **Login** → `POST /api/auth/login`; la sesión (token, expiración y usuario) se guarda en `localStorage` y se expone con signals.
- **Interceptor JWT**: agrega `Authorization: Bearer …` solo a las llamadas de la API.
- **Interceptor de errores**:
  - `401` con sesión → cierra sesión y lleva al login con el aviso *"Su sesión expiró"*.
  - `403` → toast *"Acceso denegado"*.
  - otros → toast con el mensaje en español que envía la API (o el primer error de validación).
  - sin conexión → *"No se pudo conectar con el servidor…"*.
- **Expiración**: al vencer las 8 h la sesión se cierra sola, aunque no haya peticiones.
- **Guards**: sin sesión → login (y después vuelve a la página pedida); rol no permitido → página *Acceso denegado*. El menú y la página de inicio solo muestran lo que el rol puede usar. *(La validación real está en la API; esto es comodidad visual.)*

| Menú | Administrador | Vendedor | Compras |
|---|:-:|:-:|:-:|
| Inicio, Productos | ✔ | ✔ | ✔ |
| Nueva venta, Historial de ventas, Clientes | ✔ | ✔ | ✘ |
| Nueva compra, Historial de compras, Proveedores | ✔ | ✘ | ✔ |
| Catálogos, Usuarios, Series, Configuración | ✔ | ✘ | ✘ |

## Cómo ejecutarlo

Con la API corriendo (`https://localhost:7080`, ver Fase 2):

```bash
cd "LibreriaRGE/frontend/libreria-rge"
```

```bash
npm start
```

Abrir **http://localhost:4200**. La URL de la API está en `src/environments/environment.development.ts`.

## Verificado

- `ng build` sin errores (presupuesto de tamaño inicial ajustado a 1 MB por Angular Material).
- En el navegador:
  - Entrar a `/ventas` sin sesión → redirige a `/login?returnUrl=/ventas`.
  - Login con la API apagada → mensaje *"No se pudo conectar con el servidor…"*.
  - Sesión de **Vendedor** → menú solo con Inicio, Ventas, Clientes y Productos; entrar a `/usuarios` → *Acceso denegado*.
  - Sesión de **Administrador** → menú completo e inicio con accesos directos.

**No verificado:** el login real contra la API. **LocalDB de tu equipo dejó de iniciar** durante esta fase (`SQL Server process failed to start`), así que no se pudo levantar la base de prueba. En la Fase 2 sí funcionaba. Normalmente se resuelve reiniciando Windows; si persiste:

```bash
sqllocaldb stop MSSQLLocalDB -k
```

```bash
sqllocaldb start MSSQLLocalDB
```

---

**¿Confirmas para avanzar a la Fase 4 – Catálogos y productos?**
