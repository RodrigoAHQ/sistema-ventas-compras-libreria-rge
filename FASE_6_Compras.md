# Fase 6 – Compras · Librería Bazar RGE

## Qué se agregó (frontend)

```
src/app/
├── core/
│   ├── models/compra.models.ts        # Proveedor, CompraCrear, CompraResumen, CompraDetalle
│   └── services/compra.service.ts     # CompraService y ProveedorService
├── shared/busqueda.ts                 # búsqueda en vivo para autocompletar (usada en ventas y compras)
└── features/
    ├── proveedores/
    │   ├── proveedores-lista.ts       # listado, búsqueda, editar, activar/desactivar
    │   └── proveedor-dialogo.ts       # alta/edición con RUC validado; también se abre desde "Nueva compra"
    └── compras/
        ├── nueva-compra.*             # registro de compra
        ├── compras-lista.*            # historial con filtros
        └── compra-detalle.*           # detalle, impresión y anulación
```

### Supuesto aplicado (tal como se definió en la Fase 0)
El sistema **genera el código de la compra** (`B001-000001` / `F001-000001`) con **series propias de COMPRA, independientes de las de venta**. El comprobante físico que entrega el proveedor se registra aparte, en el campo opcional **"N.° doc. del proveedor"** (por ejemplo `F005-001234`). Cómo cambiarlo: ver el comentario al inicio de `backend/.../Services/CompraService.cs`.

### Nueva compra
- **Boleta** o **Factura**. Con factura, el **proveedor es obligatorio**. Se busca por RUC o razón social, o se registra en el momento con **Nuevo**.
- Solo aparecen **productos físicos**: los servicios no se compran ni tienen stock.
- Por cada producto se ve el stock actual. La **cantidad** y el **precio de compra** son editables; el precio se precarga con el último precio de compra del producto.
- **Validación en vivo**: cantidad entera ≥ 1 y precio > 0; mientras haya errores no se puede registrar.
- **Totales en tiempo real**: Op. gravada, IGV y Total (precios con IGV incluido).
- Pide confirmación (*"El stock de los productos aumentará"*) y abre el detalle de la compra.

### Producto nuevo desde la compra (agregado después de la revisión)
- En "Nueva compra" hay un botón **Nuevo producto** al lado del buscador. Abre un formulario corto: código, nombre, categoría, marca, unidad, precio de venta, stock mínimo y "Afecto a IGV".
- El producto se crea **físico y con stock 0**, se agrega a la compra y pide su precio de compra en la línea. El stock lo suma la compra al registrarse.
- Los datos opcionales (código de barras, subcategoría, atributos, ubicación) los completa luego el Administrador en Productos.
- **Permisos (validados en la API):** crear producto lo pueden hacer **Administrador y Compras**. Si lo crea Compras, la API fuerza el stock a 0 aunque se envíe otro valor. **Editar y desactivar** siguen siendo solo del Administrador. El Vendedor no puede crear productos.

### Historial, detalle y anulación
- Filtros: fechas, tipo, código o N.° del proveedor, proveedor (razón social o RUC), forma de pago y estado.
- El detalle muestra proveedor, N.° de documento del proveedor, forma de pago, quién registró, líneas y totales, y se puede imprimir.
- **Anular** (solo Administrador): pide el motivo y descuenta del stock lo que había ingresado. **Si parte de lo comprado ya se vendió, la API no permite anular** y se muestra el motivo.

### Corrección hecha en esta fase
Al pasar de un detalle a otro (por ejemplo `/compras/1` → `/compras/2`), Angular reutilizaba la pantalla y seguía mostrando el primer comprobante. Ahora los detalles de **compra y de venta** se recargan cuando cambia el id.

## Pruebas realizadas (navegador + API real, base de prueba aislada)

| Caso | Resultado |
|---|---|
| Usuario **Compras**: menú | ✔ Inicio, Nueva compra, Historial de compras, Proveedores, Productos |
| Buscar un servicio en "Nueva compra" | ✔ no aparece |
| Precio de compra vacío | ✔ "Ingrese el precio de compra" y Registrar bloqueado |
| Factura sin proveedor | ✔ "Una compra con factura requiere proveedor" |
| Nuevo proveedor con RUC inválido / válido | ✔ rechazado / registrado y seleccionado |
| Montos (50 × 0.80 + 10 × 3.20) | ✔ Op. gravada S/ 61.02, IGV S/ 10.98, Total S/ 72.00 |
| Registrar factura de compra | ✔ `F001-000001` de **compra**, independiente de la `F001-000001` de venta |
| Usuario Compras en el detalle | ✔ sin botón Anular |
| Anular compra cuyos lapiceros ya se vendieron (45 de 50) | ✔ bloqueado: *"No se puede anular: Lapicero azul ya no tiene stock suficiente…"* |
| Anular compra sin ventas | ✔ anulada, sello ANULADO, stock del cuaderno 34 → 29 |
| Vendedor entra a `/compras/nueva` | ✔ Acceso denegado |
| Compras crea producto por la API enviando stock 50 | ✔ creado con stock 0 |
| Compras intenta editar / desactivar un producto | ✔ 403 / 403 |
| Vendedor intenta crear un producto | ✔ 403 |
| "Nuevo producto" vacío en la compra | ✔ 6 campos marcados como obligatorios |
| Crear "Resma papel bond A4" desde la compra y registrar 10 × S/ 13.90 | ✔ agregado a la lista pidiendo el precio; compra `B001-000002`; stock final 10 |

Igual que en la Fase 5, las pruebas usaron mi propia API (puerto 5099) y la base `LibreriaRGE_Prueba` en la instancia `RgePrueba`. Al terminar cerré solo esa API y detuve la instancia.

---

**¿Confirmas para avanzar a la Fase 7 – Usuarios, roles, series y configuración?**
