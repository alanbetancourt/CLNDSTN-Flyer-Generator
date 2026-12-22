# Clandestina Flyer Generator · 2026

Versión 0.9.9 · Editor 2026. Editor interno en HTML, JavaScript y Canvas.

[0.9.7 y próximos pasos de motion](docs/RELEASE_0_9_7.md) · [Especificación vigente](docs/PRODUCT_SPEC.md) · [Decisiones](docs/DECISIONS.md) · [Cambios y pruebas](docs/RELEASE_6_1.md) · [Recursos](docs/ASSET_INTAKE.md)

## Versiones

La numeración 0.x.y empieza en 0.8.0. Una función nueva incrementa x y una corrección incrementa y. Conservamos las referencias históricas a 7.2 y anteriores. Proponemos 1.0 para el flujo completo validado en móvil, desde crear hasta guardar, reabrir y exportar.

## Consola FS–26

Elige un módulo para editar su contenido. Selecciona una capa en el monitor o en Capas. Forma reúne tamaño y composición, Tinta reúne highlight y acabados, y Acciones permite duplicar, eliminar y ordenar. En móvil desliza la fila de módulos y usa Salida para guardar o exportar. Fuentes está disponible en la versión web.

Iconos de [Lucide](docs/LUCIDE-LICENSE.txt).

## Shuffle layout

Nuevo prepara una Portada y usa Reparto para los slides siguientes. En Shuffle layout compara Portada (título dominante), Reparto (nombres centrados), Díptico (cabecera en dos columnas cuando cabe) y Escalera (nombres escalonados). Otras cuatro cambia la semilla. Para repetir una opción usa el mismo contenido, fuentes, bloques fijos, modo y semilla.

Prueba de geometría con métricas simuladas mediante `node scripts/test-layout.mjs`.

Se ajusta el texto visible al recorte del post respetando los bloques fijados. Si no hay espacio, reduce contenido o libera bloques. La opción Mostrar medios y ornamentos recupera el arte oculto. Deshacer recupera la composición previa.

Las capas de 20 px avanzan de 20 en 20. El resto conserva la retícula de 40 px. En Bloque elige tinta sólida o un gradiente lineal, reflejado o metálico. La marca CLNDSTN® usa Suisse Regular. El highlight del radial cubre el recuadro entero.

## Vercel

El proyecto conectado a main usa `node scripts/build.mjs --web` y publica únicamente `web-dist`. El build web arranca con tipografías del sistema. En **Fuentes locales** carga las fuentes autorizadas desde tu dispositivo antes de componer. IndexedDB conserva las fuentes por dispositivo, navegador y origen. Olvidar fuentes elimina estos datos. Si el almacenamiento falla quedan disponibles solo durante la sesión. Un HTML abierto fuera de Vercel usa otro origen. Los medios añadidos sí se guardan en el editable. La compilación local completa sigue separada.

## Inicio local

Con Node instalado, coloca las seis fuentes locales en las rutas de `app/style.css`. Compila y sirve el resultado desde la carpeta 2026.

```sh
node scripts/build.mjs
python3 -m http.server 8716 --bind 127.0.0.1 --directory dist
```

Abre http://127.0.0.1:8716/ y recarga después de cada compilación. Git contiene el código. El HTML resultante y los editables contienen recursos privados y quedan fuera del repositorio.

## Dos formas de empezar

**Nuevo** pide título, fecha, horario, DJs y Dolls. Separa los nombres con comas y deja vacíos los grupos opcionales. Al terminar reemplaza el carrusel actual. Deshacer recupera el anterior mientras la pestaña siga abierta. En móvil pasa directamente a Salida.

**Edición manual** abre Popsada. Selecciona un bloque en el flyer para duplicarlo, eliminarlo o cambiar su tamaño. Las copias de títulos y horarios se editan por separado. La fecha sigue siendo común.

## Estado

- Brief inicial: disponible.
- Prototipo local de Popsada con dos slides. Abrir `dist/index.html` después de compilar con `node scripts/build.mjs` desde esta carpeta.
- Elegir slide, editar campos, agregar cada persona por separado y arrastrar bloques. La fecha y el tono se comparten. Título y horario se vinculan por defecto. Desactiva la vinculación para personalizarlos por slide. Usa Guardar antes de recargar y abre el HTML descargado para seguir editando. La copia local incluye las fuentes y los medios, mantenla en local.
- El PNG se dibuja a 5× para Story (5400 × 9600 px) y Post (5400 × 7200 px). Si el navegador rechaza ese tamaño, se intenta 2× y se informa la resolución obtenida. El PNG conserva el fotograma actual. Video genera un MP4 H.264 sin audio por slide seleccionado, con 360 cuadros a 30 fps (12 segundos). Story usa 1080 × 1920 y Post 1080 × 1440. Los clips se repiten o se recortan a velocidad normal. Requiere WebCodecs con codificación H.264. El empaquetador mp4-muxer 5.2.2 se incluye con su licencia MIT.
- Los archivos en public/fonts son locales. Las rutas exactas están en app/style.css. El HTML generado incluye fuentes de prueba y se mantiene fuera de Git.

## Tipografía y orden del carrusel

La altura de cada renglón va de la línea base a la parte superior de la H mayúscula. Los acentos y descendientes pueden sobresalir. El tracking se expresa en milésimas de em, en pasos de 1. Los números de fecha usan su propio tracking sin justificar. Las plantillas anteriores conservan sus niveles. El logo usa mayor separación por defecto al reducir la altura. La elección manual prevalece hasta cambiar la fuente.

El highlight empieza con el ancho de la línea más larga, redondeado hacia arriba a múltiplos de 40 px, y la altura de los renglones. Crece y se reduce al editar. Puedes reducir el ancho hasta 40 px sin recortar letras, ampliar cada eje y usar **Ajustar al texto** para restablecer ambos. Todos los textos editables tienen altura de mayúsculas por renglón y accesos de 20, 40 y 80 px. Activa Highlight para ajustar el alto de la caja y la alineación horizontal y vertical dentro de ella. La marca CLNDSTN® se puede mover y tiene por defecto tracking +50 en milésimas de em.

Las flechas a los lados de los números mueven el slide seleccionado junto con sus capas. Los bloques que cruzan una unión viajan con el slide que los contiene. El fondo continuo conserva su posición. Deshacer y Rehacer admiten los cambios de orden.

## Pruebas de composición

- La retícula fija de 40 px atraviesa el carrusel. Arrastra un elemento sobre la unión para repartirlo entre dos PNG. Las flechas lo mueven una celda.
- Cada etiqueta tiene una opción para mover el grupo. Enter separa dos líneas. Unir al anterior en tags combina dos bloques en el tag del grupo. Los tags vinculados usan Suisse Bold y empiezan en 20 px por renglón.
- Sube una imagen o video como bloque o fondo común. El semitono es obligatorio, con puntos de 4 a 40 px. Cada capa se compone en Diferencia. Las muestras de tinta anticipan el resultado sobre el color base, antes de superponer otros bloques.
- Doble clic en un medio para encuadrar y Escape para salir. Pausa antes de exportar varios slides para conservar el mismo fotograma.

## Contenido y salida

- Talento agrupa HostedBy, OnDecks, TheDolls y Gogos. Abre Logos para agregar instancias independientes de CLNDSTN en Sofachrome.
- El nombre usa los bloques Fecha visibles del carrusel en orden cronológico. Duplica Fecha y edita la copia para añadir otra fecha. Se omiten días repetidos y se usa la semana ISO del primero. Si no hay fechas visibles se usa la fecha principal.
- El HTML guarda el carrusel entero. PNG y video generan un archivo por slide seleccionado. Story y Post usan el mismo nombre base.
- En móvil, toca un elemento del flyer para editar el bloque. Las pestañas inferiores separan Contenido, Bloque y Salida. La vista previa local en 127.0.0.1 solo funciona en la máquina donde corre el servidor.

## Estructura

```text
2026/
├── app/                 Código de la interfaz.
├── dist/                Build estático servido por el navegador.
├── docs/                Decisiones y especificaciones del producto.
├── public/
│   ├── assets/          Fondos, texturas, logos y recursos aprobados.
│   ├── fonts/           Fuentes locales, incluidas versiones de prueba.
│   └── templates/       Definiciones de templates y previews.
├── scripts/             Herramientas locales de preparación/exportación.
└── Flyer_generator_brief.md
```

## Principio de versiones

Esta carpeta representa la versión 2026. Para 2027 se duplicará la carpeta completa y se conservarán las reglas, componentes y decisiones que sigan vigentes. Los templates de cada año deben poder cambiar sin romper los datos ni la aplicación base.

## Ornamentos

En Contenido → Ornamentos puedes agregar un rectángulo de tinta sólida o un radial. La elipse muestra el radial completo en proporción 4∶3. Recuadro permite cambiar el ancho y alto del recorte sin deformar el radial centrado. Al volver de Elipse a Recuadro se recupera el recorte previo.
