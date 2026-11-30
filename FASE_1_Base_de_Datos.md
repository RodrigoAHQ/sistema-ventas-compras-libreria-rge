# Fase 1 – Base de datos · Librería Bazar RGE

## Decisiones tomadas con tus respuestas a la Fase 0

| # | Respuesta | Cómo queda |
|---|---|---|
| 1 | .NET 9 | La API de la Fase 2 será .NET 9 + EF Core 9. |
| 2 | IGV ingresado por el usuario | El % de IGV se guarda en `Configuracion` (clave `IGV`) y el administrador lo cambia desde la pantalla de configuración. Cada venta/compra **guarda una copia** del % usado (`PorcentajeIgv`), así un cambio futuro no altera comprobantes ya emitidos. Los precios de venta se consideran con IGV incluido. |
| 3 | Solo el administrador anula ventas | Se aplicará en la API (`[Authorize(Roles = "Administrador")]`). |
| 4 | Precios ≤ 40 soles; mantener precio compra ≤ precio venta | Se eliminan las reglas de "precio > 500 / > 1000". Queda `CK_Producto_PrecioCompra` en la BD (y la misma validación en la API). |
| 5 | Compras con forma de pago | `Compra.IdFormaPago` agregado (obligatorio en la API para compras nuevas; vacío solo en las históricas, que no lo tenían). |
| 6 | JWT de 8 h | Sin refresh token. |
| 7 | ¿Mejor opción? | **Base de datos nueva `LibreriaRGE` copiando los datos.** El sistema anterior y su base `LibreriaBazarT1` quedan intactos (sirven de respaldo y puedes seguir usándolos mientras pruebas), y la migración se puede repetir desde cero si algo sale mal. |
| 8 | RUC, teléfono, dirección | Claves `EmpresaRuc`, `EmpresaTelefono`, `EmpresaDireccion` en `Configuracion` (editarlas con los datos reales). |

## Diagrama relacional

```mermaid
erDiagram
    Categoria ||--o{ Subcategoria : tiene
    Categoria ||--o{ Producto : clasifica
    Subcategoria |o--o{ Producto : detalla
    Marca ||--o{ Producto : fabrica
    UnidadMedida ||--o{ Producto : mide
    Producto ||--o{ ProductoAtributo : tiene
    Producto ||--o{ DetalleVenta : vendido
    Producto ||--o{ DetalleCompra : comprado
    Cliente |o--o{ Venta : recibe
    FormaPago ||--o{ Venta : paga
    FormaPago |o--o{ Compra : paga
    Proveedor |o--o{ Compra : emite
    Usuario ||--o{ Venta : registra
    Usuario ||--o{ Compra : registra
    Venta ||--|{ DetalleVenta : contiene
    Compra ||--|{ DetalleCompra : contiene

    Producto {
        smallint IdProducto PK
        nvarchar Codigo UK "SKU"
        nvarchar CodigoBarras "unico si existe"
        nvarchar Nombre
        decimal PrecioCompra
        decimal PrecioVenta
        int Stock
        int StockMinimo
        nvarchar TipoProducto "FISICO | SERVICIO"
        bit AfectoIgv
        bit Activo
    }
    Venta {
        int IdVenta PK
        char TipoComprobante "B | F"
        char Serie "B001"
        int Numero
        varchar Codigo "B001-000001 (calculado)"
        decimal PorcentajeIgv
        decimal Subtotal
        decimal Igv
        decimal Total
        nvarchar Estado "Emitido | Anulado"
        int IdUsuarioCreacion FK
        int IdUsuarioAnulacion FK
    }
    Compra {
        int IdCompra PK
        char TipoComprobante
        char Serie
        int Numero
        nvarchar NroDocumentoProveedor
        int IdProveedor FK
        smallint IdFormaPago FK
        nvarchar Estado
    }
    Serie {
        smallint IdSerie PK
        nvarchar Ambito "VENTA | COMPRA"
        char TipoComprobante
        char Serie
        int UltimoNumero
        bit Activo
    }
    Configuracion {
        nvarchar Clave PK
        nvarchar Valor
    }
```

(`Serie` y `Configuracion` no tienen FK: se usan desde la API.)

## Archivos

| Archivo | Qué hace |
|---|---|
| [database/01_esquema.sql](database/01_esquema.sql) | Crea `LibreriaRGE` con todas las tablas, índices únicos y `CHECK`. |
| [database/02_migracion_datos.sql](database/02_migracion_datos.sql) | Copia los datos de `LibreriaBazarT1` en una sola transacción y muestra un resumen origen/destino. Se niega a correr dos veces. |
| [database/03_semilla.sql](database/03_semilla.sql) | Configuración (IGV, datos de la librería), unidades, marca "Genérica", formas de pago, admin inicial y series `B001`/`F001` de venta y compra. Se puede ejecutar varias veces. |

Desde la raíz del proyecto, con PowerShell 7 y `sqlcmd`:

```powershell
dotnet build backend/LibreriaRGE.Api
sqlcmd -S '(localdb)\MSSQLLocalDB' -E -b -f 65001 -i database/01_esquema.sql
pwsh -File database/Configurar-Semilla.ps1 -Tipo Base
```

Si quieres importar los datos antiguos, ejecuta `pwsh -File database/Configurar-Semilla.ps1 -Tipo Migracion` antes de la semilla base. Usa el parámetro `-Servidor` para elegir otra instancia.

## Qué hace la migración con los datos antiguos

- **Productos:** SKU `P0001…` según su Id, marca "Genérica", unidad "Unidad", stock mínimo 0. Los servicios quedan con stock 0. Un precio de compra mayor al de venta se deja vacío.
- **Categorías / formas de pago:** se copian con su mismo Id. Si hubiera nombres repetidos, al segundo se le agrega el Id para cumplir la regla de nombre único.
- **Ventas:** pasan como **Boleta B001** numeradas por fecha (`B001-000001…`), con IGV 18 % desglosado del total, estado `Emitido`, registradas a nombre del administrador (el sistema anterior no guardaba el usuario).
- **Compras:** igual, como **Boleta B001 de compra** (serie independiente), sin proveedor ni forma de pago.
- **Usuarios:** se copian; sus claves están en texto plano en la base anterior. La API (Fase 2) las convertirá a BCrypt automáticamente en el **primer inicio de sesión correcto**. Recomendado: cambiar las claves después.
- **Series:** `03_semilla.sql` deja `UltimoNumero` igual al último código migrado, así la próxima boleta de venta continúa sin repetir.

**Probado** en LocalDB con una copia de tu base `LibreriaBazarT1` (en una base temporal que luego se borró): 11 categorías, 8 productos, 2 formas de pago, 2 usuarios, 11 ventas (22 detalles) y 7 compras (11 detalles) migrados sin pérdida; series quedaron en venta `B001` = 11 y compra `B001` = 7. También se probó el incremento del correlativo con `UPDLOCK` y que una factura sin cliente es rechazada por la BD.

## Correlativo atómico (se usará en la Fase 2)

```sql
UPDATE Serie WITH (UPDLOCK, ROWLOCK)
SET UltimoNumero = UltimoNumero + 1
OUTPUT inserted.Serie, inserted.UltimoNumero
WHERE IdSerie = @IdSerie AND Activo = 1 AND UltimoNumero < 999999;
```

Se ejecuta dentro de la misma transacción que guarda la venta y mueve el stock: si dos vendedores emiten a la vez, el segundo espera a que el primero termine y recibe el siguiente número. Si la serie llegó a `999999`, la API la desactiva y crea la siguiente (`B002`). El índice `UNIQUE (TipoComprobante, Serie, Numero)` impide duplicados aunque algo fallara.

## Usuario inicial (instalación sin datos antiguos)

La semilla crea la cuenta `admin` si aún no hay administrador. Usa la contraseña que elegiste al cargar los datos.

---

**¿Confirmas para avanzar a la Fase 2 – Backend (API .NET 9)?**
