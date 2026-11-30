# Fase 2 – Backend (API REST .NET 9) · Librería Bazar RGE

## Estructura

Un solo proyecto, separado por carpetas (sin capas en proyectos distintos para no complicar):

```
backend/
├── LibreriaRGE.sln
└── LibreriaRGE.Api/
    ├── Program.cs              # EF Core, JWT, CORS, Swagger, manejo de errores
    ├── appsettings.json        # cadena de conexión, clave JWT, origen CORS
    ├── Entities/               # tablas de la BD (Catalogos, Producto, Personas, Comprobantes)
    ├── Data/AppDbContext.cs    # mapeo de las tablas creadas por los scripts de la Fase 1
    ├── Dtos/                   # lo que entra y sale de la API (nunca se exponen entidades)
    ├── Common/                 # roles, paginación, errores, validación de RUC/DNI, cálculo de IGV
    ├── Services/               # lógica con transacciones: Auth, Serie, Venta, Compra, Configuración
    └── Controllers/            # endpoints REST
```

Paquetes: `Microsoft.EntityFrameworkCore.SqlServer 9.0.0`, `Microsoft.AspNetCore.Authentication.JwtBearer 9.0.0`, `BCrypt.Net-Next 4.0.3`, `Swashbuckle.AspNetCore 7.2.0`.

## Cómo ejecutarla

1. Crear la base con los scripts de la Fase 1 (`database/01`, `02`, `03`).
2. Confiar en el certificado de desarrollo (una sola vez):

```bash
dotnet dev-certs https --trust
```

3. Configurar las credenciales siguiendo la sección de User Secrets de [la guía de despliegue](GUIA_DESPLIEGUE.md#configuración-local-con-user-secrets) y ejecutar la API:

```bash
dotnet run --project "LibreriaRGE/backend/LibreriaRGE.Api" --launch-profile https
```

4. Abrir **https://localhost:7080/swagger**, usar `POST /api/auth/login`, copiar el `token` y pegarlo en el botón **Authorize**.

Los usuarios migrados conservan su clave anterior, que se convierte a BCrypt en el primer ingreso. En una instalación nueva, entra con `admin` y la contraseña elegida al cargar los datos.

## Endpoints y permisos (validados en el backend)

| Recurso | Endpoint | Admin | Vendedor | Compras |
|---|---|:-:|:-:|:-:|
| Login / cambiar clave | `POST /api/auth/login`, `POST /api/auth/cambiar-clave` | ✔ | ✔ | ✔ |
| Productos (consulta) | `GET /api/productos`, `GET /api/productos/{id}` | ✔ | ✔ (solo activos) | ✔ (solo activos) |
| Productos (crear) | `POST` | ✔ | ✘ | ✔ (siempre con stock 0; añadido después de la Fase 6) |
| Productos (editar / desactivar) | `PUT /{id}`, `PATCH /{id}/estado` | ✔ | ✘ | ✘ |
| Categorías, subcategorías, marcas, unidades, formas de pago (consulta) | `GET /api/categorias`, `/subcategorias`, `/marcas`, `/unidades`, `/formas-pago` | ✔ | ✔ | ✔ |
| Ídem (mantenimiento) | `POST`, `PUT /{id}`, `PATCH /{id}/estado` | ✔ | ✘ | ✘ |
| Clientes (consulta y registro) | `GET /api/clientes`, `GET /documento/{n}`, `POST` | ✔ | ✔ | ✘ |
| Clientes (editar / desactivar) | `PUT /{id}`, `PATCH /{id}/estado` | ✔ | ✘ | ✘ |
| Proveedores | `/api/proveedores` (todo) | ✔ | ✘ | ✔ |
| Ventas | `GET /api/ventas`, `GET /{id}`, `POST` | ✔ (todas) | ✔ (solo las suyas) | ✘ |
| Anular venta | `POST /api/ventas/{id}/anular` | ✔ | ✘ | ✘ |
| Compras | `GET /api/compras`, `GET /{id}`, `POST` | ✔ | ✘ | ✔ |
| Anular compra | `POST /api/compras/{id}/anular` | ✔ | ✘ | ✘ |
| Usuarios | `/api/usuarios` (+ `restablecer-clave`) | ✔ | ✘ | ✘ |
| Series | `/api/series` | ✔ | ✘ | ✘ |
| Configuración (IGV, datos de la librería) | `GET /api/configuracion` | ✔ | ✔ | ✔ |
| | `PUT /api/configuracion` | ✔ | ✘ | ✘ |

- Sin token → **401**; con rol no permitido → **403** (el frontend lo manejará con un interceptor).
- "Eliminar" en catálogos y productos = `PATCH /{id}/estado` con `{ "activo": false }`. Nunca se borra físicamente.
- Listados paginados: `?pagina=1&tamanio=10` y responden `{ items, total, pagina, tamanio }`.
- Filtros de ventas/compras: `desde`, `hasta`, `tipoComprobante`, `codigo`, `persona` (cliente o proveedor), `idFormaPago`, `estado`.
- Filtros de productos: `buscar` (nombre, SKU o código de barras), `idMarca`, `idCategoria`, `idSubcategoria`, `tipoProducto`, `activo`, `stockBajo`.
- Errores: siempre `ProblemDetails` con `title` en español (y `errors` por campo cuando son validaciones).

## Decisiones importantes

- **Correlativo atómico** (`Services/SerieService.cs`): `UPDATE Serie WITH (UPDLOCK, ROWLOCK)` dentro de la misma transacción que la venta. El segundo usuario espera y recibe el número siguiente; si la venta falla, el número no se consume. Al llegar a `999999` la serie se desactiva y se crea la siguiente (`B002`).
- **Stock sin sobreventa**: el descuento es `UPDATE Producto SET Stock = Stock - n WHERE Stock >= n`. Si no alcanza, no actualiza nada y se cancela toda la venta con el mensaje *"Stock insuficiente para X. Disponible: …"*. Los servicios no tocan stock.
- **Precio y totales calculados en el servidor**: el frontend solo envía producto y cantidad; el precio sale de la BD.
- **IGV**: precios con IGV incluido; se desglosa con el % de `Configuracion` (lo cambia el administrador) y se guarda en cada comprobante.
- **Anulación**: cambia el estado a `Anulado` con motivo, usuario y fecha, y revierte el stock en la misma transacción. Una compra no se puede anular si lo comprado ya se vendió (el stock quedaría negativo).
- **Factura**: exige cliente con RUC válido (dígito verificador) y dirección. **Boleta**: cliente opcional.
- **Compras (supuesto)**: el sistema genera su correlativo (series de `COMPRA`, independientes de las de venta) y guarda aparte el N.° de documento del proveedor. Para cambiarlo, ver el comentario al inicio de `Services/CompraService.cs`.
- **Seguridad**: BCrypt, JWT de 8 h (firmado HS256), bloqueo de 5 min tras 3 intentos fallidos, CORS solo para `http://localhost:4200`, HTTPS, consultas parametrizadas de EF Core.

## Pruebas realizadas

Se ejecutó la API contra una copia temporal de la BD (con tus datos migrados; luego se borró) y se verificó:

| Caso | Resultado |
|---|---|
| Login con clave migrada en texto plano | ✔ entra y la clave queda en BCrypt (`$2a$…`) |
| 3 intentos fallidos | ✔ cuenta bloqueada 5 minutos |
| Sin token / rol no permitido | ✔ 401 / 403 (vendedor no entra a compras, usuarios ni crea categorías; compras no entra a ventas) |
| Boleta con producto + servicio | ✔ `B001-000012` (continúa después de las 11 migradas), stock descontado solo del físico |
| Factura sin cliente / con cliente RUC | ✔ rechazada / `F001-000001` |
| Venta sin stock suficiente | ✔ 400 con mensaje claro, nada se guarda |
| Vendedor ve solo sus ventas | ✔ (2 de 13) y no puede abrir ventas ajenas |
| Anular venta (vendedor / admin / dos veces) | ✔ 403 / anulada y stock devuelto / "ya está anulada" |
| Compra con factura y proveedor | ✔ `F001-000001` de compra (serie independiente), stock aumentado |
| Anular compra | ✔ stock revertido |
| **20 ventas simultáneas** con stock para 12 | ✔ 12 vendidas, 8 rechazadas por stock, stock final exactamente 0, **ningún código repetido** y numeración sin huecos |
| Serie en 999999 | ✔ la siguiente venta sale `B002-000001` y `B001` queda inactiva |
| Cambio de IGV a 10 % | ✔ las ventas nuevas usan 10 % |
| Producto con atributos, edición, SKU/nombre duplicado, precio compra > venta | ✔ |

---

**¿Confirmas para avanzar a la Fase 3 – Frontend base (Angular: login, interceptores, guards y menú por rol)?**
