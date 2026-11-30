# Contribuir a Librería RGE

Configura el entorno siguiendo el [README](README.md). Usa una base de desarrollo y datos ficticios para probar cambios.

## Ramas y commits

Cuando el repositorio esté disponible, crea una rama desde `main` y elige un nombre que indique el cambio.

```bash
git switch main
git pull --ff-only
git switch -c fix/validacion-de-stock
```

Usa Conventional Commits en español. Cada commit debe describir un cambio que se pueda revisar por separado.

```text
feat(ventas): agregar filtro por serie
fix(inventario): validar el stock antes de registrar una venta
docs: aclarar la instalación con LocalDB
chore: actualizar dependencias de desarrollo
```

## Antes de abrir una pull request

- Ejecuta las [comprobaciones del README](README.md#pruebas-y-compilación) que correspondan al cambio. Indica si quedaron pruebas pendientes y qué instancia necesita el revisor.
- Si modificas el esquema o la semilla, documenta el orden de los scripts y verifica la carga en una base de desarrollo.
- Revisa que el diff quede libre de secretos, datos personales, bases locales y archivos generados.
- En la descripción, explica qué cambió, cómo lo verificaste y si hay pasos de configuración adicionales.
