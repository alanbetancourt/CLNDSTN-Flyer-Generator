# Clandestina Flyer Generator · 2026

Base de trabajo para el primer generador interno de flyers de Clandestina.

## Estado

- Brief inicial: disponible.
- Prototipo local de Popsada con dos slides. Abrir `dist/index.html` después de compilar con `node scripts/build.mjs` desde esta carpeta.
- Elegir slide, editar campos, agregar cada persona por separado y arrastrar bloques. La fecha y el tono se comparten. Título y horario se vinculan por defecto. Desactiva la vinculación para personalizarlos por slide. Usa Guardar antes de recargar y abre el HTML descargado para seguir editando. La copia incluye las fuentes y los medios, mantenla en local.
- El PNG toma el slide activo a 1080 × 1920 o su recorte central a 1080 × 1440. El PNG conserva el fotograma actual. Si hay video visible, Video graba el slide activo en tiempo real y sin audio, desde el inicio hasta la duración del clip más largo. Mantén la pestaña activa. Se intenta MP4 y se permite WebM si el navegador lo requiere.
- Los archivos en public/fonts y el recorte opcional public/assets/popsada-local.jpg son locales. Las rutas exactas están en app/style.css. El HTML generado incluye fuentes de prueba y se mantiene fuera de Git.

## Tipografía y orden del carrusel

La altura de cada renglón va de la línea base a la parte superior de la H mayúscula. Los acentos y descendientes pueden sobresalir. El tracking se expresa en milésimas de em, con niveles 0 a 4. El logo usa mayor separación por defecto al reducir la altura. La elección manual prevalece hasta cambiar la fuente.

El ancho mínimo de la caja se calcula con la línea más ancha y se redondea hacia arriba a la retícula de 40 px. Si la caja se ensancha por el contenido, recupera el ancho elegido cuando el texto vuelve a caber. Todos los textos editables tienen altura de mayúsculas por renglón y accesos de 20, 40 y 80 px. Activa Highlight para ajustar el alto de la caja y la alineación horizontal y vertical dentro de ella. La marca CLNDSTN® permanece fija.

Las flechas a los lados de los números mueven el slide seleccionado junto con sus capas. Los bloques que cruzan una unión viajan con el slide que los contiene. El fondo continuo conserva su posición. Deshacer y Rehacer admiten los cambios de orden.

## Pruebas de composición

- La retícula fija de 40 px atraviesa el carrusel. Arrastra un elemento sobre la unión para repartirlo entre dos PNG. Las flechas lo mueven una celda.
- Cada etiqueta tiene una opción para mover el grupo. Enter separa dos líneas y Segundo nombre cambia el tratamiento de la segunda parte. Los tags vinculados usan Suisse Bold y empiezan en 20 px por renglón.
- Sube una imagen o video como bloque o fondo común. El semitono es obligatorio, con puntos de 4 a 40 px. Cada capa se compone en Diferencia. Las muestras de tinta anticipan el resultado sobre el color base, antes de superponer otros bloques.
- Doble clic en un medio para encuadrar y Escape para salir. Pausa antes de exportar varios slides para conservar el mismo fotograma.

## Contenido y salida

- Talento agrupa HostedBy, OnDecks, TheDolls y Gogos. Abre Logos para agregar instancias independientes de CLNDSTN en Sofachrome.
- El nombre de HTML, PNG y video usa la semana ISO de la fecha principal y la posición actual del slide. Ejemplo de un solo día, `CLNDSTN_052_Sabado_01.png`. En Días del flyer, añade días para nombres como `CLNDSTN_048_JUE-VIE_02.png`. Cambiar la fecha reinicia los días adicionales. La selección afecta al nombre de archivo. La fecha impresa sigue siendo la principal.
- El HTML guarda el carrusel entero. PNG y video exportan un solo slide. Story y Post usan el mismo nombre base.
- En móvil, toca un elemento del flyer para editar el bloque. Las pestañas inferiores separan Contenido, Bloque, Color y Salida. La vista previa local en 127.0.0.1 solo funciona en la máquina donde corre el servidor.

## Estructura

```text
2026/
├── app/                 Código de la interfaz.
├── dist/                Build estático servido por el navegador.
├── docs/                Decisiones y especificaciones del producto.
├── public/
│   ├── assets/          Fondos, texturas, logos y recursos aprobados.
│   ├── fonts/           Tipografías con licencia confirmada.
│   └── templates/       Definiciones de templates y previews.
├── scripts/             Herramientas locales de preparación/exportación.
└── Flyer_generator_brief.md
```

## Principio de versiones

Esta carpeta representa la versión 2026. Para 2027 se duplicará la carpeta completa y se conservarán las reglas, componentes y decisiones que sigan vigentes. Los templates de cada año deben poder cambiar sin romper los datos ni la aplicación base.

## Próximo paso

Validar Popsada contra el arte original. El destello se dibuja en Canvas, el logo es tipográfico y el semitono es rasterizado.
