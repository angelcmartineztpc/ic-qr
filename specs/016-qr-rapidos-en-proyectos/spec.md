# Spec 016 · QR rápidos guardados en Proyectos

## Historias
- **US1** Quien crea un QR rápido puede **guardarlo en Proyectos** con un nombre, y verlo junto a los proyectos de placas.
- **US2** Desde Proyectos se **abre** un QR rápido (se carga en «Crear QR rápido» con su contenido y estilo) y se puede **actualizar**.
- **US3** Renombrar, descargar y eliminar (con «Deshacer») funcionan igual que en un proyecto de placas.

## Criterios de aceptación
- AC1 Un QR rápido guardado aparece en la lista con «QR rápido» donde un proyecto de placas dice «N piezas».
- AC2 Abrirlo desde Proyectos lleva a `/generator?proyecto=<id>`, nunca al editor de placas.
- AC3 Guardar de nuevo actualiza la misma entrada; si otra persona guardó antes, se pide confirmar antes de reemplazar (409 → confirmación).
- AC4 El servidor valida el archivo (`qr-quick-project`) y rechaza lo que no cumpla el esquema.
- AC5 Las instrucciones del generador mencionan el guardado (paso 3).
