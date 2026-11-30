/* =====================================================================
   Librería Bazar RGE - Verificación de los datos de prueba
   Ejecutar después de seed_libreria_rge.sql:
     sqlcmd -S "(localdb)\MSSQLLocalDB" -f 65001 -i verificar_seed.sql
   Muestra 2 tablas: conteo por tabla y controles (Resultado debe ser OK en todos).
   ===================================================================== */
USE LibreriaRGE;
SET NOCOUNT ON;

-- 1. Conteo de registros por tabla
SELECT Tabla, Registros FROM (VALUES
    ('Usuario',          (SELECT COUNT(*) FROM Usuario)),
    ('Categoria',        (SELECT COUNT(*) FROM Categoria)),
    ('Subcategoria',     (SELECT COUNT(*) FROM Subcategoria)),
    ('Marca',            (SELECT COUNT(*) FROM Marca)),
    ('UnidadMedida',     (SELECT COUNT(*) FROM UnidadMedida)),
    ('Producto',         (SELECT COUNT(*) FROM Producto)),
    ('ProductoAtributo', (SELECT COUNT(*) FROM ProductoAtributo)),
    ('FormaPago',        (SELECT COUNT(*) FROM FormaPago)),
    ('Cliente',          (SELECT COUNT(*) FROM Cliente)),
    ('Proveedor',        (SELECT COUNT(*) FROM Proveedor)),
    ('Configuracion',    (SELECT COUNT(*) FROM Configuracion)),
    ('Serie',            (SELECT COUNT(*) FROM Serie)),
    ('Compra',           (SELECT COUNT(*) FROM Compra)),
    ('DetalleCompra',    (SELECT COUNT(*) FROM DetalleCompra)),
    ('Venta',            (SELECT COUNT(*) FROM Venta)),
    ('DetalleVenta',     (SELECT COUNT(*) FROM DetalleVenta))
) AS t (Tabla, Registros);

-- 2. Controles. "Valor" es lo encontrado; "Esperado" lo que debe salir.
WITH
SumaVenta AS (SELECT IdVenta, SUM(SubTotal) AS Suma, COUNT(*) AS Lineas FROM DetalleVenta GROUP BY IdVenta),
SumaCompra AS (SELECT IdCompra, SUM(SubTotal) AS Suma, COUNT(*) AS Lineas FROM DetalleCompra GROUP BY IdCompra),
Correlativos AS (
    SELECT 'VENTA' AS Ambito, Serie, COUNT(*) AS Cantidad, COUNT(DISTINCT Numero) AS Distintos, MIN(Numero) AS Primero, MAX(Numero) AS Ultimo FROM Venta GROUP BY Serie
    UNION ALL
    SELECT 'COMPRA', Serie, COUNT(*), COUNT(DISTINCT Numero), MIN(Numero), MAX(Numero) FROM Compra GROUP BY Serie),
Movimientos AS (
    SELECT p.IdProducto, p.Stock, p.TipoProducto,
           ISNULL((SELECT SUM(d.Cantidad) FROM DetalleCompra d JOIN Compra c ON c.IdCompra = d.IdCompra
                   WHERE d.IdProducto = p.IdProducto AND c.Estado = 'Emitido'), 0) AS Comprado,
           ISNULL((SELECT SUM(d.Cantidad) FROM DetalleVenta d JOIN Venta v ON v.IdVenta = d.IdVenta
                   WHERE d.IdProducto = p.IdProducto AND v.Estado = 'Emitido'), 0) AS Vendido
    FROM Producto p),
-- Stock en el tiempo: compras (+) y ventas (-) emitidas, más las anuladas mientras estuvieron vigentes
Kardex AS (
    SELECT d.IdProducto, c.Fecha, d.Cantidad AS Mov FROM DetalleCompra d JOIN Compra c ON c.IdCompra = d.IdCompra WHERE c.Estado = 'Emitido'
    UNION ALL SELECT d.IdProducto, v.Fecha, -d.Cantidad FROM DetalleVenta d JOIN Venta v ON v.IdVenta = d.IdVenta
    UNION ALL SELECT d.IdProducto, v.FechaAnulacion, d.Cantidad FROM DetalleVenta d JOIN Venta v ON v.IdVenta = d.IdVenta WHERE v.Estado = 'Anulado'),
StockEnElTiempo AS (
    SELECT k.IdProducto, SUM(k.Mov) OVER (PARTITION BY k.IdProducto ORDER BY k.Fecha, k.Mov DESC ROWS UNBOUNDED PRECEDING) AS Saldo
    FROM Kardex k JOIN Producto p ON p.IdProducto = k.IdProducto WHERE p.TipoProducto = 'FISICO')
SELECT Control, Valor, Esperado, CASE WHEN Ok = 1 THEN 'OK' ELSE 'ERROR' END AS Resultado
FROM (
    SELECT 'Venta: MIN(Total)' AS Control, CAST(MIN(Total) AS VARCHAR(20)) AS Valor, '>= 10.00' AS Esperado, CASE WHEN MIN(Total) >= 10 THEN 1 ELSE 0 END AS Ok FROM Venta
    UNION ALL SELECT 'Venta: MAX(Total)', CAST(MAX(Total) AS VARCHAR(20)), '<= 50.00', CASE WHEN MAX(Total) <= 50 THEN 1 ELSE 0 END FROM Venta
    UNION ALL SELECT 'Compra: MIN(Total)', CAST(MIN(Total) AS VARCHAR(20)), '>= 150.00', CASE WHEN MIN(Total) >= 150 THEN 1 ELSE 0 END FROM Compra
    UNION ALL SELECT 'Compra: MAX(Total)', CAST(MAX(Total) AS VARCHAR(20)), '<= 350.00', CASE WHEN MAX(Total) <= 350 THEN 1 ELSE 0 END FROM Compra
    UNION ALL SELECT 'Ventas fuera de rango', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END FROM Venta WHERE Total NOT BETWEEN 10 AND 50
    UNION ALL SELECT 'Compras fuera de rango', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END FROM Compra WHERE Total NOT BETWEEN 150 AND 350
    UNION ALL SELECT 'Ventas con 1 a 5 líneas (fuera)', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END FROM SumaVenta WHERE Lineas NOT BETWEEN 1 AND 5
    UNION ALL SELECT 'Compras con 2 a 6 líneas (fuera)', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END FROM SumaCompra WHERE Lineas NOT BETWEEN 2 AND 6
    UNION ALL SELECT 'Correlativos duplicados', CAST(ISNULL(SUM(Cantidad - Distintos), 0) AS VARCHAR(20)), '0', CASE WHEN ISNULL(SUM(Cantidad - Distintos), 0) = 0 THEN 1 ELSE 0 END FROM Correlativos
    UNION ALL SELECT 'Correlativos con saltos', CAST(ISNULL(SUM(Ultimo - Primero + 1 - Distintos + (Primero - 1)), 0) AS VARCHAR(20)), '0', CASE WHEN ISNULL(SUM(Ultimo - Primero + 1 - Distintos + (Primero - 1)), 0) = 0 THEN 1 ELSE 0 END FROM Correlativos
    UNION ALL SELECT 'Correlativo fuera de orden cronológico', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END
        FROM Venta a JOIN Venta b ON a.Serie = b.Serie AND a.Numero < b.Numero AND a.Fecha > b.Fecha
    UNION ALL SELECT 'Serie: UltimoNumero <> último emitido', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END
        FROM Serie s LEFT JOIN Correlativos c ON c.Ambito = s.Ambito AND c.Serie = s.Serie WHERE s.UltimoNumero <> ISNULL(c.Ultimo, 0)
    UNION ALL SELECT 'Ventas: Total <> suma de detalles', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END FROM Venta v JOIN SumaVenta s ON s.IdVenta = v.IdVenta WHERE v.Total <> s.Suma
    UNION ALL SELECT 'Compras: Total <> suma de detalles', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END FROM Compra c JOIN SumaCompra s ON s.IdCompra = c.IdCompra WHERE c.Total <> s.Suma
    UNION ALL SELECT 'Comprobantes: Total <> Subtotal + IGV', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END
        FROM (SELECT Total, Subtotal, Igv FROM Venta UNION ALL SELECT Total, Subtotal, Igv FROM Compra) x WHERE Total <> Subtotal + Igv OR Igv <> Total - ROUND(Total / 1.18, 2)
    UNION ALL SELECT 'Detalle: SubTotal <> cantidad x precio', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END
        FROM (SELECT Cantidad, PrecioUnitario, SubTotal FROM DetalleVenta UNION ALL SELECT Cantidad, PrecioUnitario, SubTotal FROM DetalleCompra) d WHERE SubTotal <> Cantidad * PrecioUnitario
    UNION ALL SELECT 'Ventas con precio <> precio de venta', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END FROM DetalleVenta d JOIN Producto p ON p.IdProducto = d.IdProducto WHERE d.PrecioUnitario <> p.PrecioVenta
    UNION ALL SELECT 'Compras con precio <> precio de compra', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END FROM DetalleCompra d JOIN Producto p ON p.IdProducto = d.IdProducto WHERE d.PrecioUnitario <> p.PrecioCompra
    UNION ALL SELECT 'Productos con stock negativo', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END FROM Producto WHERE Stock < 0
    UNION ALL SELECT 'Stock <> compras - ventas (inicial 0)', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END
        FROM Movimientos WHERE (TipoProducto = 'FISICO' AND Stock <> Comprado - Vendido) OR (TipoProducto = 'SERVICIO' AND Stock <> 0)
    UNION ALL SELECT 'Stock negativo en algún momento', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END FROM StockEnElTiempo WHERE Saldo < 0
    UNION ALL SELECT 'Servicios en compras', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END FROM DetalleCompra d JOIN Producto p ON p.IdProducto = d.IdProducto WHERE p.TipoProducto = 'SERVICIO'
    UNION ALL SELECT 'Productos bajo su stock mínimo', CAST(COUNT(*) AS VARCHAR(20)), '>= 3', CASE WHEN COUNT(*) >= 3 THEN 1 ELSE 0 END FROM Producto WHERE TipoProducto = 'FISICO' AND Stock < StockMinimo
    UNION ALL SELECT 'Precio de venta <= compra o margen fuera de 20-60 %', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END
        FROM Producto WHERE PrecioVenta <= PrecioCompra OR (PrecioVenta - PrecioCompra) / PrecioCompra NOT BETWEEN 0.20 AND 0.60
    UNION ALL SELECT 'Productos con precio de venta > 25 (máx. 3)', CAST(COUNT(*) AS VARCHAR(20)), '<= 3', CASE WHEN COUNT(*) <= 3 THEN 1 ELSE 0 END FROM Producto WHERE PrecioVenta > 25
    UNION ALL SELECT 'Vencimientos no futuros', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END FROM Producto WHERE FechaVencimiento <= '2026-11-25'
    UNION ALL SELECT 'Facturas sin cliente o RUC inválido', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END
        FROM Venta v LEFT JOIN Cliente c ON c.IdCliente = v.IdCliente
        WHERE v.TipoComprobante = 'F' AND (c.IdCliente IS NULL OR c.TipoDocumento <> 'RUC' OR LEN(c.NumeroDocumento) <> 11 OR LEFT(c.NumeroDocumento, 2) NOT IN ('10', '20'))
    UNION ALL SELECT 'Ventas registradas por usuario Compras', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END FROM Venta v JOIN Usuario u ON u.IdUsuario = v.IdUsuarioCreacion WHERE u.Rol NOT IN ('Administrador', 'Vendedor')
    UNION ALL SELECT 'Compras registradas por usuario Vendedor', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END FROM Compra c JOIN Usuario u ON u.IdUsuario = c.IdUsuarioCreacion WHERE u.Rol NOT IN ('Administrador', 'Compras')
    UNION ALL SELECT 'Anulados sin motivo, usuario o fecha', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END
        FROM (SELECT Estado, MotivoAnulacion, IdUsuarioAnulacion, FechaAnulacion FROM Venta UNION ALL SELECT Estado, MotivoAnulacion, IdUsuarioAnulacion, FechaAnulacion FROM Compra) x
        WHERE Estado = 'Anulado' AND (MotivoAnulacion IS NULL OR IdUsuarioAnulacion IS NULL OR FechaAnulacion IS NULL)
    UNION ALL SELECT 'Ventas anuladas', CAST(COUNT(*) AS VARCHAR(20)), '2 a 3', CASE WHEN COUNT(*) BETWEEN 2 AND 3 THEN 1 ELSE 0 END FROM Venta WHERE Estado = 'Anulado'
    UNION ALL SELECT 'Compras anuladas', CAST(COUNT(*) AS VARCHAR(20)), '1', CASE WHEN COUNT(*) = 1 THEN 1 ELSE 0 END FROM Compra WHERE Estado = 'Anulado'
    UNION ALL SELECT 'Fechas fuera de 01/09-24/11, 08-20 h o en domingo', CAST(COUNT(*) AS VARCHAR(20)), '0', CASE WHEN COUNT(*) = 0 THEN 1 ELSE 0 END
        FROM (SELECT Fecha FROM Venta UNION ALL SELECT Fecha FROM Compra) x
        WHERE Fecha < '2026-09-01' OR Fecha >= '2026-11-25' OR DATEPART(HOUR, Fecha) NOT BETWEEN 8 AND 19 OR DATENAME(WEEKDAY, Fecha) IN ('Sunday', 'domingo')
    UNION ALL SELECT 'Proporción de facturas en ventas (%)', CAST(CAST(100.0 * SUM(CASE WHEN TipoComprobante = 'F' THEN 1 ELSE 0 END) / COUNT(*) AS DECIMAL(5, 1)) AS VARCHAR(20)), '≈ 20', 1 FROM Venta
) controles;

-- 3. Último correlativo de la tabla de series vs. último número emitido
SELECT s.Ambito, s.Serie, s.UltimoNumero AS UltimoEnSerie,
       CASE s.Ambito WHEN 'VENTA' THEN (SELECT MAX(Numero) FROM Venta v WHERE v.Serie = s.Serie)
                     ELSE (SELECT MAX(Numero) FROM Compra c WHERE c.Serie = s.Serie) END AS UltimoEmitido
FROM Serie s ORDER BY s.Ambito DESC, s.Serie;
