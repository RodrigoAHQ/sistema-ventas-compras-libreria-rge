/* =====================================================================
   Librería Bazar RGE - Fase 1
   01_esquema.sql : crea la base de datos nueva LibreriaRGE y sus tablas.
   La base anterior (LibreriaBazarT1) NO se modifica.
   Ejecutar en SQL Server 2019+ (o LocalDB):
     sqlcmd -S "(localdb)\MSSQLLocalDB" -f 65001 -i 01_esquema.sql
   (-f 65001 = leer el archivo en UTF-8 para que las tildes se guarden bien;
    en SSMS basta con abrir el archivo y ejecutar)
   ===================================================================== */
SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO
IF DB_ID('LibreriaRGE') IS NULL
    CREATE DATABASE LibreriaRGE;
GO
USE LibreriaRGE;
GO

/* ---------------------------- Catálogos ---------------------------- */
CREATE TABLE Categoria (
    IdCategoria  SMALLINT IDENTITY(1,1) CONSTRAINT PK_Categoria PRIMARY KEY,
    Nombre       NVARCHAR(60) NOT NULL CONSTRAINT UQ_Categoria_Nombre UNIQUE,
    Activo       BIT NOT NULL CONSTRAINT DF_Categoria_Activo DEFAULT 1
);

CREATE TABLE Subcategoria (
    IdSubcategoria SMALLINT IDENTITY(1,1) CONSTRAINT PK_Subcategoria PRIMARY KEY,
    IdCategoria    SMALLINT NOT NULL CONSTRAINT FK_Subcategoria_Categoria REFERENCES Categoria(IdCategoria),
    Nombre         NVARCHAR(60) NOT NULL,
    Activo         BIT NOT NULL CONSTRAINT DF_Subcategoria_Activo DEFAULT 1,
    CONSTRAINT UQ_Subcategoria_Nombre UNIQUE (IdCategoria, Nombre)
);

CREATE TABLE Marca (
    IdMarca SMALLINT IDENTITY(1,1) CONSTRAINT PK_Marca PRIMARY KEY,
    Nombre  NVARCHAR(60) NOT NULL CONSTRAINT UQ_Marca_Nombre UNIQUE,
    Activo  BIT NOT NULL CONSTRAINT DF_Marca_Activo DEFAULT 1
);

CREATE TABLE UnidadMedida (
    IdUnidad    SMALLINT IDENTITY(1,1) CONSTRAINT PK_UnidadMedida PRIMARY KEY,
    Nombre      NVARCHAR(30) NOT NULL CONSTRAINT UQ_UnidadMedida_Nombre UNIQUE,
    Abreviatura NVARCHAR(10) NOT NULL CONSTRAINT UQ_UnidadMedida_Abrev UNIQUE,
    Activo      BIT NOT NULL CONSTRAINT DF_UnidadMedida_Activo DEFAULT 1
);

CREATE TABLE FormaPago (
    IdFormaPago SMALLINT IDENTITY(1,1) CONSTRAINT PK_FormaPago PRIMARY KEY,
    Descripcion NVARCHAR(100) NOT NULL CONSTRAINT UQ_FormaPago_Descripcion UNIQUE,
    Activo      BIT NOT NULL CONSTRAINT DF_FormaPago_Activo DEFAULT 1
);

/* ---------------------------- Productos ---------------------------- */
CREATE TABLE Producto (
    IdProducto       SMALLINT IDENTITY(1,1) CONSTRAINT PK_Producto PRIMARY KEY,
    Codigo           NVARCHAR(20)  NOT NULL CONSTRAINT UQ_Producto_Codigo UNIQUE,   -- SKU
    CodigoBarras     NVARCHAR(30)  NULL,
    Nombre           NVARCHAR(100) NOT NULL,
    Descripcion      NVARCHAR(250) NULL,
    PrecioCompra     DECIMAL(8,2)  NULL,
    PrecioVenta      DECIMAL(8,2)  NOT NULL,
    Stock            INT NOT NULL CONSTRAINT DF_Producto_Stock DEFAULT 0,
    StockMinimo      INT NOT NULL CONSTRAINT DF_Producto_StockMinimo DEFAULT 0,
    FechaVencimiento DATE NULL,
    TipoProducto     NVARCHAR(10) NOT NULL,          -- FISICO | SERVICIO
    AfectoIgv        BIT NOT NULL CONSTRAINT DF_Producto_AfectoIgv DEFAULT 1,
    Ubicacion        NVARCHAR(50)  NULL,
    ImagenUrl        NVARCHAR(300) NULL,
    IdCategoria      SMALLINT NOT NULL CONSTRAINT FK_Producto_Categoria    REFERENCES Categoria(IdCategoria),
    IdSubcategoria   SMALLINT NULL     CONSTRAINT FK_Producto_Subcategoria REFERENCES Subcategoria(IdSubcategoria),
    IdMarca          SMALLINT NOT NULL CONSTRAINT FK_Producto_Marca        REFERENCES Marca(IdMarca),
    IdUnidad         SMALLINT NOT NULL CONSTRAINT FK_Producto_Unidad       REFERENCES UnidadMedida(IdUnidad),
    Activo           BIT NOT NULL CONSTRAINT DF_Producto_Activo DEFAULT 1,
    FechaRegistro    DATETIME2(0) NOT NULL CONSTRAINT DF_Producto_FechaRegistro DEFAULT SYSDATETIME(),
    CONSTRAINT CK_Producto_Tipo         CHECK (TipoProducto IN ('FISICO','SERVICIO')),
    CONSTRAINT CK_Producto_PrecioVenta  CHECK (PrecioVenta > 0),
    CONSTRAINT CK_Producto_PrecioCompra CHECK (PrecioCompra IS NULL OR (PrecioCompra > 0 AND PrecioCompra <= PrecioVenta)),
    CONSTRAINT CK_Producto_Stock        CHECK (Stock >= 0 AND StockMinimo >= 0)
);
-- Código de barras único solo cuando se registra
CREATE UNIQUE INDEX UQ_Producto_CodigoBarras ON Producto(CodigoBarras) WHERE CodigoBarras IS NOT NULL;
CREATE INDEX IX_Producto_Nombre ON Producto(Nombre);

-- Atributos específicos por tipo (Autor, Editorial, ISBN, Color, Tamaño, ...)
CREATE TABLE ProductoAtributo (
    IdProductoAtributo INT IDENTITY(1,1) CONSTRAINT PK_ProductoAtributo PRIMARY KEY,
    IdProducto         SMALLINT NOT NULL CONSTRAINT FK_ProductoAtributo_Producto REFERENCES Producto(IdProducto) ON DELETE CASCADE,
    Clave              NVARCHAR(40)  NOT NULL,
    Valor              NVARCHAR(150) NOT NULL,
    CONSTRAINT UQ_ProductoAtributo UNIQUE (IdProducto, Clave)
);

/* ------------------------ Clientes / Proveedores ------------------------ */
CREATE TABLE Cliente (
    IdCliente       INT IDENTITY(1,1) CONSTRAINT PK_Cliente PRIMARY KEY,
    TipoDocumento   NVARCHAR(3)  NOT NULL,                 -- DNI | RUC
    NumeroDocumento NVARCHAR(11) NOT NULL CONSTRAINT UQ_Cliente_Documento UNIQUE,
    Nombre          NVARCHAR(150) NOT NULL,                -- nombres o razón social
    Direccion       NVARCHAR(200) NULL,
    Telefono        NVARCHAR(20)  NULL,
    Activo          BIT NOT NULL CONSTRAINT DF_Cliente_Activo DEFAULT 1,
    CONSTRAINT CK_Cliente_Documento CHECK (
        (TipoDocumento = 'DNI' AND LEN(NumeroDocumento) = 8  AND NumeroDocumento NOT LIKE '%[^0-9]%') OR
        (TipoDocumento = 'RUC' AND LEN(NumeroDocumento) = 11 AND NumeroDocumento NOT LIKE '%[^0-9]%'))
);

CREATE TABLE Proveedor (
    IdProveedor INT IDENTITY(1,1) CONSTRAINT PK_Proveedor PRIMARY KEY,
    Ruc         CHAR(11) NOT NULL CONSTRAINT UQ_Proveedor_Ruc UNIQUE,
    RazonSocial NVARCHAR(150) NOT NULL,
    Telefono    NVARCHAR(20)  NULL,
    Direccion   NVARCHAR(200) NULL,
    Activo      BIT NOT NULL CONSTRAINT DF_Proveedor_Activo DEFAULT 1,
    CONSTRAINT CK_Proveedor_Ruc CHECK (Ruc NOT LIKE '%[^0-9]%')
);

/* ------------------------------ Seguridad ------------------------------ */
CREATE TABLE Usuario (
    IdUsuario        INT IDENTITY(1,1) CONSTRAINT PK_Usuario PRIMARY KEY,
    NombreUsuario    NVARCHAR(50)  NOT NULL CONSTRAINT UQ_Usuario_Nombre UNIQUE,
    NombreCompleto   NVARCHAR(100) NULL,
    Clave            NVARCHAR(255) NOT NULL,              -- hash BCrypt
    Rol              NVARCHAR(20)  NOT NULL,
    Activo           BIT NOT NULL CONSTRAINT DF_Usuario_Activo DEFAULT 1,
    IntentosFallidos INT NOT NULL CONSTRAINT DF_Usuario_Intentos DEFAULT 0,
    BloqueadoHasta   DATETIME2(0) NULL,
    FechaCreacion    DATETIME2(0) NOT NULL CONSTRAINT DF_Usuario_Fecha DEFAULT SYSDATETIME(),
    CONSTRAINT CK_Usuario_Rol CHECK (Rol IN ('Administrador','Vendedor','Compras'))
);

/* ------------------------ Configuración y series ------------------------ */
CREATE TABLE Configuracion (
    Clave NVARCHAR(50)  NOT NULL CONSTRAINT PK_Configuracion PRIMARY KEY,
    Valor NVARCHAR(200) NOT NULL
);

-- Una fila por serie. UltimoNumero se incrementa con UPDLOCK dentro de la
-- transacción de la venta/compra (ver Fase 2, SerieService).
CREATE TABLE Serie (
    IdSerie         SMALLINT IDENTITY(1,1) CONSTRAINT PK_Serie PRIMARY KEY,
    Ambito          NVARCHAR(6) NOT NULL,                 -- VENTA | COMPRA
    TipoComprobante CHAR(1)     NOT NULL,                 -- B | F
    Serie           CHAR(4)     NOT NULL,                 -- B001, F001, ...
    UltimoNumero    INT NOT NULL CONSTRAINT DF_Serie_Ultimo DEFAULT 0,
    Activo          BIT NOT NULL CONSTRAINT DF_Serie_Activo DEFAULT 1,
    CONSTRAINT UQ_Serie UNIQUE (Ambito, Serie),
    CONSTRAINT CK_Serie_Ambito CHECK (Ambito IN ('VENTA','COMPRA')),
    CONSTRAINT CK_Serie_Tipo   CHECK (TipoComprobante IN ('B','F')),
    CONSTRAINT CK_Serie_Formato CHECK (LEFT(Serie,1) = TipoComprobante AND SUBSTRING(Serie,2,3) NOT LIKE '%[^0-9]%'),
    CONSTRAINT CK_Serie_Numero CHECK (UltimoNumero BETWEEN 0 AND 999999)
);

/* -------------------------------- Ventas -------------------------------- */
CREATE TABLE Venta (
    IdVenta            INT IDENTITY(1,1) CONSTRAINT PK_Venta PRIMARY KEY,
    TipoComprobante    CHAR(1) NOT NULL,
    Serie              CHAR(4) NOT NULL,
    Numero             INT     NOT NULL,
    Codigo             AS (Serie + '-' + RIGHT('000000' + CAST(Numero AS VARCHAR(6)), 6)) PERSISTED,
    Fecha              DATETIME2(0) NOT NULL CONSTRAINT DF_Venta_Fecha DEFAULT SYSDATETIME(),
    IdCliente          INT NULL      CONSTRAINT FK_Venta_Cliente   REFERENCES Cliente(IdCliente),
    IdFormaPago        SMALLINT NOT NULL CONSTRAINT FK_Venta_FormaPago REFERENCES FormaPago(IdFormaPago),
    PorcentajeIgv      DECIMAL(5,2)  NOT NULL,             -- copia del IGV vigente al emitir
    Subtotal           DECIMAL(10,2) NOT NULL,
    Igv                DECIMAL(10,2) NOT NULL,
    Total              DECIMAL(10,2) NOT NULL,
    Estado             NVARCHAR(10)  NOT NULL CONSTRAINT DF_Venta_Estado DEFAULT 'Emitido',
    MotivoAnulacion    NVARCHAR(200) NULL,
    IdUsuarioCreacion  INT NOT NULL CONSTRAINT FK_Venta_UsuarioCreacion  REFERENCES Usuario(IdUsuario),
    FechaCreacion      DATETIME2(0) NOT NULL CONSTRAINT DF_Venta_FechaCreacion DEFAULT SYSDATETIME(),
    IdUsuarioAnulacion INT NULL     CONSTRAINT FK_Venta_UsuarioAnulacion REFERENCES Usuario(IdUsuario),
    FechaAnulacion     DATETIME2(0) NULL,
    CONSTRAINT UQ_Venta_Comprobante UNIQUE (TipoComprobante, Serie, Numero),
    CONSTRAINT CK_Venta_Tipo    CHECK (TipoComprobante IN ('B','F') AND LEFT(Serie,1) = TipoComprobante),
    CONSTRAINT CK_Venta_Numero  CHECK (Numero BETWEEN 1 AND 999999),
    CONSTRAINT CK_Venta_Estado  CHECK (Estado IN ('Emitido','Anulado')),
    CONSTRAINT CK_Venta_Factura CHECK (TipoComprobante = 'B' OR IdCliente IS NOT NULL),
    CONSTRAINT CK_Venta_Montos  CHECK (Total > 0 AND Subtotal >= 0 AND Igv >= 0)
);
CREATE INDEX IX_Venta_Fecha ON Venta(Fecha);
CREATE INDEX IX_Venta_Usuario ON Venta(IdUsuarioCreacion);

CREATE TABLE DetalleVenta (
    IdDetalleVenta INT IDENTITY(1,1) CONSTRAINT PK_DetalleVenta PRIMARY KEY,
    IdVenta        INT      NOT NULL CONSTRAINT FK_DetalleVenta_Venta    REFERENCES Venta(IdVenta),
    IdProducto     SMALLINT NOT NULL CONSTRAINT FK_DetalleVenta_Producto REFERENCES Producto(IdProducto),
    Cantidad       INT NOT NULL,
    PrecioUnitario DECIMAL(10,2) NOT NULL,
    SubTotal       DECIMAL(10,2) NOT NULL,
    CONSTRAINT CK_DetalleVenta CHECK (Cantidad > 0 AND PrecioUnitario > 0)
);
CREATE INDEX IX_DetalleVenta_Venta ON DetalleVenta(IdVenta);

/* -------------------------------- Compras -------------------------------- */
CREATE TABLE Compra (
    IdCompra              INT IDENTITY(1,1) CONSTRAINT PK_Compra PRIMARY KEY,
    TipoComprobante       CHAR(1) NOT NULL,
    Serie                 CHAR(4) NOT NULL,
    Numero                INT     NOT NULL,
    Codigo                AS (Serie + '-' + RIGHT('000000' + CAST(Numero AS VARCHAR(6)), 6)) PERSISTED,
    NroDocumentoProveedor NVARCHAR(20) NULL,               -- comprobante físico del proveedor
    Fecha                 DATETIME2(0) NOT NULL CONSTRAINT DF_Compra_Fecha DEFAULT SYSDATETIME(),
    IdProveedor           INT NULL      CONSTRAINT FK_Compra_Proveedor REFERENCES Proveedor(IdProveedor),
    IdFormaPago           SMALLINT NULL CONSTRAINT FK_Compra_FormaPago REFERENCES FormaPago(IdFormaPago), -- NULL solo en compras históricas
    PorcentajeIgv         DECIMAL(5,2)  NOT NULL,
    Subtotal              DECIMAL(10,2) NOT NULL,
    Igv                   DECIMAL(10,2) NOT NULL,
    Total                 DECIMAL(10,2) NOT NULL,
    Estado                NVARCHAR(10)  NOT NULL CONSTRAINT DF_Compra_Estado DEFAULT 'Emitido',
    MotivoAnulacion       NVARCHAR(200) NULL,
    IdUsuarioCreacion     INT NOT NULL CONSTRAINT FK_Compra_UsuarioCreacion  REFERENCES Usuario(IdUsuario),
    FechaCreacion         DATETIME2(0) NOT NULL CONSTRAINT DF_Compra_FechaCreacion DEFAULT SYSDATETIME(),
    IdUsuarioAnulacion    INT NULL     CONSTRAINT FK_Compra_UsuarioAnulacion REFERENCES Usuario(IdUsuario),
    FechaAnulacion        DATETIME2(0) NULL,
    CONSTRAINT UQ_Compra_Comprobante UNIQUE (TipoComprobante, Serie, Numero),
    CONSTRAINT CK_Compra_Tipo    CHECK (TipoComprobante IN ('B','F') AND LEFT(Serie,1) = TipoComprobante),
    CONSTRAINT CK_Compra_Numero  CHECK (Numero BETWEEN 1 AND 999999),
    CONSTRAINT CK_Compra_Estado  CHECK (Estado IN ('Emitido','Anulado')),
    CONSTRAINT CK_Compra_Factura CHECK (TipoComprobante = 'B' OR IdProveedor IS NOT NULL),
    CONSTRAINT CK_Compra_Montos  CHECK (Total > 0 AND Subtotal >= 0 AND Igv >= 0)
);
CREATE INDEX IX_Compra_Fecha ON Compra(Fecha);

CREATE TABLE DetalleCompra (
    IdDetalleCompra INT IDENTITY(1,1) CONSTRAINT PK_DetalleCompra PRIMARY KEY,
    IdCompra        INT      NOT NULL CONSTRAINT FK_DetalleCompra_Compra   REFERENCES Compra(IdCompra),
    IdProducto      SMALLINT NOT NULL CONSTRAINT FK_DetalleCompra_Producto REFERENCES Producto(IdProducto),
    Cantidad        INT NOT NULL,
    PrecioUnitario  DECIMAL(10,2) NOT NULL,
    SubTotal        DECIMAL(10,2) NOT NULL,
    CONSTRAINT CK_DetalleCompra CHECK (Cantidad > 0 AND PrecioUnitario > 0)
);
CREATE INDEX IX_DetalleCompra_Compra ON DetalleCompra(IdCompra);
GO
PRINT 'Esquema LibreriaRGE creado.';
