# Frontend de Librería RGE

La aplicación Angular se conecta con la API ASP.NET Core por medio de un proxy local. Sigue primero el [README del proyecto](../../README.md) para preparar la base y arrancar la API.

Desde esta carpeta:

```bash
npm ci
npm start
```

Abre [http://localhost:4200](http://localhost:4200). npm start usa el proxy definido en [proxy.conf.json](proxy.conf.json).

Para generar la compilación de producción:

```bash
npm run build
```

Los artefactos se escriben en dist/. La aplicación aún carece de una suite automatizada configurada.
