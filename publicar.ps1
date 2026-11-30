# =====================================================================
#  Librería Bazar RGE - Publicación
#  Genera la carpeta "publicacion" lista para copiar al servidor (IIS):
#    - API .NET 9 compilada en modo Release
#    - Frontend Angular compilado para producción dentro de wwwroot
#  Uso (PowerShell, desde la carpeta LibreriaRGE):
#    .\publicar.ps1
# =====================================================================
$ErrorActionPreference = 'Stop'
$raiz = $PSScriptRoot
$salida = Join-Path $raiz 'publicacion'

Write-Host '1/3 Compilando el frontend (Angular, producción)...'
Push-Location (Join-Path $raiz 'frontend\libreria-rge')
npm ci
npx ng build --configuration production
Pop-Location

Write-Host '2/3 Publicando la API (.NET 9, Release)...'
if (Test-Path $salida) { Remove-Item $salida -Recurse -Force }
dotnet publish (Join-Path $raiz 'backend\LibreriaRGE.Api\LibreriaRGE.Api.csproj') -c Release -o $salida

Write-Host '3/3 Copiando el frontend a wwwroot...'
$wwwroot = Join-Path $salida 'wwwroot'
New-Item -ItemType Directory -Force $wwwroot | Out-Null
Copy-Item (Join-Path $raiz 'frontend\libreria-rge\dist\libreria-rge\browser\*') $wwwroot -Recurse -Force

Write-Host ''
Write-Host "Listo: $salida"
Write-Host 'Siguiente paso: configurar las variables de entorno en el servidor (ver GUIA_DESPLIEGUE.md).'
