[CmdletBinding()]
param(
    [ValidateSet('Base', 'Migracion', 'Demo')]
    [string]$Tipo = 'Base',

    [string]$Servidor = '(localdb)\MSSQLLocalDB',

    [ValidateSet('Debug', 'Release')]
    [string]$Configuracion = 'Debug'
)

$ErrorActionPreference = 'Stop'
$sqlcmd = Get-Command sqlcmd -CommandType Application
$biblioteca = Join-Path $PSScriptRoot "../backend/LibreriaRGE.Api/bin/$Configuracion/net9.0/BCrypt.Net-Next.dll"
if (-not (Test-Path -LiteralPath $biblioteca -PathType Leaf)) {
    throw "Compila LibreriaRGE.Api en $Configuracion antes de ejecutar este script."
}

Add-Type -Path $biblioteca
$usuarios = @{ admin = 'RGE_SEED_ADMIN_HASH' }
$archivo = switch ($Tipo) {
    'Base' { '03_semilla.sql' }
    'Migracion' { '02_migracion_datos.sql' }
    'Demo' {
        $usuarios = [ordered]@{
            admin = 'RGE_SEED_ADMIN_HASH'
            cvasquez = 'RGE_SEED_CVASQUEZ_HASH'
            lparedes = 'RGE_SEED_LPAREDES_HASH'
            jhuaman = 'RGE_SEED_JHUAMAN_HASH'
        }
        'seed/seed_libreria_rge.sql'
    }
}

$inicio = [System.Diagnostics.ProcessStartInfo]::new($sqlcmd.Source)
$inicio.UseShellExecute = $false
foreach ($argumento in @('-S', $Servidor, '-E', '-b', '-f', '65001', '-i', (Join-Path $PSScriptRoot $archivo))) {
    $inicio.ArgumentList.Add($argumento)
}

foreach ($usuario in $usuarios.Keys) {
    $entrada = Read-Host "Contraseña para $usuario" -AsSecureString
    try {
        $clave = [System.Net.NetworkCredential]::new('', $entrada).Password
        $bytes = [System.Text.Encoding]::UTF8.GetByteCount($clave)
        if ($clave.Length -lt 8 -or $bytes -gt 72 -or [string]::IsNullOrWhiteSpace($clave)) {
            throw 'Usa al menos 8 caracteres y un máximo de 72 bytes en UTF-8.'
        }
        $inicio.Environment[$usuarios[$usuario]] = [BCrypt.Net.BCrypt]::HashPassword($clave)
    }
    finally {
        $clave = $null
        $entrada.Dispose()
    }
}

$proceso = [System.Diagnostics.Process]::Start($inicio)
try {
    $proceso.WaitForExit()
    if ($proceso.ExitCode -ne 0) {
        throw "sqlcmd terminó con el código $($proceso.ExitCode)."
    }
}
finally {
    $proceso.Dispose()
}
