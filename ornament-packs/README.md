# Colecciones de ornamentos para Stream Companions 2.0.0

La app y el portal admiten nuevas animaciones de aura, partículas y escenario sin publicar una versión de Windows. Cada ID es permanente. Cada hoja se publica con su hash en el nombre. No sobrescribir archivos publicados ni cambiar precio o categoría de un ID. Para actualizar solo el dibujo, mantener el ID y publicar otra hoja con su hash y el nuevo índice.

1. Preparar una hoja WebP lossless transparente, 2560 × 160, de hasta 512 KiB. Contiene 16 fotogramas consecutivos de 160 × 160, con los pies del personaje en (80,132). Un ciclo dura 1,36 segundos.
2. En la raíz DEV ejecutar `node lab/coleccion.mjs arte.webp fxa10pino "Pino mágico" "Magic pine"` con un original dentro del worktree. El ID comienza por fx y una letra a (aura), s (partículas) o e (escenario). Luego lleva el precio 05, 10, 20 o 50 y de uno a siete caracteres alfanuméricos en minúscula. El script valida, calcula SHA-256 y añade el archivo y la entrada. `node lab/coleccion.mjs` solo verifica. Límite actual de 64 adornos descargables.
3. Revisar en DEV y ejecutar `node lab/verificar.mjs regresion`. Cuando esté autorizado, publicar juntos index.json y las hojas correspondientes en la carpeta ornament-packs de la rama main de Only4Dev/StreamCompanions. No crear una release para publicar arte.
4. Con las funciones de entrenador activadas, el navegador consulta directamente el índice de GitHub y guarda una copia en el dispositivo. Pide las animaciones según se muestran. El Worker interviene en la página, los pedidos y el progreso. No descarga el índice ni las imágenes. El servidor comprueba el formato del pedido y la app verifica el catálogo, el saldo, la pertenencia y la revisión antes de cobrar. La app consulta el índice al arrancar y ante pedidos de adornos desconocidos. Conserva las hojas validadas y el último índice en el perfil. No hay sondeo periódico ni ejecución de scripts descargados.
5. Si falta conexión, el escritorio usa la última copia local. Una primera descarga exige conexión. La web puede mostrar solo la colección incluida si el índice no está disponible. Un objeto no reconocido no puede cobrarse. Las categorías o mecánicas nuevas pueden requerir una nueva versión.

## Fiestas Decembrinas

Del 5 al 31 de diciembre, hora de Lima, el panel permite reclamar ocho regalos a 0 TP. Los ID lights, snowfall, noel, fxs10belen, fxa10gelt, fxs05david, fxs10seviv y fxe20januca son excepciones al precio nominal. Al finalizar se ocultan de la tienda y siguen equipables por sus propietarios. El calendario se valida en web y escritorio con ui/ornaments.js. Un nuevo evento con reglas distintas requiere actualizar esa lógica.
El índice inicial contiene cinco regalos descargables y ocho artículos permanentes. Para reproducir las hojas en DEV se usan python lab/bake-winter.py lab/art/holiday-scenes.png y python lab/bake-community.py en ese orden. Revisar el índice con node lab/coleccion.mjs antes de publicar. Conservar las hojas históricas para clientes con caché.

Las hojas fxa10tide y fxs05embers pasan dos veces por el renderizador de la 2.0.0. Las filas 0 a 100 van detrás del compañero y 101 a 159 delante, usando el mismo fotograma y la misma descarga. Mantener ese plano al redibujar. Publicar la web y el escritorio con la versión de ui/ornaments.js que soporta ambas capas.

Revisión 2.0.0. El precio vigente es 10 TP para todos los ornamentos permanentes, incluidos los IDs con importes históricos. Usar 10 en los nuevos IDs. Los ocho festivos se reclaman en una sola operación gratuita, sin duplicar los ya obtenidos.
