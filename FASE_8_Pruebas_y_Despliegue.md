# Fase 8 – Pruebas y despliegue · Librería Bazar RGE

## 1. Pruebas automáticas del backend (xUnit)

Proyecto `backend/LibreriaRGE.Api.Tests` (incluido en `LibreriaRGE.sln`). Son **35 pruebas, todas en verde**.

| Archivo | Qué comprueba |
|---|---|
| `ReglasTests.cs` (unitarias) | RUC con dígito verificador, DNI de 8 dígitos, desglose del IGV (incluido, ítems no afectos, % configurable) |
| `CorrelativoTests.cs` | **20 ventas simultáneas** de 2 vendedores: códigos sin duplicados, sin huecos y con el stock exacto. Cambio de serie al llegar a 999999 (`F001-999999` → `F002-000001`). Series de venta y de compra independientes |
| `StockTests.cs` | La venta descuenta y anularla devuelve (una sola vez). Sin stock suficiente se rechaza toda la venta y no se consume correlativo. Los servicios no tocan stock. La compra suma y anularla resta. No se anula una compra si lo comprado ya se vendió. La factura exige cliente con RUC; la boleta permite consumidor final |
| `RolesTests.cs` | 401 sin sesión. 403 del Vendedor en compras, proveedores, usuarios, series y configuración. 403 de Compras en ventas, clientes y usuarios. Solo el admin anula. El Vendedor ve solo sus ventas. Compras crea productos con stock 0 pero no los edita. Bloqueo tras 3 intentos |

**Cómo funcionan:** levantan la API en memoria y crean una base **`LibreriaRGE_Test`** con los mismos scripts de `database/` (01 y 03). Al terminar la borran. Tu base real no se toca.

Para ejecutarlas, en la carpeta `LibreriaRGE/backend`:

```bash
dotnet test
```

Por defecto usan `(localdb)\MSSQLLocalDB`. Como esa instancia está dañada en tu PC, indica otra con la variable `RGE_TEST_SQLSERVER`, por ejemplo la de prueba:

```bash
powershell -Command "$env:RGE_TEST_SQLSERVER='(localdb)\RgePrueba'; dotnet test"
```

**Frontend:** no se agregaron pruebas unitarias de Angular (el proyecto se creó sin ellas para no sobrecargarlo). Toda la lógica crítica (precios, totales, stock, correlativos, permisos) se decide en la API, que es la que está cubierta. Las pantallas se verificaron en el navegador en cada fase (ver los documentos FASE_4 a FASE_7).

## 2. Casos de prueba funcionales

### Casos del sistema original (CP-1 a CP-10), en la nueva versión

| Caso | Pasos en la nueva versión | Resultado esperado | Verificado en |
|---|---|---|---|
| **CP-1** Registro de producto | Productos → Nuevo producto → completar datos (SKU, marca, categoría, unidad, precios, stock) → Guardar | Producto creado; aviso "Producto registrado" | Fase 4 (navegador) |
| **CP-2** Actualización de producto | Productos → Editar → cambiar datos o atributos → Guardar | Cambios guardados; aviso "Producto actualizado" | Fase 4 (navegador) |
| **CP-3** Deshabilitar producto | Productos → botón activar/desactivar → confirmar | Producto inactivo (no se borra); no aparece para vender ni comprar | Fase 4 (navegador) |
| **CP-4** Registro de categoría | Catálogos → Categorías → Nueva categoría | Categoría creada; si el nombre se repite: "Ya existe una categoría con ese nombre" | Fase 4 (navegador) |
| **CP-5** Actualización de categoría | Catálogos → Categorías → Editar → Guardar | Cambios guardados | Fase 4 (navegador) |
| **CP-6** Deshabilitar categoría | Catálogos → Categorías → desactivar → confirmar | Categoría inactiva, se conserva en el historial | Fase 4 (navegador) |
| **CP-7** Registro de forma de pago | Catálogos → Formas de pago → Nueva | Forma de pago creada (descripción única) | Fase 4 (misma pantalla que CP-4) |
| **CP-8** Deshabilitar forma de pago | Catálogos → Formas de pago → desactivar | Inactiva; ya no aparece al vender ni comprar | Fase 4 (misma pantalla que CP-6) |
| **CP-9** Generar una compra | Nueva compra → productos, cantidades y precios → forma de pago → Registrar | Código `B001`/`F001` de compra, total automático, stock aumentado | Fase 6 (navegador) + `StockTests` |
| **CP-10** Generar una venta | Nueva venta → productos → forma de pago → Emitir | Código `B001`/`F001`, total e IGV automáticos, stock descontado, comprobante imprimible | Fase 5 (navegador) + `StockTests` |

### Casos nuevos

| Caso | Pasos | Resultado esperado | Verificado en |
|---|---|---|---|
| **CP-11** Factura con cliente RUC | Nueva venta → Factura → buscar o crear cliente con RUC y dirección → Emitir | `F001-…` con Op. gravada, IGV y Total | Fase 5 + `StockTests` |
| **CP-12** Factura sin cliente válido | Nueva venta → Factura sin cliente, o con cliente DNI | Emitir bloqueado / API 400 | Fase 5 + `StockTests` |
| **CP-13** Venta sin stock suficiente | Cantidad mayor al stock | Aviso "Stock disponible: n"; la API rechaza y no se guarda nada | Fase 5 + `StockTests` |
| **CP-14** Correlativo concurrente | Varias ventas al mismo tiempo | Códigos únicos y consecutivos | `CorrelativoTests` |
| **CP-15** Cambio de serie | Serie en 999999 → nueva venta | Pasa a la serie siguiente (`B002-000001`) | Fase 2 + `CorrelativoTests` |
| **CP-16** Anular venta | Admin → detalle → Anular → motivo | Estado Anulado, sello ANULADO, stock devuelto | Fase 5 + `StockTests` |
| **CP-17** Anular compra ya vendida | Admin → anular una compra cuyos productos se vendieron | Rechazado con mensaje; el stock no queda negativo | Fase 6 + `StockTests` |
| **CP-18** Permisos del Vendedor | Entrar a compras, usuarios o catálogos | Acceso denegado en pantalla y 403 en la API | Fases 3–7 + `RolesTests` |
| **CP-19** Permisos de Compras | Entrar a ventas o clientes | Acceso denegado / 403 | Fase 6 + `RolesTests` |
| **CP-20** Vendedor ve solo sus ventas | Historial de ventas como vendedor | Solo sus comprobantes | Fase 5 + `RolesTests` |
| **CP-21** Bloqueo por intentos | 3 contraseñas erradas | Cuenta bloqueada 5 min; el admin la desbloquea con "Restablecer contraseña" | Fase 7 + `RolesTests` |
| **CP-22** Producto nuevo desde la compra | Nueva compra → Nuevo producto → registrar compra | Producto creado con stock 0 y luego stock = cantidad comprada | Fase 6 + `RolesTests` |
| **CP-23** Cambio de IGV | Configuración → IGV 10 % → Nueva venta | Las ventas nuevas usan 10 %; las ya emitidas conservan su IGV | Fases 2 y 7 |
| **CP-24** Impresión del comprobante | Detalle de venta → Imprimir / PDF | Solo el comprobante en A4, con los datos de la librería | Fase 5 |

## 3. Despliegue

Ver **[GUIA_DESPLIEGUE.md](GUIA_DESPLIEGUE.md)**: requisitos, base de datos, publicación, IIS, configuración de producción, primer ingreso y actualizaciones.

Cambios hechos para el despliegue:
- **La API sirve el frontend** desde `wwwroot`: un solo sitio y una sola dirección, sin CORS. Las rutas de Angular (`/ventas`, `/productos/1/editar`…) devuelven `index.html`; las de `/api` y los archivos `.js`/`.css` no.
- `environment.ts` (producción) usa `apiUrl: '/api'`.
- **`publicar.ps1`**: compila Angular en modo producción, publica la API en Release y copia la web a `publicacion/wwwroot`.
- **Seguridad**: la API se niega a arrancar en producción si la clave JWT es la de ejemplo.

**Verificado:** se ejecutó `publicar.ps1` y la publicación en modo Production (contra la base de prueba):
- `/` y `/ventas/nueva` → la web.
- Archivos `.js` → JavaScript.
- `/api/configuracion` sin sesión → 401.
- `/api/no-existe` → 404.
- Login e historial de ventas funcionando en el navegador.
- Sin clave JWT propia, la API no arranca y muestra el aviso.

## 4. Resumen de la migración

| Fase | Entregable |
|---|---|
| 0 | Análisis y plan (`FASE_0_Analisis_y_Plan.md`) |
| 1 | Base de datos nueva + migración + semilla (`database/`) |
| 2 | API REST .NET 9 con JWT, roles, correlativos atómicos y transacciones (`backend/`) |
| 3 | Angular base: login, interceptores, guards, menú por rol (`frontend/`) |
| 4 | Catálogos y productos |
| 5 | Ventas (boleta/factura), clientes, impresión y anulación |
| 6 | Compras, proveedores y producto nuevo desde la compra |
| 7 | Usuarios, series y configuración |
| 8 | Pruebas automáticas, casos de prueba y despliegue |

## 5. Pendientes y observaciones

- **LocalDB de tu PC (`MSSQLLocalDB`) sigue sin iniciar.** Las pruebas se hicieron en la instancia aparte `RgePrueba`. En el servidor real se usará SQL Server Express (ver la guía).
- La instancia de prueba `RgePrueba` (base `LibreriaRGE_Prueba`) quedó detenida. Puedes borrarla con `sqllocaldb delete RgePrueba`.
- No implementadas por estar fuera de alcance o ser opcionales: facturación electrónica SUNAT, dashboard, reportes Excel/PDF, copias de seguridad programadas y auditoría detallada. Se pueden agregar después.
