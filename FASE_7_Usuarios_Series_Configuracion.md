# Fase 7 – Usuarios, roles, series y configuración · Librería Bazar RGE

Las tres pantallas son **solo para el Administrador** (menú "Administración"). La API ya validaba estos permisos desde la Fase 2.

## Qué se agregó (frontend)

```
src/app/
├── core/
│   ├── models/admin.models.ts        # Usuario, UsuarioCrear/Editar, Serie
│   └── services/admin.service.ts     # UsuarioService y SerieService
└── features/
    ├── usuarios/
    │   ├── usuarios-lista.ts         # listado, búsqueda, estado, acciones
    │   └── usuario-dialogos.ts       # crear/editar usuario y restablecer contraseña
    ├── series/series.ts              # series y correlativos de ventas y compras
    └── configuracion/configuracion.ts # IGV y datos de la librería
```

También se eliminó la pantalla temporal "pendiente": ya todos los módulos del menú están construidos.

### Usuarios y roles
- Crear usuario: nombre de usuario, nombre completo, **rol** (con descripción de qué puede hacer cada uno) y contraseña con confirmación (mínimo 8 caracteres).
- Editar: nombre completo y rol. El nombre de usuario no se cambia; la contraseña se cambia con "Restablecer".
- **Restablecer contraseña**: asigna una nueva y **desbloquea** la cuenta.
- La lista marca **"Bloqueado"** a quien superó los 3 intentos fallidos.
- Activar / desactivar (con confirmación). Un usuario desactivado no puede iniciar sesión, pero sus ventas y compras se conservan.
- El administrador **no puede desactivarse ni quitarse el rol a sí mismo**: el botón no aparece en su propia fila y la API también lo impide.

| Rol | Descripción mostrada |
|---|---|
| Administrador | Acceso total |
| Vendedor | Solo ventas (y consulta de productos y clientes) |
| Compras | Solo compras, proveedores y consulta de productos |

### Series y correlativos
- Dos tablas: **Ventas** y **Compras**, independientes. Cada serie muestra el último código emitido, una barra de uso (`n de 999,999`) y su estado.
- **Crear serie** manual (por ejemplo `B002`): se valida el formato `B001`/`F001` y que no exista ya en ese ámbito.
- **Activar / desactivar**. El sistema usa la **serie activa de menor número**. Si se desactiva `B001`, las boletas siguientes salen de `B002`. Una serie que llegó a 999999 aparece como "Agotada" y no se puede reactivar.
- El cambio automático de serie al llegar a 999999 ya lo hace la API (probado en la Fase 2).

### Configuración
- **IGV (%)**: se aplica a las ventas y compras nuevas. Cada comprobante emitido conserva el IGV con que se hizo.
- **Datos de la librería** para los comprobantes: nombre o razón social, **RUC** (con dígito verificador), teléfono y dirección.
- Al guardar se renueva la configuración en memoria, así "Nueva venta" y la impresión usan de inmediato los datos nuevos.

## Pruebas realizadas (navegador + API real, base de prueba aislada)

| Caso | Resultado |
|---|---|
| Fila propia del admin | ✔ marcada "(usted)", sin botón de activar/desactivar |
| Crear usuario con contraseñas distintas / iguales | ✔ "Las contraseñas no coinciden" / creado como Vendedor |
| Editar usuario | ✔ nombre de usuario bloqueado, no pide contraseña; rol cambiado a Compras |
| 3 intentos fallidos de `vendedor1` | ✔ API: "Cuenta bloqueada…"; la lista muestra **Bloqueado** |
| Restablecer contraseña | ✔ desbloqueado y entra con la nueva contraseña |
| Desactivar usuario | ✔ ya no puede iniciar sesión |
| Crear serie `X01` / `b002` / `B002` otra vez | ✔ formato inválido / creada `B002` / "La serie B002 ya existe para VENTA" |
| Desactivar `B001` de ventas y emitir una boleta | ✔ sale `B002-000001` |
| Reactivar `B001` | ✔ vuelve a estar activa |
| Configuración con RUC inválido | ✔ "RUC no válido…" |
| Cambiar IGV a 10 % y abrir "Nueva venta" | ✔ muestra "IGV (10 %)" sin recargar la página; luego se restauró a 18 % |

Igual que en las fases anteriores: mi API de prueba en el puerto 5099, la base `LibreriaRGE_Prueba` y la instancia `RgePrueba`, detenidas al terminar.

---

**¿Confirmas para avanzar a la Fase 8 – Pruebas y despliegue?** (pruebas unitarias clave, casos de prueba funcionales y guía de despliegue)
