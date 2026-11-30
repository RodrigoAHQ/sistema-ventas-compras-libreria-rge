# Guía de despliegue · Librería Bazar RGE

Se publica **un solo sitio**: la API (.NET 9) sirve también el frontend Angular desde su carpeta `wwwroot`. Ventajas: una sola dirección para todos (por ejemplo `https://servidor-rge/`), sin configurar CORS y una sola cosa que instalar y actualizar.

## 1. Requisitos del servidor

| Componente | Detalle |
|---|---|
| Windows con **IIS** | Windows 10/11 Pro o Windows Server, en la red local de la librería |
| **.NET 9 Hosting Bundle** | Descargarlo desde la página oficial de .NET (ASP.NET Core Runtime 9 → "Hosting Bundle"). Reiniciar IIS después de instalarlo. |
| **SQL Server** | SQL Server Express 2019 o superior. LocalDB es solo para desarrollo, no para el servidor. |
| PC de desarrollo (para publicar) | Node.js 20.19+ y .NET SDK 9 |

## 2. Base de datos

Desde la raíz del proyecto, compila la API y crea la base. Usa PowerShell 7 y el cliente `sqlcmd`.

```powershell
dotnet build backend/LibreriaRGE.Api
sqlcmd -S 'SERVIDOR\SQLEXPRESS' -E -b -f 65001 -i database/01_esquema.sql
```

Si la base anterior `LibreriaBazarT1` existe en el mismo servidor y quieres importar sus datos, ejecuta primero la migración. Después carga los datos base.

```powershell
pwsh -File database/Configurar-Semilla.ps1 -Tipo Migracion -Servidor 'SERVIDOR\SQLEXPRESS'
pwsh -File database/Configurar-Semilla.ps1 -Tipo Base -Servidor 'SERVIDOR\SQLEXPRESS'
```

El asistente solicita una contraseña de forma oculta. La semilla la usa cuando necesita crear la cuenta `admin`. Si ya hay un administrador, conserva su contraseña.

**Permiso para la aplicación.** El sitio de IIS se conecta con la identidad de su grupo de aplicaciones. Dale acceso a la base (cambia `LibreriaRGE` si nombraste distinto el grupo):

```sql
CREATE LOGIN [IIS APPPOOL\LibreriaRGE] FROM WINDOWS;
USE LibreriaRGE;
CREATE USER [IIS APPPOOL\LibreriaRGE] FOR LOGIN [IIS APPPOOL\LibreriaRGE];
ALTER ROLE db_datareader ADD MEMBER [IIS APPPOOL\LibreriaRGE];
ALTER ROLE db_datawriter ADD MEMBER [IIS APPPOOL\LibreriaRGE];
```

Si SQL Server está en otro equipo y utilizas autenticación SQL, guarda la cadena con sus credenciales en la variable de entorno del servicio.

## 3. Generar la publicación (en la PC de desarrollo)

```bash
pwsh -File ./publicar.ps1
```

Desde la raíz del proyecto, el script vuelve a generar `publicacion/` con la API compilada y el frontend dentro de `wwwroot`. Copia esa carpeta al servidor, por ejemplo a `C:\inetpub\LibreriaRGE`.

## 4. Configuración de producción

Configura estas variables de entorno en el proceso de IIS y reinicia su grupo de aplicaciones. El archivo `appsettings.example.json` muestra la estructura y los valores de referencia.

| Variable | Uso |
|---|---|
| `ConnectionStrings__Default` | Conexión a la base `LibreriaRGE`, con autenticación integrada o las credenciales de la instancia. |
| `Jwt__Clave` | Clave de firma JWT propia de al menos 32 bytes. |
| `Jwt__Emisor` y `Jwt__Audiencia` | Identificador de la API y de sus clientes. Tienen valores por defecto. |
| `Jwt__HorasExpiracion` | Vigencia del token en horas. |
| `Cors__Origenes__0` | Origen permitido cuando el frontend se sirve desde otro sitio. |

Para generar una clave de firma en PowerShell 7, usa `[Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(48))` y guarda el valor en el entorno del servicio.

### Configuración local con User Secrets

Desde la raíz del proyecto:

```powershell
$proyecto = 'backend/LibreriaRGE.Api'
$conexion = 'Server=(localdb)\MSSQLLocalDB;Database=LibreriaRGE;Trusted_Connection=True;TrustServerCertificate=True;'
$claveJwt = [Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
dotnet user-secrets set 'ConnectionStrings:Default' $conexion --project $proyecto | Out-Null
dotnet user-secrets set 'Jwt:Clave' $claveJwt --project $proyecto | Out-Null
dotnet run --project $proyecto --launch-profile https
```

El perfil `https` usa el entorno de desarrollo y habilita Swagger. La aplicación exige una cadena de conexión y una clave de firma propia al iniciar.

## 5. Sitio en IIS

1. **Grupos de aplicaciones → Agregar**: nombre `LibreriaRGE`, versión de .NET CLR **"Sin código administrado"**.
2. **Sitios → Agregar sitio web**: nombre `LibreriaRGE`, grupo `LibreriaRGE`, ruta física `C:\inetpub\LibreriaRGE`.
3. **Enlace HTTPS** (recomendado; el login viaja por la red): puerto 443 con un certificado. En una red local sirve un certificado interno o autofirmado instalado como de confianza en las PC de la librería. También agregar el enlace HTTP en el 80; la API redirige a HTTPS.
4. Iniciar el sitio y abrir `https://NOMBRE-DEL-SERVIDOR/` desde las PC de la librería, con Google Chrome.

`dotnet publish` ya genera el `web.config` necesario para IIS.

## 6. Primer ingreso (obligatorio)

1. Entrar con `admin` y la contraseña elegida al cargar la semilla, o con la cuenta de administrador que ya exista en la base.
2. **Cambiar la contraseña**: menú del usuario → *Cambiar contraseña*.
3. **Configuración**: cargar el RUC, la dirección y el teléfono reales de la librería, y revisar el IGV.
4. **Usuarios**: crear a los vendedores y al usuario de compras/almacén con sus roles.
5. Si se migraron datos: los usuarios antiguos (por ejemplo `vendedor`) conservan su clave anterior. Conviene restablecérsela desde *Usuarios*.

## 7. Actualizar a una nueva versión

1. Ejecutar `publicar.ps1` en la PC de desarrollo.
2. En IIS, **detener** el sitio.
3. Copiar el contenido nuevo de `publicacion/` sobre `C:\inetpub\LibreriaRGE`, **sin borrar `appsettings.Production.json`**.
4. **Iniciar** el sitio.

## 8. Copias de seguridad

Las copias programadas eran una funcionalidad opcional y no se implementaron. Como mínimo, se recomienda un respaldo diario de la base con una tarea programada de Windows:

```bash
sqlcmd -S SERVIDOR\SQLEXPRESS -Q "BACKUP DATABASE LibreriaRGE TO DISK='D:\Respaldos\LibreriaRGE.bak' WITH INIT"
```

## Alternativa: frontend y API en servidores distintos

Si algún día se separan:
1. En `frontend/libreria-rge/src/environments/environment.ts`, poner la URL completa de la API (`https://api.../api`).
2. En `appsettings.Production.json` de la API, agregar `"Cors": { "Origenes": [ "https://dominio-del-frontend" ] }`.
3. Publicar el contenido de `dist/libreria-rge/browser` en cualquier hosting estático, redirigiendo las rutas desconocidas a `index.html`.
