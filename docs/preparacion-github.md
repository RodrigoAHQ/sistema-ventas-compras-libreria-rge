# Informe técnico de preparación para GitHub

La carpeta `LibreriaRGE/` contiene la API ASP.NET Core 9, el frontend Angular 21 y los scripts de SQL Server. La estructura permite publicar el código sin mover subproyectos. Las reglas de Git excluyen los binarios, las dependencias y los perfiles de configuración local.

Una copia archivada del sistema legado contiene un repositorio Git independiente con un commit y archivos generados rastreados. La carpeta actual del proyecto carecía de repositorio Git activo al momento de esta revisión.

## Verificaciones

| Punto | Resultado |
|---|---|
| Configuración y semillas | La clave JWT se retiró de la configuración versionable. Los scripts semilla reciben hashes BCrypt al ejecutarse. |
| Backend | Restauración y compilación en una copia limpia con .NET 9, sin errores ni advertencias de compilación. |
| Pruebas unitarias | 11 casos de reglas aprobados al ejecutarlos en proceso. VSTest agotó el tiempo de conexión a `testhost` en el entorno de revisión. |
| Frontend | Compilación completada con dependencias instaladas. `npm ci` quedó sin verificar por fallos de descarga. |
| Base de datos | El generador reproduce el SQL de demostración. La carga y las pruebas de integración quedaron pendientes porque LocalDB no respondió. |
| Documentación | [Instalación y arquitectura](../README.md), [despliegue en IIS](../GUIA_DESPLIEGUE.md) y [contribuciones](../CONTRIBUTING.md). |

## Pendientes para publicar

- Completar la instalación desde cero con acceso al registro npm y a una instancia SQL Server de desarrollo.
- Definir la visibilidad del repositorio.
- Rotar la clave JWT anterior si se usó en un entorno compartido o se distribuyó en un archivo. Cambiar las contraseñas fijas de las cuentas semilla en las instalaciones donde se hayan usado.
- Revisar el contenido preparado para el primer commit. Excluir los ZIP, los artefactos de compilación y el material académico de trabajo.

El proyecto se mantiene sin licencia por ahora.
