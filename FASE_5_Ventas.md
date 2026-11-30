# Fase 5 – Ventas · Librería Bazar RGE

## Qué se agregó (frontend)

```
src/app/
├── core/
│   ├── models/venta.models.ts       # Cliente, Venta, filtros, configuración y calcularMontos()
│   └── services/venta.service.ts    # VentaService, ClienteService, ConfiguracionService (IGV y datos de la librería)
├── shared/
│   ├── anular-dialogo.ts            # pide el motivo de anulación (se reutilizará en compras)
│   └── validadores.ts               # DNI y RUC (dígito verificador, igual que la API)
└── features/
    ├── clientes/
    │   ├── clientes-lista.ts        # listado + búsqueda (admin: editar y activar/desactivar)
    │   └── cliente-dialogo.ts       # alta/edición; también se abre desde "Nueva venta"
    └── ventas/
        ├── nueva-venta.*            # registro de boleta/factura
        ├── ventas-lista.*           # historial con filtros
        └── venta-detalle.*          # comprobante, impresión/PDF y anulación
```

### Nueva venta
- Elegir **Boleta** o **Factura**.
- **Cliente**: buscador por DNI, RUC o nombre, o botón **Nuevo**, que abre el registro de cliente sin salir de la venta.
  - **Boleta:** el cliente es opcional; sin cliente sale como *consumidor final*.
  - **Factura:** exige un cliente con RUC válido y dirección. Si falta algo, se explica y el botón Emitir queda bloqueado.
- **Productos**: buscador por nombre, código o código de barras (muestra precio y stock).
  - Si el producto ya está en la lista, se suma 1 a la cantidad.
  - La cantidad se puede editar y cada ítem se puede quitar.
- **Validación de stock en vivo**: si la cantidad supera el stock se marca en rojo ("Stock disponible: 20") y no se puede emitir. Los servicios no validan stock.
- **Totales en tiempo real** con el % de IGV de la configuración. La factura muestra Op. gravada + IGV + Total; la boleta, el total con IGV incluido.
- Se pide confirmación ("¿Emitir factura por S/ 16.70?") y luego se abre el detalle del comprobante.
- El precio y los totales que valen son los que calcula la API; la pantalla solo los muestra por adelantado.

### Historial
- Filtros: desde/hasta, tipo de comprobante, código, cliente (nombre o documento), forma de pago y estado. Paginado en el servidor.
- El **vendedor ve solo sus ventas**; el administrador ve todas, con la columna Usuario.

### Detalle, impresión y anulación
- Comprobante con datos de la librería (nombre, RUC, dirección, teléfono), recuadro con tipo y código, cliente, forma de pago, vendedor, detalle y totales. Al pie: *"Comprobante interno del sistema. No es un comprobante electrónico validado por SUNAT."*
- **Imprimir / PDF** usa la impresión del navegador (A4). Al imprimir se ocultan el menú, la barra y los botones; desde ese diálogo se puede elegir "Guardar como PDF".
- **Anular** (solo administrador): pide el motivo (mínimo 5 caracteres) y avisa que el stock se revertirá. El comprobante queda con el sello **ANULADO** y muestra quién lo anuló, cuándo y por qué.

## Pruebas realizadas (navegador + API real, base de prueba)

| Caso | Resultado |
|---|---|
| Agregar el mismo producto dos veces + un servicio | ✔ cantidad 2 y total S/ 11.20 |
| Cantidad 99 con stock 20 | ✔ "Stock disponible: 20" y Emitir bloqueado |
| Cambiar a Factura sin cliente | ✔ "La factura requiere un cliente con RUC" y Emitir bloqueado |
| Registrar cliente con RUC desde la venta | ✔ el diálogo abre ya en RUC, exige dirección y queda seleccionado |
| Montos de factura (3 × 5.50 + 0.20) | ✔ Op. gravada S/ 14.15, IGV S/ 2.55, Total S/ 16.70 (igual que la API) |
| Emitir factura | ✔ `F001-000001`, comprobante con todos los datos |
| Anular con motivo corto / válido | ✔ rechazado / anulado, sello ANULADO, stock 17 → 20 |
| Vendedor: boleta sin cliente con Yape | ✔ `B001-000001`, "Consumidor final", sin botón Anular |
| Vendedor: historial | ✔ solo su boleta (no la factura del admin) |
| Vendedor: clientes | ✔ puede registrar; sin columnas Estado/Acciones |
| Admin: historial filtrado por "Anulado" | ✔ solo la factura anulada |

**Nota sobre las pruebas:** encontré tu API corriendo en `https://localhost:7080`, iniciada por ti a las 22:59. **No la detuve.** Para no mezclar datos de prueba con tu base, usé mi propia API en el puerto 5099, conectada a la base de prueba `LibreriaRGE_Prueba`, y un segundo servidor de Angular en el puerto 4300. Al terminar cerré solo esos dos y detuve la instancia `RgePrueba`.

## Cómo probarlo tú

1. API: `dotnet run --project LibreriaRGE/backend/LibreriaRGE.Api --launch-profile https`
2. Frontend: `npm start` en `LibreriaRGE/frontend/libreria-rge` → http://localhost:4200
3. Antes de imprimir, cargar en la configuración los datos reales de la librería (RUC, dirección, teléfono). La pantalla de Configuración llega en la Fase 7; mientras tanto se puede hacer desde Swagger con `PUT /api/configuracion`.

---

**¿Confirmas para avanzar a la Fase 6 – Compras (proveedores, comprobantes de compra, historial y anulación)?**
