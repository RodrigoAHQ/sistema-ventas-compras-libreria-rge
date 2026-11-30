/* =====================================================================
   Librería Bazar RGE - Fase 1
   03_semilla.sql : datos base. Se puede ejecutar varias veces
   (solo inserta lo que falta) y sirve tanto con datos migrados como
   en una instalación nueva.
   Usar Configurar-Semilla.ps1 o definir RGE_SEED_ADMIN_HASH con BCrypt.
   ===================================================================== */
SET NOCOUNT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO
USE LibreriaRGE;
GO

DECLARE @HashAdmin NVARCHAR(255) = '$(RGE_SEED_ADMIN_HASH)';
IF NOT EXISTS (SELECT 1 FROM Usuario WHERE Rol = 'Administrador')
   AND (LEN(@HashAdmin) <> 60 OR @HashAdmin NOT LIKE '$2[aby]$%')
    THROW 50001, 'Se requiere un hash BCrypt para el administrador inicial.', 1;

/* Configuración (editable luego por el administrador) */
MERGE Configuracion AS t
USING (VALUES
    ('IGV',               '18'),                                  -- % ingresado por el usuario
    ('EmpresaNombre',     N'Librería Bazar RGE'),
    ('EmpresaRuc',        '00000000000'),                        -- reemplazar por el RUC real
    ('EmpresaDireccion',  N'Trujillo, La Libertad'),
    ('EmpresaTelefono',   '000000000')
) AS s (Clave, Valor)
ON t.Clave = s.Clave
WHEN NOT MATCHED THEN INSERT (Clave, Valor) VALUES (s.Clave, s.Valor);

/* Unidades de medida */
MERGE UnidadMedida AS t
USING (VALUES
    (N'Unidad', N'UND'), (N'Paquete', N'PAQ'), (N'Caja', N'CJA'),
    (N'Docena', N'DOC'), (N'Resma', N'RSM'),  (N'Ciento', N'CTO'),
    (N'Servicio', N'SERV')
) AS s (Nombre, Abreviatura)
ON t.Nombre = s.Nombre
WHEN NOT MATCHED THEN INSERT (Nombre, Abreviatura) VALUES (s.Nombre, s.Abreviatura);

/* Marca por defecto */
IF NOT EXISTS (SELECT 1 FROM Marca WHERE Nombre = N'Genérica')
    INSERT INTO Marca (Nombre) VALUES (N'Genérica');

/* Formas de pago base */
MERGE FormaPago AS t
USING (VALUES (N'Efectivo'), (N'Yape'), (N'Plin'), (N'Tarjeta'), (N'Transferencia')) AS s (Descripcion)
ON t.Descripcion = s.Descripcion
WHEN NOT MATCHED THEN INSERT (Descripcion) VALUES (s.Descripcion);

/* Usuario administrador inicial */
IF NOT EXISTS (SELECT 1 FROM Usuario WHERE Rol = 'Administrador')
    INSERT INTO Usuario (NombreUsuario, NombreCompleto, Clave, Rol)
    VALUES ('admin', N'Administrador', @HashAdmin, 'Administrador');

/* Series iniciales: B001 / F001 para VENTA y para COMPRA (independientes) */
MERGE Serie AS t
USING (VALUES ('VENTA','B','B001'), ('VENTA','F','F001'), ('COMPRA','B','B001'), ('COMPRA','F','F001')) AS s (Ambito, TipoComprobante, Serie)
ON t.Ambito = s.Ambito AND t.Serie = s.Serie
WHEN NOT MATCHED THEN INSERT (Ambito, TipoComprobante, Serie) VALUES (s.Ambito, s.TipoComprobante, s.Serie);

/* Sincroniza el correlativo con lo ya emitido (p. ej. ventas migradas) */
UPDATE s SET UltimoNumero = ISNULL((SELECT MAX(v.Numero) FROM Venta v WHERE v.Serie = s.Serie), 0)
FROM Serie s WHERE s.Ambito = 'VENTA';

UPDATE s SET UltimoNumero = ISNULL((SELECT MAX(c.Numero) FROM Compra c WHERE c.Serie = s.Serie), 0)
FROM Serie s WHERE s.Ambito = 'COMPRA';
GO
PRINT 'Datos semilla cargados.';
SELECT Ambito, Serie, UltimoNumero FROM Serie ORDER BY Ambito DESC, Serie;
GO
