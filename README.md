# Clandestina Flyer Generator · 2026

Base de trabajo para el primer generador interno de flyers de Clandestina.

## Estado

- Brief inicial: disponible.
- Prototipo local de Popsada con dos slides. Abrir `dist/index.html` después de compilar con `node scripts/build.mjs` desde esta carpeta.
- Elegir slide, editar campos, agregar cada persona por separado y arrastrar bloques. La fecha y el tono se comparten. Título y horario se vinculan por defecto. Desactiva la vinculación para personalizarlos por slide. Usa Guardar antes de recargar y abre el HTML descargado para seguir editando. La copia incluye las fuentes y los medios, mantenla en local.
- El PNG toma el slide activo a 1080 × 1920 o su recorte central a 1080 × 1440. El video se captura como fotograma.
- Los archivos en public/fonts y el recorte opcional public/assets/popsada-local.jpg son locales. Las rutas exactas están en app/style.css. El HTML generado incluye fuentes de prueba y se mantiene fuera de Git.

## Tipografía y orden del carrusel

La altura de cada renglón va de la línea base a la parte superior de la H mayúscula. Los acentos y descendientes pueden sobresalir. El tracking se expresa en milésimas de em, con niveles 0 a 4. El logo usa mayor separación por defecto al reducir la altura. La elección manual prevalece hasta cambiar la fuente.

Las flechas a los lados de los números mueven el slide seleccionado junto con sus capas. Los bloques que cruzan una unión viajan con el slide que los contiene. El fondo continuo conserva su posición. Deshacer y Rehacer admiten los cambios de orden.

## Pruebas de composición

- La retícula fija de 40 px atraviesa el carrusel. Arrastra un elemento sobre la unión para repartirlo entre dos PNG. Las flechas lo mueven una celda.
- Cada etiqueta tiene una opción para mover el grupo. Enter separa dos líneas y Segundo nombre cambia el tratamiento de la segunda parte. Los tags vinculados usan Suisse Bold a 20 px por renglón.
- Sube una imagen o video como bloque o fondo común. El semitono es obligatorio, con puntos de 4 a 40 px. Cada capa se compone en Diferencia. Las muestras de tinta anticipan el resultado sobre el color base, antes de superponer otros bloques.
- Doble clic en un medio para encuadrar y Escape para salir. Pausa antes de exportar varios slides para conservar el mismo fotograma.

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
