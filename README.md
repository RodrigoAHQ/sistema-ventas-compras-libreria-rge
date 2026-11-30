# Sistema Web de Gestión de Ventas y Compras para la Librería RGE

Aplicación para registrar ventas y compras, controlar el inventario y emitir boletas y facturas internas. Proyecto del curso de Soluciones Web y Aplicaciones Distribuidas de la Universidad Privada del Norte (UPN).

## Funcionalidades

- Registro y consulta de ventas y compras con impresión de comprobantes y anulación por el administrador.
- Control de inventario, alertas de stock mínimo y catálogos de productos y servicios.
- Gestión de clientes, proveedores, formas de pago, series y datos de la librería.
- Inicio de sesión con JWT, permisos por rol y bloqueo temporal tras intentos fallidos.

| Rol | Acceso principal |
|---|---|
| Administrador | Gestiona usuarios, catálogos, series y configuración. Puede operar ventas y compras y anular comprobantes. |
| Vendedor | Registra ventas, consulta comprobantes y productos, y registra clientes. |
| Compras / Almacén | Registra compras, gestiona proveedores y puede consultar y registrar productos. |

## Tecnologías

| Capa | Versiones |
|---|---|
| Frontend | Angular 21.2.26, Angular CLI 21.2.30, Angular Material y CDK 21.2.14, TypeScript 5.9.3 y RxJS 7.8.2 |
| Backend | ASP.NET Core 9, EF Core SQL Server 9.0.0, JWT Bearer 9.0.0, BCrypt.Net-Next 4.0.3 y Swashbuckle 7.2.0 |
| Base de datos | SQL Server 2019 o posterior, según el esquema. Opción de LocalDB en Windows |
| Pruebas de backend | xUnit 2.9.2 y WebApplicationFactory de ASP.NET Core 9 |

## Arquitectura

```mermaid
flowchart LR
    usuario["Usuario"] --> web["Angular"]
    web -->|"/api · HTTPS · JWT tras iniciar sesión"| api["ASP.NET Core Web API"]
    api --> servicios["Servicios de negocio"]
    servicios --> datos["EF Core"]
    datos --> sql[("SQL Server")]
    instalacion["Scripts SQL de instalación"] --> sql
```

En desarrollo, el servidor de Angular reenvía `/api` a la API local. En el despliegue en IIS, ASP.NET Core sirve Angular desde `wwwroot` y ambos comparten el mismo origen. Consulta la [guía de despliegue](GUIA_DESPLIEGUE.md).

## Instalación local

La guía usa Windows y PowerShell 7. Instala Git, el SDK de .NET 9, Node.js 20.19 o posterior dentro de la rama 20 y npm 11.6.0. Necesitas el cliente `sqlcmd` y acceso a una instancia SQL Server con permisos para crear la base. `npm ci` instala la CLI de Angular del proyecto.

### 1. Obtener y compilar el backend

Cuando el repositorio esté disponible, reemplaza `PROPIETARIO` por la cuenta u organización de GitHub.

```powershell
git clone https://github.com/PROPIETARIO/sistema-ventas-compras-libreria-rge.git
cd sistema-ventas-compras-libreria-rge
dotnet restore backend/LibreriaRGE.sln
dotnet build backend/LibreriaRGE.sln --no-restore
```

Si ya tienes la carpeta del proyecto, ejecuta los comandos de `dotnet` desde la raíz.

### 2. Configurar la API

Los comandos toman la conexión local de [appsettings.example.json](appsettings.example.json) y generan una clave de firma. Si usas otra instancia, ajusta el valor de `$conexion` y usa la misma instancia al cargar la base.

```powershell
$proyecto = 'backend/LibreriaRGE.Api'
$config = Get-Content -LiteralPath appsettings.example.json -Raw | ConvertFrom-Json
$conexion = $config.ConnectionStrings.Default
$claveJwt = [Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(48))

dotnet user-secrets set 'ConnectionStrings:Default' $conexion --project $proyecto | Out-Null
dotnet user-secrets set 'Jwt:Clave' $claveJwt --project $proyecto | Out-Null
dotnet dev-certs https --trust
```

| Clave de .NET | Variable de entorno | Uso |
|---|---|---|
| `ConnectionStrings:Default` | `ConnectionStrings__Default` | Obligatoria. Conexión a `LibreriaRGE`. |
| `Jwt:Clave` | `Jwt__Clave` | Obligatoria. Clave de firma propia de al menos 32 bytes. |
| `Jwt:Emisor` | `Jwt__Emisor` | Emisor del token. Valor inicial `LibreriaRGE.Api`. |
| `Jwt:Audiencia` | `Jwt__Audiencia` | Audiencia del token. Valor inicial `LibreriaRGE.Web`. |
| `Jwt:HorasExpiracion` | `Jwt__HorasExpiracion` | Vigencia del token. Valor inicial de 8 horas. |
| `Cors:Origenes:0` | `Cors__Origenes__0` | Primer origen permitido. Valor inicial `http://localhost:4200`. |

### 3. Crear y poblar la base de datos

Desde la raíz del proyecto:

```powershell
$servidor = '(localdb)\MSSQLLocalDB'
sqlcmd -S $servidor -E -b -f 65001 -i database/01_esquema.sql
```

Para una instalación nueva, carga los catálogos iniciales y la cuenta de administrador.

```powershell
pwsh -File database/Configurar-Semilla.ps1 -Tipo Base -Servidor $servidor
```

Si prefieres datos de demostración, elige el modo `Demo` como carga inicial **en una instancia descartable**. La carga reemplaza los datos existentes de `LibreriaRGE` y solicita una contraseña para cada cuenta.

```powershell
pwsh -File database/Configurar-Semilla.ps1 -Tipo Demo -Servidor $servidor
sqlcmd -S $servidor -E -b -f 65001 -i database/seed/verificar_seed.sql
```

`database/02_migracion_datos.sql` está destinado a instalaciones que ya tienen `LibreriaBazarT1` en la misma instancia. Se aplica con `-Tipo Migracion` después del esquema y antes de la semilla básica. Consulta la [guía de despliegue](GUIA_DESPLIEGUE.md) antes de migrar.

### 4. Arrancar la API y el frontend

En una terminal abierta en la raíz:

```powershell
dotnet run --project backend/LibreriaRGE.Api --launch-profile https
```

En otra terminal abierta en la raíz:

```powershell
cd frontend/libreria-rge
npm ci
npm start
```

| Servicio | Dirección local |
|---|---|
| Aplicación | [http://localhost:4200](http://localhost:4200) |
| API por HTTPS y HTTP | `https://localhost:7080` y `http://localhost:5080` |
| Swagger en desarrollo | [https://localhost:7080/swagger](https://localhost:7080/swagger) |

### Usuarios de prueba

La semilla básica crea `admin` si aún no existe un administrador. La demostración agrega `cvasquez` y `lparedes` como vendedores y `jhuaman` para compras. Usa las contraseñas elegidas durante la carga. El menú de usuario permite cambiar la contraseña propia y el administrador puede restablecer otras desde **Usuarios**.

## Pruebas y compilación

Desde la raíz del proyecto:

```powershell
dotnet test backend/LibreriaRGE.sln --filter 'FullyQualifiedName~ReglasTests'
```

Para ejecutar la suite completa, elige una instancia de pruebas con autenticación integrada de Windows. La suite de integración **crea y elimina** la base `LibreriaRGE_Test`.

```powershell
$env:RGE_TEST_SQLSERVER = '(localdb)\MSSQLLocalDB'
dotnet test backend/LibreriaRGE.sln
```

En `frontend/libreria-rge/`, ejecuta `npm run build` para validar la compilación. El frontend aún carece de una suite automatizada configurada.

## Problemas frecuentes

| Síntoma | Comprobación |
|---|---|
| La API pide una clave JWT o conexión | Configura ambas para el proyecto de API. User Secrets se carga con el perfil `https` en desarrollo. |
| LocalDB no responde | Comprueba que la instancia existe y está iniciada. Si usas otra, ajusta la cadena y el parámetro `-Servidor`. |
| Angular no puede acceder a `/api` | Comprueba que la API escucha en `https://localhost:7080` y que el proxy apunta al mismo puerto. |
| El navegador rechaza HTTPS local | Ejecuta `dotnet dev-certs https --trust` y reinicia la API. |
| `npm ci` falla al descargar paquetes | Revisa el acceso al registro npm y conserva el `package-lock.json` del proyecto. |

## Estructura

```text
backend/                    Solución .NET, API y pruebas xUnit
frontend/libreria-rge/      Aplicación Angular y proxy de desarrollo
database/                   Esquema, migración y semillas
docs/                       Informe técnico de preparación para GitHub
appsettings.example.json    Configuración de referencia de la API
GUIA_DESPLIEGUE.md          Instalación en IIS
publicar.ps1                Generación de artefactos para IIS
```

Consulta la [guía de contribución](CONTRIBUTING.md) y el [informe de preparación](docs/preparacion-github.md).

## Créditos y licencia

Autores: Luis Pablo Calderon Vidarte, Rodrigo Alonso Huaman Quijano, Jhonatan Jesus Reque Vela y Vicente Junior Romero Moncada.

El proyecto se mantiene sin licencia por ahora.
