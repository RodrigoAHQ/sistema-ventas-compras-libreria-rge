# Datos de prueba (seed) · Paso 1: esquema, orden, supuestos y catálogo

Base: `LibreriaRGE` creada con `database/01_esquema.sql`. Este documento es para **revisar el catálogo** antes de generar el script completo (ventas, compras y verificación).

## 1. Tablas reales del esquema (y diferencias con la guía)

| Guía del prompt | Esquema real | Nota |
|---|---|---|
| `Rol` | — | **No hay tabla de roles**: el rol es la columna `Usuario.Rol` con `CHECK` (`Administrador`, `Vendedor`, `Compras`). "Compras/Almacén" se guarda como `Compras`. |
| `Usuario` | `Usuario` | `Clave` = hash BCrypt; `NombreUsuario` único |
| `Categoria`, `Subcategoria`, `Marca`, `UnidadMedida` | iguales | nombres únicos (subcategoría única por categoría; unidad: nombre y abreviatura únicos) |
| `Producto`, `ProductoAtributo` | iguales | `Codigo` único; `CHECK`: precio de venta > 0, precio de compra ≤ precio de venta, stock ≥ 0; tipo `FISICO`/`SERVICIO` |
| `FormaPago` | `FormaPago` | descripción única |
| `Cliente`, `Proveedor` | iguales | `CHECK`: DNI de 8 dígitos y RUC de 11 dígitos; documento/RUC únicos |
| `SerieComprobante` | **`Serie`** | (`Ambito` VENTA/COMPRA, `TipoComprobante` B/F, `Serie`, `UltimoNumero`) |
| configuración (IGV) | `Configuracion` | clave/valor: `IGV`, datos de la librería |
| `Venta`/`DetalleVenta`, `Compra`/`DetalleCompra` | iguales | `Codigo` es **columna calculada** (`Serie-Numero`); único (tipo, serie, número); `CHECK`: la factura exige cliente (venta) o proveedor (compra); `Estado` Emitido/Anulado; usuario y fecha de creación/anulación |

## 2. Orden de inserción

`Usuario` → `Categoria` → `Subcategoria` → `Marca` → `UnidadMedida` → `Producto` → `ProductoAtributo` → `FormaPago` → `Cliente` → `Proveedor` → `Configuracion` → `Serie` → `Compra` → `DetalleCompra` → `Venta` → `DetalleVenta` → ajuste final de stock y series.

(Para limpiar se usa el orden inverso.)

## 3. Supuestos

1. **La carga reemplaza todos los datos.** El script borra todo y reinicia los `IDENTITY` antes de cargar. Si la base ya tiene ventas o compras, se detiene, salvo que se cambie `@Limpiar = 1` al inicio, para no borrar datos reales por error.
2. **Precios con IGV incluido** (como funciona el sistema): `Total` = suma de los detalles; `IGV = Total − ROUND(Total / 1.18, 2)`; `Subtotal = Total − IGV`. Así se cumple `Total = Subtotal + IGV`. IGV de 18 %.
3. **Generador:** un script de **Node.js** (ya instalado, lo usa Angular) con semilla fija. Produce siempre el mismo `seed_libreria_rge.sql`. Entregaré los dos.
4. **Inventario:** stock inicial 0 para todos. Las compras empiezan el 01/09 y cada venta solo usa productos con stock disponible en ese momento. El stock final = Σ compras − Σ ventas, sin contar las anuladas.
5. **Contraseñas:** se solicitan al cargar los datos y se guardan como hashes BCrypt. El archivo generado utiliza variables de `sqlcmd`.
6. **RUC ficticios** con prefijo 10/20 y **dígito verificador válido**, porque el sistema valida el RUC al editar clientes y proveedores. DNI ficticios de 8 dígitos. No corresponden a personas ni empresas reales.
7. **Marcas:** descarté **Alpha** y **Coloni** de la lista sugerida porque no tengo certeza de que sean peruanas. Agregué editoriales peruanas que sí lo son: Coveñas, Corefo, Lumbreras, Rubiños, PEISA y Fondo Editorial PUCP. Los **servicios** (fotocopias, impresiones, anillado) los presta la propia librería, así que van con la marca **"Librería Bazar RGE"** (`Producto.IdMarca` es obligatorio).
8. **Libros:** atributos Autor, Editorial y Edición. **No pongo ISBN**, para no inventar números que podrían coincidir con libros reales.
9. **Fechas:** del 01/09/2026 al 24/11/2026, de 08:00 a 20:00, **sin domingos**.
10. **Configuración:** IGV 18 % y datos de la librería con un RUC ficticio válido.

## 4. Catálogo propuesto

### Marcas (14)

| # | Marca | Rubro |
|---|---|---|
| 1 | Standford | cuadernos, archivadores |
| 2 | Layconsa | cuadernos, blocks |
| 3 | Justus | cuadernos |
| 4 | Artesco | colores, lápices, arte, escritura |
| 5 | Tai Loy | papel, sobres, folders, clips |
| 6 | Vinifan | forros, micas, folders plásticos, etiquetas |
| 7 | Editorial San Marcos | libros preuniversitarios |
| 8 | Editorial Lumbreras | libros preuniversitarios |
| 9 | Ediciones Rubiños | libros preuniversitarios |
| 10 | Editorial Coveñas | plan lector escolar |
| 11 | Corefo | plan lector escolar |
| 12 | PEISA | literatura peruana |
| 13 | Fondo Editorial PUCP | literatura peruana |
| 14 | Librería Bazar RGE | servicios propios |

### Categorías (9) y subcategorías (30)

| Categoría | Subcategorías |
|---|---|
| Cuadernos | Cuadriculados · Rayados · Dibujo y blocks |
| Lápices y colores | Lápices · Colores · Crayones · Plumones |
| Escritura | Lapiceros · Borradores y tajadores · Correctores · Reglas y escuadras |
| Papelería | Papel bond · Cartulinas y papeles de color · Sobres |
| Arte y manualidades | Témperas · Pegamentos · Plastilinas · Tijeras |
| Organización y archivo | Folders · Archivadores · Clips y grapas |
| Forros y protección | Forros · Micas · Etiquetas |
| Libros | Preuniversitarios · Plan lector · Literatura peruana |
| Servicios | Fotocopias · Impresiones · Anillados |

### Unidades de medida (10)

Unidad (UND) · Paquete (PAQ) · Caja (CJA) · Docena (DOC) · Resma (RSM) · Ciento (CTO) · Servicio (SERV) · Rollo (RLL) · Pliego (PLG) · Juego (JGO)

### Formas de pago (5)

Efectivo · Yape · Plin · Tarjeta de débito/crédito · Transferencia bancaria

### Productos (52: 49 físicos + 3 servicios)

Precios en soles. Margen = (venta − compra) / compra. Todos están entre 20 % y 60 %. Las ventas van de S/ 0.50 a S/ 25.00, salvo 3 libros (hasta S/ 38.00).

| SKU | Producto | Marca | Categoría / Subcategoría | Unid. | Compra | Venta | Margen | Vence | Atributos |
|---|---|---|---|---|---:|---:|---:|---|---|
| LIB-0001 | Cuaderno cuadriculado A4 100 hojas | Standford | Cuadernos / Cuadriculados | UND | 4.90 | 6.90 | 41 % | | Tamaño: A4 |
| LIB-0002 | Cuaderno rayado A4 100 hojas | Standford | Cuadernos / Rayados | UND | 4.90 | 6.90 | 41 % | | Tamaño: A4 |
| LIB-0003 | Cuaderno cuadriculado A4 80 hojas | Layconsa | Cuadernos / Cuadriculados | UND | 3.80 | 5.50 | 45 % | | Tamaño: A4 |
| LIB-0004 | Cuaderno rayado A5 50 hojas | Layconsa | Cuadernos / Rayados | UND | 1.90 | 2.80 | 47 % | | Tamaño: A5 |
| LIB-0005 | Cuaderno cuadriculado A4 100 hojas tapa dura | Justus | Cuadernos / Cuadriculados | UND | 6.20 | 8.90 | 44 % | | Tamaño: A4 |
| LIB-0006 | Cuaderno de dibujo A4 20 hojas | Justus | Cuadernos / Dibujo y blocks | UND | 3.10 | 4.50 | 45 % | | Tamaño: A4 |
| LIB-0007 | Block de cartulina canson A4 20 hojas | Layconsa | Cuadernos / Dibujo y blocks | UND | 4.20 | 5.90 | 40 % | | Tamaño: A4 |
| LIB-0008 | Lápiz grafito 2B | Artesco | Lápices y colores / Lápices | UND | 0.60 | 0.90 | 50 % | | |
| LIB-0009 | Lápices grafito HB caja x12 | Artesco | Lápices y colores / Lápices | CJA | 6.00 | 8.50 | 42 % | | |
| LIB-0010 | Colores largos x12 | Artesco | Lápices y colores / Colores | CJA | 6.40 | 8.90 | 39 % | | Color: Surtido; Tamaño: Largo |
| LIB-0011 | Colores largos x24 | Artesco | Lápices y colores / Colores | CJA | 11.80 | 16.50 | 40 % | | Color: Surtido; Tamaño: Largo |
| LIB-0012 | Crayones gruesos x12 | Artesco | Lápices y colores / Crayones | CJA | 3.20 | 4.60 | 44 % | | Color: Surtido |
| LIB-0013 | Plumones gruesos x12 | Artesco | Lápices y colores / Plumones | CJA | 7.00 | 9.90 | 41 % | | Color: Surtido |
| LIB-0014 | Plumón para pizarra acrílica azul | Artesco | Lápices y colores / Plumones | UND | 1.80 | 2.60 | 44 % | | Color: Azul |
| LIB-0015 | Lapicero tinta seca azul | Artesco | Escritura / Lapiceros | UND | 0.65 | 1.00 | 54 % | | Color: Azul |
| LIB-0016 | Lapicero tinta seca negro | Artesco | Escritura / Lapiceros | UND | 0.65 | 1.00 | 54 % | | Color: Negro |
| LIB-0017 | Lapicero tinta seca rojo | Artesco | Escritura / Lapiceros | UND | 0.65 | 1.00 | 54 % | | Color: Rojo |
| LIB-0018 | Borrador blanco grande | Artesco | Escritura / Borradores y tajadores | UND | 0.55 | 0.80 | 45 % | | |
| LIB-0019 | Tajador con depósito | Artesco | Escritura / Borradores y tajadores | UND | 1.00 | 1.50 | 50 % | | |
| LIB-0020 | Corrector líquido tipo lapicero | Artesco | Escritura / Correctores | UND | 1.90 | 2.90 | 53 % | | |
| LIB-0021 | Regla de plástico 30 cm | Artesco | Escritura / Reglas y escuadras | UND | 1.00 | 1.50 | 50 % | | Tamaño: 30 cm |
| LIB-0022 | Juego de escuadras 3 piezas | Artesco | Escritura / Reglas y escuadras | JGO | 2.60 | 3.90 | 50 % | | Material: Plástico |
| LIB-0023 | Papel bond A4 75 g resma 500 hojas | Tai Loy | Papelería / Papel bond | RSM | 17.50 | 22.90 | 31 % | | Tamaño: A4; Material: 75 g |
| LIB-0024 | Papel bond A4 80 g paquete 100 hojas | Tai Loy | Papelería / Papel bond | PAQ | 4.20 | 5.80 | 38 % | | Tamaño: A4; Material: 80 g |
| LIB-0025 | Cartulina escolar 50 x 65 cm | Tai Loy | Papelería / Cartulinas y papeles de color | PLG | 0.55 | 0.80 | 45 % | | Color: Surtido |
| LIB-0026 | Papel lustre paquete x10 | Tai Loy | Papelería / Cartulinas y papeles de color | PAQ | 1.60 | 2.50 | 56 % | | Color: Surtido |
| LIB-0027 | Sobre manila A4 | Tai Loy | Papelería / Sobres | UND | 0.35 | 0.50 | 43 % | | Tamaño: A4 |
| LIB-0028 | Témperas x7 colores 15 ml | Artesco | Arte y manualidades / Témperas | CJA | 4.40 | 6.50 | 48 % | 2028-03-31 | Color: Surtido |
| LIB-0029 | Témpera blanca 250 ml | Artesco | Arte y manualidades / Témperas | UND | 3.30 | 4.90 | 48 % | 2027-12-31 | Color: Blanco |
| LIB-0030 | Goma escolar 250 g | Artesco | Arte y manualidades / Pegamentos | UND | 3.20 | 4.80 | 50 % | 2027-09-30 | |
| LIB-0031 | Silicona líquida 100 ml | Artesco | Arte y manualidades / Pegamentos | UND | 2.50 | 3.60 | 44 % | 2027-06-30 | |
| LIB-0032 | Plastilina x12 barras | Artesco | Arte y manualidades / Plastilinas | CJA | 2.30 | 3.50 | 52 % | 2028-01-31 | Color: Surtido |
| LIB-0033 | Tijera escolar punta roma | Artesco | Arte y manualidades / Tijeras | UND | 2.60 | 3.90 | 50 % | | Material: Acero y plástico |
| LIB-0034 | Folder manila A4 | Tai Loy | Organización y archivo / Folders | UND | 0.40 | 0.60 | 50 % | | Tamaño: A4 |
| LIB-0035 | Folder plástico con fastener A4 | Vinifan | Organización y archivo / Folders | UND | 0.90 | 1.40 | 56 % | | Color: Azul; Material: Plástico |
| LIB-0036 | Archivador de palanca lomo ancho A4 | Standford | Organización y archivo / Archivadores | UND | 5.80 | 8.20 | 41 % | | Tamaño: A4 |
| LIB-0037 | Clips metálicos N.° 2 caja x100 | Tai Loy | Organización y archivo / Clips y grapas | CJA | 1.40 | 2.20 | 57 % | | |
| LIB-0038 | Grapas 26/6 caja x1000 | Tai Loy | Organización y archivo / Clips y grapas | CJA | 2.10 | 3.20 | 52 % | | |
| LIB-0039 | Forro de plástico rollo 2 m | Vinifan | Forros y protección / Forros | RLL | 2.40 | 3.50 | 46 % | | Material: Vinilo |
| LIB-0040 | Forros para cuaderno A4 paquete x10 | Vinifan | Forros y protección / Forros | PAQ | 3.50 | 5.20 | 49 % | | Tamaño: A4; Material: Vinilo |
| LIB-0041 | Micas A4 paquete x10 | Vinifan | Forros y protección / Micas | PAQ | 3.00 | 4.50 | 50 % | | Tamaño: A4 |
| LIB-0042 | Etiquetas escolares x24 | Vinifan | Forros y protección / Etiquetas | PAQ | 1.40 | 2.20 | 57 % | | |
| LIB-0043 | Razonamiento Matemático – preuniversitario | Editorial San Marcos | Libros / Preuniversitarios | UND | 26.00 | 35.00 | 35 % | | Autor: Equipo académico; Editorial: San Marcos; Edición: 2026 |
| LIB-0044 | Aritmética – teoría y práctica | Editorial Lumbreras | Libros / Preuniversitarios | UND | 29.00 | 38.00 | 31 % | | Autor: Equipo académico; Editorial: Lumbreras; Edición: 2026 |
| LIB-0045 | Compendio de Álgebra | Ediciones Rubiños | Libros / Preuniversitarios | UND | 22.00 | 29.90 | 36 % | | Autor: Equipo académico; Editorial: Rubiños; Edición: 2025 |
| LIB-0046 | Comprensión lectora 3.er grado | Editorial Coveñas | Libros / Plan lector | UND | 13.50 | 18.90 | 40 % | | Editorial: Coveñas; Edición: 2026 |
| LIB-0047 | Plan lector: Cuentos peruanos | Corefo | Libros / Plan lector | UND | 16.00 | 22.50 | 41 % | | Editorial: Corefo; Edición: 2026 |
| LIB-0048 | Tradiciones peruanas (selección) | PEISA | Libros / Literatura peruana | UND | 15.90 | 21.90 | 38 % | | Autor: Ricardo Palma; Editorial: PEISA |
| LIB-0049 | Antología de poesía peruana | Fondo Editorial PUCP | Libros / Literatura peruana | UND | 17.50 | 23.90 | 37 % | | Editorial: Fondo Editorial PUCP |
| SRV-0001 | Fotocopia B/N A4 (10 hojas) | Librería Bazar RGE | Servicios / Fotocopias | SERV | 0.65 | 1.00 | 54 % | | servicio, sin stock |
| SRV-0002 | Impresión a color A4 | Librería Bazar RGE | Servicios / Impresiones | SERV | 0.65 | 1.00 | 54 % | | servicio, sin stock |
| SRV-0003 | Anillado hasta 100 hojas | Librería Bazar RGE | Servicios / Anillados | SERV | 2.40 | 3.50 | 46 % | | servicio, sin stock |

- **Con fecha de vencimiento** (todas posteriores al 25/11/2026): témperas, goma, silicona y plastilina.
- **Stock mínimo:** 10 a 30 según el producto. Al final se fija para que **al menos 3 productos queden por debajo** de su mínimo, sin stock negativo, y probar la alerta.
- **Ventas** (S/ 10 a S/ 50): con estos precios se combinan de 1 a 5 líneas de 1 a 10 unidades; un libro de S/ 35–38 puede ir solo.
- **Compras** (S/ 150 a S/ 350): de 2 a 6 líneas con cantidades mayoristas (12, 24, 36, 50…) al precio de compra.

## 5. Archivos y resultado

| Archivo | Para qué |
|---|---|
| `generar_seed.js` | Generador determinista (Node.js, semilla fija, sin dependencias). `node generar_seed.js` vuelve a crear el `.sql` idéntico. |
| `seed_libreria_rge.sql` | Carga completa en una transacción (`TRY…CATCH` + `ROLLBACK`). Limpia todo y reinicia los `IDENTITY` antes de cargar. |
| `verificar_seed.sql` | Conteo por tabla, 34 controles (todos deben dar **OK**) y series vs. último número emitido. |

Una vez [creada la base de pruebas](../../README.md#3-crear-y-poblar-la-base-de-datos), ejecuta desde la raíz del proyecto:

```powershell
dotnet build backend/LibreriaRGE.Api
pwsh -File database/Configurar-Semilla.ps1 -Tipo Demo
sqlcmd -S '(localdb)\MSSQLLocalDB' -E -b -f 65001 -i database/seed/verificar_seed.sql
```

Si la base ya tiene ventas o compras, el script de carga se detiene y no borra nada; para reemplazarlas hay que cambiar `@Limpiar` a `1` en la primera parte del script.

### Registros cargados

| Tabla | Registros | | Tabla | Registros |
|---|---:|---|---|---:|
| Usuario | 4 | | Cliente | 16 (10 DNI, 6 RUC) |
| Categoria | 9 | | Proveedor | 6 |
| Subcategoria | 30 | | Configuracion | 5 |
| Marca | 14 | | Serie | 4 |
| UnidadMedida | 10 | | Compra | 28 (1 anulada) |
| Producto | 52 (3 servicios) | | DetalleCompra | 96 |
| ProductoAtributo | 54 | | Venta | 142 (114 boletas, 28 facturas, 3 anuladas) |
| FormaPago | 5 | | DetalleVenta | 372 |

- **Ventas:** S/ 10.00 a S/ 50.00. **Compras:** S/ 159.00 a S/ 349.90. Ninguna fuera de rango.
- **Compras por mes:** septiembre 10, octubre 9, noviembre 9.
- **Series:** venta B001 = 114, F001 = 28; compra B001 = 9, F001 = 19.
- **17 productos** quedan bajo su stock mínimo, algunos agotados, para probar la alerta. Ninguno tiene stock negativo en ningún momento del historial.

### Usuarios de prueba

| Usuario | Rol |
|---|---|
| `admin` | Administrador |
| `cvasquez` | Vendedor |
| `lparedes` | Vendedor |
| `jhuaman` | Compras |

El script solicita una contraseña para cada cuenta. Para usar otro servidor de pruebas, agrega `-Servidor`.

### Verificado
- En una base nueva de prueba: el script carga sin errores y `verificar_seed.sql` da **34 de 34 OK**.
- Ejecutarlo de nuevo se detiene con el aviso; con `@Limpiar = 1` recarga todo igual.
- El generador produce el mismo archivo en cada ejecución (mismo hash).
- En la API: los 4 usuarios inician sesión con su rol, y una boleta nueva sale `B001-000115`, justo después de la última cargada.
