# Fase 4 – Catálogos y productos · Librería Bazar RGE

## Qué se agregó (frontend)

```
src/app/
├── core/
│   ├── api.ts                         # URL base de la API y conversión de filtros a parámetros
│   ├── models/catalogo.models.ts      # Categoria, Subcategoria, Marca, Unidad, FormaPago
│   ├── models/producto.models.ts      # Producto, ProductoDetalle, ProductoGuardar, filtros
│   └── services/
│       ├── catalogo.service.ts        # CRUD de los 5 catálogos + listas para los selects
│       └── producto.service.ts        # listar, obtener, crear, editar, activar/desactivar
└── features/
    ├── catalogos/
    │   ├── catalogos.ts               # página con una pestaña por catálogo
    │   ├── catalogos.def.ts           # columnas y campos de cada catálogo
    │   ├── catalogo-tabla.*           # tabla paginada + búsqueda + estado + acciones
    │   └── catalogo-dialogo.ts        # formulario de alta/edición
    └── productos/
        ├── productos-lista.*          # listado con filtros (consulta para Vendedor y Compras)
        └── producto-form.*            # alta/edición con atributos (solo Administrador)
```

**Catálogos** (solo Administrador): Categorías, Subcategorías (dependen de una categoría), Marcas, Unidades de medida y Formas de pago. Los cinco usan la misma tabla y el mismo diálogo, configurados en `catalogos.def.ts`: así no hay cinco copias del mismo código.

- Búsqueda con espera de 300 ms, filtro por estado (y por categoría en subcategorías), paginación en el servidor.
- "Eliminar" = **desactivar** (con confirmación); se puede reactivar.
- Nombres repetidos: la API responde 409 y se muestra el aviso sin cerrar el formulario.

**Productos**

- Filtros: texto (nombre, SKU o código de barras), marca, categoría, subcategoría, tipo, estado (solo admin) y **"Solo stock bajo"**.
- El stock aparece en rojo cuando está en o por debajo del stock mínimo. Los servicios muestran "—" en stock.
- Formulario en secciones: datos generales, clasificación, precios e inventario, y **atributos específicos** con botones rápidos (Autor, Editorial, ISBN, Edición, Color, Tamaño, Material u "Otro").
- Validaciones en pantalla iguales a las de la API: obligatorios, precio de compra ≤ precio de venta, stock no negativo. Si el tipo es **Servicio**, el stock se pone en 0 y se bloquea.
- Al editar, las opciones inactivas se ven como "(inactiva)" para no perder la selección actual.
- **Vendedor y Compras** ven el listado solo en consulta (sin botón "Nuevo", sin columnas Estado/Acciones, solo productos activos). Si entran por URL a `/productos/nuevo` o `/catalogos` → *Acceso denegado*, y la API igual responde 403.

## Cambio en el entorno de desarrollo: proxy

`ng serve` ahora reenvía `/api` a `https://localhost:7080` (`proxy.conf.json`), y `environment.development.ts` usa `apiUrl: '/api'`. Ventajas: no hay problemas de CORS ni de certificado HTTPS en el navegador durante el desarrollo. Para trabajar:

1. API: `dotnet run --project LibreriaRGE/backend/LibreriaRGE.Api --launch-profile https`
2. Frontend: `npm start` en `LibreriaRGE/frontend/libreria-rge` → http://localhost:4200

## Pruebas realizadas (navegador + API real)

Base de prueba nueva (scripts 01 + 03) en una instancia LocalDB aparte llamada `RgePrueba`:

| Caso | Resultado |
|---|---|
| Login real `admin` / `<clave elegida al cargar los datos>` | ✔ entra al inicio con el menú completo |
| Crear categoría | ✔ aparece en la tabla con estado Activo |
| Crear categoría con nombre repetido | ✔ aviso *"Ya existe una categoría con ese nombre."*, el diálogo sigue abierto |
| Unidades de medida de la semilla | ✔ 7 registros listados y paginados |
| Producto con precio de compra > venta | ✔ bloqueado en pantalla con mensaje |
| Crear producto con atributos Color y Tamaño | ✔ guardado, SKU en mayúsculas (`CUA-001`), aviso "Producto registrado" |
| Stock 20 con mínimo 25 | ✔ marcado como stock bajo |
| Editar: carga todos los datos y atributos; quitar un atributo y cambiar el mínimo | ✔ guardado y verificado en la BD |
| Desactivar producto | ✔ pide confirmación, sale del listado de activos, `activo = false` en BD |
| Vendedor en Productos | ✔ solo consulta; menú con Inicio, Ventas, Clientes y Productos |
| Vendedor entra a `/productos/nuevo` y `/catalogos` | ✔ *Acceso denegado*; la API responde 403 si intenta crear una marca |

## Sobre LocalDB

Tu instancia `MSSQLLocalDB` sigue sin iniciar (`SQL Server process failed to start`). Una instancia nueva sí funciona, así que el problema es de esa instancia y no de SQL Server en general. También vi que ya existe `C:\Users\ASUS\LibreriaRGE.mdf` (creado hoy a las 21:18). No lo modifiqué.

Opciones:
- Reiniciar Windows y volver a probar `sqllocaldb start MSSQLLocalDB`.
- Si no se arregla, crear otra instancia y apuntar `appsettings.json` a ella (`Server=(localdb)\\RgePrueba;…`).

La instancia de prueba `RgePrueba` quedó **detenida**, con la base `LibreriaRGE_Prueba` (datos de prueba de esta fase). Se puede borrar cuando quieras:

```bash
sqllocaldb delete RgePrueba
```

---

**¿Confirmas para avanzar a la Fase 5 – Ventas (boleta/factura, clientes, historial, anulación e impresión)?**
