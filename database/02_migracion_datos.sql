/* =====================================================================
   Librería Bazar RGE - Fase 1
   02_migracion_datos.sql : copia los datos de LibreriaBazarT1 (sistema
   anterior) a LibreriaRGE. Solo LEE de la base anterior, no la cambia.
   Ejecutar UNA vez, después de 01_esquema.sql y antes de 03_semilla.sql.
   Si no tienes datos anteriores, sáltate este script.
   Usar Configurar-Semilla.ps1 o definir RGE_SEED_ADMIN_HASH con BCrypt.
   ===================================================================== */
SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET XACT_ABORT ON;   -- cualquier error revierte toda la migración
GO
USE LibreriaRGE;
GO
IF EXISTS (SELECT 1 FROM Producto) OR EXISTS (SELECT 1 FROM Venta)
BEGIN
    RAISERROR('LibreriaRGE ya tiene datos: la migración ya se ejecutó.', 16, 1);
    SET NOEXEC ON;
END
GO
BEGIN TRANSACTION;

/* 1. Categorías (si hubiera nombres repetidos se les agrega el Id) */
SET IDENTITY_INSERT Categoria ON;
INSERT INTO Categoria (IdCategoria, Nombre, Activo)
SELECT IdCategoria,
       CASE WHEN ROW_NUMBER() OVER (PARTITION BY LTRIM(RTRIM(Nombre)) ORDER BY IdCategoria) = 1
            THEN LTRIM(RTRIM(Nombre))
            ELSE LTRIM(RTRIM(Nombre)) + ' (' + CAST(IdCategoria AS VARCHAR(6)) + ')' END,
       1
FROM LibreriaBazarT1.dbo.categoria;
SET IDENTITY_INSERT Categoria OFF;

-- Productos sin categoría -> "Sin categoría"
IF EXISTS (SELECT 1 FROM LibreriaBazarT1.dbo.producto WHERE IdCategoria IS NULL)
   AND NOT EXISTS (SELECT 1 FROM Categoria WHERE Nombre = N'Sin categoría')
    INSERT INTO Categoria (Nombre) VALUES (N'Sin categoría');

/* 2. Formas de pago */
SET IDENTITY_INSERT FormaPago ON;
INSERT INTO FormaPago (IdFormaPago, Descripcion, Activo)
SELECT IdFormaPago,
       CASE WHEN ROW_NUMBER() OVER (PARTITION BY LTRIM(RTRIM(Descripcion)) ORDER BY IdFormaPago) = 1
            THEN LTRIM(RTRIM(Descripcion))
            ELSE LTRIM(RTRIM(Descripcion)) + ' (' + CAST(IdFormaPago AS VARCHAR(6)) + ')' END,
       1
FROM LibreriaBazarT1.dbo.FormaPago;
SET IDENTITY_INSERT FormaPago OFF;

/* 3. Marca y unidad por defecto para los productos existentes */
IF NOT EXISTS (SELECT 1 FROM Marca WHERE Nombre = N'Genérica')
    INSERT INTO Marca (Nombre) VALUES (N'Genérica');
IF NOT EXISTS (SELECT 1 FROM UnidadMedida WHERE Nombre = N'Unidad')
    INSERT INTO UnidadMedida (Nombre, Abreviatura) VALUES (N'Unidad', N'UND');

DECLARE @IdMarca SMALLINT  = (SELECT IdMarca  FROM Marca        WHERE Nombre = N'Genérica');
DECLARE @IdUnidad SMALLINT = (SELECT IdUnidad FROM UnidadMedida WHERE Nombre = N'Unidad');
DECLARE @IdSinCat SMALLINT = (SELECT IdCategoria FROM Categoria WHERE Nombre = N'Sin categoría');

/* 4. Productos: SKU P0001..., tipo normalizado, stock nunca negativo */
SET IDENTITY_INSERT Producto ON;
INSERT INTO Producto (IdProducto, Codigo, Nombre, Descripcion, PrecioCompra, PrecioVenta,
                      Stock, StockMinimo, FechaVencimiento, TipoProducto, AfectoIgv,
                      IdCategoria, IdMarca, IdUnidad, Activo)
SELECT p.IdProducto,
       'P' + RIGHT('0000' + CAST(p.IdProducto AS VARCHAR(5)), 4),
       p.Nombre,
       p.Descripcion,
       CASE WHEN p.PrecioCompra > 0 AND p.PrecioCompra <= p.PrecioVenta THEN p.PrecioCompra END,
       p.PrecioVenta,
       CASE WHEN UPPER(p.TipoProducto) LIKE 'SERV%' OR p.Stock < 0 THEN 0 ELSE p.Stock END,
       0,
       CAST(p.FechaVencimiento AS DATE),
       CASE WHEN UPPER(p.TipoProducto) LIKE 'SERV%' THEN 'SERVICIO' ELSE 'FISICO' END,
       1,
       ISNULL(p.IdCategoria, @IdSinCat),
       @IdMarca, @IdUnidad, 1
FROM LibreriaBazarT1.dbo.producto p;
SET IDENTITY_INSERT Producto OFF;

/* 5. Usuarios: la clave anterior está en texto plano. Se copia tal cual y la
      API la convierte a BCrypt en el primer inicio de sesión correcto
      (si la clave guardada no empieza con '$2'). */
SET IDENTITY_INSERT Usuario ON;
INSERT INTO Usuario (IdUsuario, NombreUsuario, NombreCompleto, Clave, Rol, Activo, IntentosFallidos, BloqueadoHasta)
SELECT IdUsuario, NombreUsuario, NombreUsuario, Clave,
       CASE WHEN Rol IN ('Administrador','Vendedor','Compras') THEN Rol ELSE 'Vendedor' END,
       1, 0, NULL
FROM LibreriaBazarT1.dbo.usuario;
SET IDENTITY_INSERT Usuario OFF;

-- Las ventas/compras antiguas no guardaban usuario: se atribuyen al primer administrador
DECLARE @IdAdmin INT = (SELECT MIN(IdUsuario) FROM Usuario WHERE Rol = 'Administrador');
IF @IdAdmin IS NULL
BEGIN
    DECLARE @HashAdmin NVARCHAR(255) = '$(RGE_SEED_ADMIN_HASH)';
    IF LEN(@HashAdmin) <> 60 OR @HashAdmin NOT LIKE '$2[aby]$%'
        THROW 50001, 'Se requiere un hash BCrypt para el administrador inicial.', 1;

    INSERT INTO Usuario (NombreUsuario, NombreCompleto, Clave, Rol)
    VALUES ('admin', N'Administrador', @HashAdmin, 'Administrador');
    SET @IdAdmin = SCOPE_IDENTITY();
END

/* 6. Ventas: todas pasan como BOLETA B001, numeradas por fecha.
      IGV 18 % incluido en el total (Subtotal = Total / 1.18). */
SET IDENTITY_INSERT Venta ON;
INSERT INTO Venta (IdVenta, TipoComprobante, Serie, Numero, Fecha, IdCliente, IdFormaPago,
                   PorcentajeIgv, Subtotal, Igv, Total, Estado, IdUsuarioCreacion, FechaCreacion)
SELECT v.IdVenta, 'B', 'B001',
       ROW_NUMBER() OVER (ORDER BY v.Fecha, v.IdVenta),
       v.Fecha, NULL, v.IdFormaPago,
       18.00,
       ROUND(v.Total / 1.18, 2),
       v.Total - ROUND(v.Total / 1.18, 2),
       v.Total, 'Emitido', @IdAdmin, v.Fecha
FROM LibreriaBazarT1.dbo.venta v
WHERE v.Total > 0;
SET IDENTITY_INSERT Venta OFF;

SET IDENTITY_INSERT DetalleVenta ON;
INSERT INTO DetalleVenta (IdDetalleVenta, IdVenta, IdProducto, Cantidad, PrecioUnitario, SubTotal)
SELECT d.IdDetalleVenta, d.IdVenta, d.IdProducto, d.Cantidad, d.PrecioUnitario, d.Cantidad * d.PrecioUnitario
FROM LibreriaBazarT1.dbo.detalleVenta d
WHERE d.IdVenta IN (SELECT IdVenta FROM Venta);
SET IDENTITY_INSERT DetalleVenta OFF;

/* 7. Compras: pasan como BOLETA B001 (serie de COMPRA), sin proveedor ni forma de pago. */
SET IDENTITY_INSERT Compra ON;
INSERT INTO Compra (IdCompra, TipoComprobante, Serie, Numero, Fecha, IdProveedor, IdFormaPago,
                    PorcentajeIgv, Subtotal, Igv, Total, Estado, IdUsuarioCreacion, FechaCreacion)
SELECT c.IdCompra, 'B', 'B001',
       ROW_NUMBER() OVER (ORDER BY c.Fecha, c.IdCompra),
       c.Fecha, NULL, NULL,
       18.00,
       ROUND(c.Total / 1.18, 2),
       c.Total - ROUND(c.Total / 1.18, 2),
       c.Total, 'Emitido', @IdAdmin, c.Fecha
FROM LibreriaBazarT1.dbo.compra c
WHERE c.Total > 0;
SET IDENTITY_INSERT Compra OFF;

SET IDENTITY_INSERT DetalleCompra ON;
INSERT INTO DetalleCompra (IdDetalleCompra, IdCompra, IdProducto, Cantidad, PrecioUnitario, SubTotal)
SELECT d.IdDetalleCompra, d.IdCompra, d.IdProducto, d.Cantidad, d.PrecioUnitario, d.Cantidad * d.PrecioUnitario
FROM LibreriaBazarT1.dbo.detalleCompra d
WHERE d.IdCompra IN (SELECT IdCompra FROM Compra);
SET IDENTITY_INSERT DetalleCompra OFF;

COMMIT TRANSACTION;
GO
SET NOEXEC OFF;
GO
/* Resumen: compara registros origen vs. destino */
SELECT 'Categorías' AS Tabla, (SELECT COUNT(*) FROM LibreriaBazarT1.dbo.categoria) AS Origen, (SELECT COUNT(*) FROM LibreriaRGE.dbo.Categoria) AS Destino
UNION ALL SELECT 'Formas de pago', (SELECT COUNT(*) FROM LibreriaBazarT1.dbo.FormaPago), (SELECT COUNT(*) FROM LibreriaRGE.dbo.FormaPago)
UNION ALL SELECT 'Productos', (SELECT COUNT(*) FROM LibreriaBazarT1.dbo.producto),  (SELECT COUNT(*) FROM LibreriaRGE.dbo.Producto)
UNION ALL SELECT 'Usuarios',  (SELECT COUNT(*) FROM LibreriaBazarT1.dbo.usuario),   (SELECT COUNT(*) FROM LibreriaRGE.dbo.Usuario)
UNION ALL SELECT 'Ventas',    (SELECT COUNT(*) FROM LibreriaBazarT1.dbo.venta),     (SELECT COUNT(*) FROM LibreriaRGE.dbo.Venta)
UNION ALL SELECT 'Detalle ventas',  (SELECT COUNT(*) FROM LibreriaBazarT1.dbo.detalleVenta),  (SELECT COUNT(*) FROM LibreriaRGE.dbo.DetalleVenta)
UNION ALL SELECT 'Compras',   (SELECT COUNT(*) FROM LibreriaBazarT1.dbo.compra),    (SELECT COUNT(*) FROM LibreriaRGE.dbo.Compra)
UNION ALL SELECT 'Detalle compras', (SELECT COUNT(*) FROM LibreriaBazarT1.dbo.detalleCompra), (SELECT COUNT(*) FROM LibreriaRGE.dbo.DetalleCompra);
GO
