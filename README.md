# Clandestina Flyer Generator · 2026

Versión 7 · Laboratorio generativo 2026. Editor interno en HTML, JavaScript y Canvas.

[Especificación vigente](docs/PRODUCT_SPEC.md) · [Decisiones](docs/DECISIONS.md) · [Cambios y pruebas](docs/RELEASE_6_1.md) · [Recursos](docs/ASSET_INTAKE.md)

## Variaciones y gráficos

En **Contenido → Variaciones** compara Titular, Cartel, Contraste y Ritmo. La semilla reproduce las posiciones con los mismos datos, fuentes y bloqueos. **Fijar en variaciones** protege la geometría de la capa elegida. La selección solo sustituye el slide activo y se puede deshacer. El algoritmo prioriza el recorte de Post, evita cruces entre cajas de texto y penaliza gráficos sobre información clave. Revisa el contraste antes de exportar.

Los tres gráficos de Canvas se pueden ajustar, superponer, convertir en fondo y animar. Sin video de origen, la grabación dura seis segundos. Con video, manda la duración del clip más largo. Pausar afecta a toda la vista previa.

## Vercel

El proyecto conectado a main usa `node scripts/build.mjs --web` y publica únicamente `web-dist`. El build web sustituye la foto por Órbita y arranca con tipografías del sistema. En **Fuentes locales** carga las fuentes autorizadas desde tu dispositivo antes de componer. Solo se conservan en memoria y deben volver a cargarse al reabrir el HTML web. Los medios añadidos sí se guardan en el editable. La compilación local completa sigue separada.

## Inicio local

Con Node instalado, coloca las cinco fuentes locales en las rutas de `app/style.css`. Agrega la imagen de referencia si quieres reproducir Popsada completa. Compila y sirve el resultado desde la carpeta 2026.

```sh
node scripts/build.mjs
python3 -m http.server 8716 --bind 127.0.0.1 --directory dist
```

Abre http://127.0.0.1:8716/ y recarga después de cada compilación. Git contiene el código. El HTML resultante y los editables contienen recursos privados y quedan fuera del repositorio.

## Dos formas de empezar

**Crear rápido** pide título, fecha, horario, DJs y Dolls. Separa los nombres con comas y deja vacíos los grupos opcionales. Al terminar reemplaza el carrusel actual. Deshacer recupera el anterior mientras la pestaña siga abierta. En móvil pasa directamente a Salida.

**Edición manual** abre Popsada. Selecciona un bloque en el flyer para duplicarlo, eliminarlo o cambiar su tamaño. Las copias de títulos y horarios se editan por separado. La fecha sigue siendo común.

## Estado

- Brief inicial: disponible.
- Prototipo local de Popsada con dos slides. Abrir `dist/index.html` después de compilar con `node scripts/build.mjs` desde esta carpeta.
- Elegir slide, editar campos, agregar cada persona por separado y arrastrar bloques. La fecha y el tono se comparten. Título y horario se vinculan por defecto. Desactiva la vinculación para personalizarlos por slide. Usa Guardar antes de recargar y abre el HTML descargado para seguir editando. La copia incluye las fuentes y los medios, mantenla en local.
- El PNG toma el slide activo a 1080 × 1920 o su recorte central a 1080 × 1440. El PNG conserva el fotograma actual. Si hay video visible, Video graba el slide activo en tiempo real y sin audio, desde el inicio hasta la duración del clip más largo. Mantén la pestaña activa. Se intenta MP4 y se permite WebM si el navegador lo requiere.
- Los archivos en public/fonts y el recorte opcional public/assets/popsada-local.jpg son locales. Las rutas exactas están en app/style.css. El HTML generado incluye fuentes de prueba y se mantiene fuera de Git.

## Tipografía y orden del carrusel

La altura de cada renglón va de la línea base a la parte superior de la H mayúscula. Los acentos y descendientes pueden sobresalir. El tracking se expresa en milésimas de em, con niveles 0 a 4. El logo usa mayor separación por defecto al reducir la altura. La elección manual prevalece hasta cambiar la fuente.

El highlight empieza con el ancho de la línea más larga, redondeado al píxel superior, y la altura de los renglones. Crece y se reduce al editar. Puedes ampliar cada eje y usar **Ajustar al texto** para restablecer ambos. Todos los textos editables tienen altura de mayúsculas por renglón y accesos de 20, 40 y 80 px. Activa Highlight para ajustar el alto de la caja y la alineación horizontal y vertical dentro de ella. La marca CLNDSTN® se puede mover y tiene tracking +50 en milésimas de em.

Las flechas a los lados de los números mueven el slide seleccionado junto con sus capas. Los bloques que cruzan una unión viajan con el slide que los contiene. El fondo continuo conserva su posición. Deshacer y Rehacer admiten los cambios de orden.

## Pruebas de composición

- La retícula fija de 40 px atraviesa el carrusel. Arrastra un elemento sobre la unión para repartirlo entre dos PNG. Las flechas lo mueven una celda.
- Cada etiqueta tiene una opción para mover el grupo. Enter separa dos líneas y Segundo nombre cambia el tratamiento de la segunda parte. Los tags vinculados usan Suisse Bold y empiezan en 20 px por renglón.
- Sube una imagen o video como bloque o fondo común. El semitono es obligatorio, con puntos de 4 a 40 px. Cada capa se compone en Diferencia. Las muestras de tinta anticipan el resultado sobre el color base, antes de superponer otros bloques.
- Doble clic en un medio para encuadrar y Escape para salir. Pausa antes de exportar varios slides para conservar el mismo fotograma.

## Contenido y salida

- Talento agrupa HostedBy, OnDecks, TheDolls y Gogos. Abre Logos para agregar instancias independientes de CLNDSTN en Sofachrome.
- El nombre usa los bloques Fecha visibles del carrusel en orden cronológico. Duplica Fecha y edita la copia para añadir otra fecha. Se omiten días repetidos y se usa la semana ISO del primero. Si no hay fechas visibles se usa la fecha principal.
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
│   ├── fonts/           Fuentes locales, incluidas versiones de prueba.
│   └── templates/       Definiciones de templates y previews.
├── scripts/             Herramientas locales de preparación/exportación.
└── Flyer_generator_brief.md
```

## Principio de versiones

Esta carpeta representa la versión 2026. Para 2027 se duplicará la carpeta completa y se conservarán las reglas, componentes y decisiones que sigan vigentes. Los templates de cada año deben poder cambiar sin romper los datos ni la aplicación base.

## Ornamentos

En Contenido → Ornamentos puedes agregar un rectángulo de tinta sólida o un radial. La elipse muestra el radial completo en proporción 4∶3. Recuadro permite cambiar el ancho y alto del recorte sin deformar el radial centrado. Al volver de Elipse a Recuadro se recupera el recorte previo.
