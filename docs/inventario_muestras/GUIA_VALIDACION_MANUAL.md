# Inventario de Muestras: guía de validación manual (Photino y web)

Haz cada paso en **Photino (escritorio)** y en la **web Java**. El resultado debe ser el mismo en ambos. Marca ✓ o anota la
diferencia.

## Antes de empezar

- Antes de cualquier prueba en un entorno real, TI debe haber ejecutado el SQL (`FASE1_PROCEDIMIENTO_SQL.md`) y desplegado la API
  INNPACK de la rama `feature/inventario-muestras`.
- Si aún no está desplegado, haz las pruebas en el entorno aislado (`tools/entorno_aislado/README.md`).
- Usa tres usuarios INNPACK de prueba:

| Usuario | Permiso en «Inventario de Muestras» |
|---|---|
| Usuario A | EDITAR (asignado en Gestión de Usuarios) |
| Usuario B | Sin permiso personalizado (debe quedar en VER) |
| Usuario C | SIN_ACCESO |

- Ten a mano:
  - una NP real con troquel en FPS (anota la NP Faret y la NP Innpack);
  - una NP que no exista en FPS.
- En la web, el perfil desde SAP **no aparecerá** mientras TI no autorice la ruta `GET api/articulos/{itemCode}` para el consumidor
  `QualityControlWeb` de apisapfaret. Saldrá el aviso «SAP no respondió» y el perfil se completa desde el historial o a mano. Es
  esperado: anótalo como diferencia conocida, no como falla.

## 1. Acceso y permisos

1. **Usuario C:** el menú no muestra «Inventario de Muestras».
2. **Usuario B:**
   - ve el listado y puede filtrar y exportar;
   - no ve «Registrar», «Guardar cambios» ni «Anular registro»;
   - el detalle se abre solo para lectura.
3. **Usuario A:** ve todos los botones.
4. Con el usuario A, revisa que «Laboratorio - Muestras», «Formularios» y «Trazabilidad» siguen como antes.

## 2. Búsqueda por ambas NP (usuario A)

1. Pulsa «+ Nuevo registro desde NP», escribe la **NP Faret** y presiona Enter.
2. Debe aparecer:
   - la orden;
   - las dos NP;
   - el cliente sin el prefijo «INNPACK SpA-»;
   - una fila por pliego troquelado.
3. Repite con la **NP Innpack**. Debe salir la misma orden.
4. Si la NP tiene dos órdenes, debe pedirte que elijas una.

## 3. Selección de componentes y registro múltiple

1. Revisa cada fila:
   - el componente sugerido solo aparece cuando es inequívoco;
   - la fecha de troquel corresponde a la sesión de FPS;
   - el perfil viene de SAP (en Photino).
2. Marca dos o más pliegos. Usa «Duplicar fila» si un pliego tiene dos piezas.
3. Completa lo común:
   - área;
   - embalaje;
   - fondo o master;
   - disponibilidad;
   - muestra de archivo;
   - carpeta.

   Los campos con la marca «HISTORIAL» vienen sugeridos: revísalos.
4. Pulsa «Registrar». Las filas aparecen en el listado con la fecha de troquel de FPS.

## 4. Repetidos

1. Vuelve a consultar la misma NP. El estado debe decir «Ya registrado n veces».
2. Marca una fila repetida y registra sin motivo: debe pedir el motivo.
3. Escribe un motivo (por ejemplo, «Segunda entrada»): ahora se registra.

## 5. Registro manual

1. Pulsa «+ Registro manual» con la NP que no existe en FPS. También puedes llegar desde el aviso de la búsqueda.
2. Al escribir el SKU:
   - en Photino, SAP completa la descripción y el perfil;
   - en la web, se completan a mano (ver «Antes de empezar»).
3. Registra. El origen debe quedar como «Manual».

## 6. Edición e historial

1. Abre «Ver» en un registro creado desde FPS. Los datos de FPS no se pueden editar:
   - NP;
   - pliego;
   - cliente;
   - SKU;
   - fecha de troquel.
2. Cambia la carpeta y guarda. El historial debe mostrar el cambio «antes → después», con tu usuario y la hora.
3. Abre el mismo registro en dos ventanas: Photino y web, o dos pestañas. Guarda en una y luego en la otra. La segunda debe avisar
   que otro usuario lo modificó y recargar el registro.

## 7. Anulación

1. En «Ver», pulsa «Anular registro» con un motivo de menos de 5 caracteres: debe rechazarlo.
2. Anula con un motivo válido. El registro desaparece del listado.
3. Marca «Incluir anuladas»: el registro aparece tachado y su detalle queda en solo lectura.

## 8. Exportaciones

1. **Excel:** aplica un filtro y pulsa «Exportar Excel». Revisa que:
   - el archivo abre;
   - tiene el formato de la planilla, con título y año;
   - solo trae registros vigentes, ordenados por fecha de troquel.
2. **PDF:** pulsa «Exportar PDF». Debe incluir:
   - las columnas del listado, sin «Ver»;
   - los filtros aplicados;
   - el usuario.

## 9. Resultado

| Paso | Photino | Web | Observación |
|---|---|---|---|
| 1 Acceso y permisos | | | |
| 2 Búsqueda por ambas NP | | | |
| 3 Registro múltiple | | | |
| 4 Repetidos | | | |
| 5 Registro manual | | | (perfil SAP en web: pendiente de TI) |
| 6 Edición e historial | | | |
| 7 Anulación | | | |
| 8 Excel y PDF | | | |
