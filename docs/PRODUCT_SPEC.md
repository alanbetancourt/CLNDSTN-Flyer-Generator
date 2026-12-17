# Flyer Studio 2026 · Especificación de la versión 7.1

## Alcance

Herramienta interna de Clandestina para producir un carrusel por evento. La familia inicial es Popsada. El asistente local aplica posiciones predefinidas y genera slides adicionales para el reparto. Admite tres DJs por grupo de slide y cinco Dolls por slide. Se revisa el resultado antes de exportar.

## Editor

- Escritorio presenta Contenido y el inspector junto al lienzo. Hasta 880 px de ancho se usan las pestañas Contenido, Bloque y Salida.
- Datos básicos incluyen título, fecha, horario y dirección en tres formatos. Solo el título principal y el horario principal se vinculan opcionalmente entre slides.
- Talento organiza HostedBy, OnDecks, TheDolls y Gogos. Cada persona tiene su propio bloque. Los nombres admiten dos líneas y la unión de dos bloques consecutivos en tags.
- Logos permite varias instancias de Sofachrome. Los tags pueden repetir datos del evento o contener texto libre. CLNDSTN® usa Suisse Regular y es móvil con tracking +50.
- Duplicar conserva el estilo y desplaza la copia una celda cuando cabe. Las capas fijadas conservan su posición al generar variaciones. Deshacer y Rehacer mantienen hasta 50 estados de edición en memoria.
- El usuario puede mover capas, cambiar su orden, atravesar uniones y reordenar slides. La retícula de 40 px se imprime. Las guías de recorte y la selección solo aparecen en el editor.

## Tipografía

Las medidas se toman desde la línea base hasta la parte superior de la H. Se permiten acentos y descendientes fuera de la caja. El espaciado se define en milésimas de em sobre cinco niveles.

| Familia | 0 | 1 | 2 | 3 | 4 | Inicio |
|---|---:|---:|---:|---:|---:|---|
| Cardinal Photo Light | −60 | −45 | −30 | −15 | 0 | 2 |
| Suisse Bold | −95 | −80 | −70 | −60 | −45 | 1 |
| Sofachrome Light | 80 | 100 | 120 | 140 | 142 | 4 hasta 40 px, 3 hasta 80 px, 2 en adelante |
| Skrappa Tight y Sofachrome ExtraLight Italic | −10 | −5 | 0 | 5 | 10 | 2 |

El highlight se ajusta a la medida del texto al activarlo. Se puede ampliar, alinear y restablecer. El ancho y alto del recorte del radial son independientes del tamaño del dibujo de 48 rayos. Un rectángulo sólido usa una sola tinta.

## Salida y persistencia

El render usa Canvas y composición en Diferencia. Las imágenes y videos reciben semitono de 4 a 40 px. La máscara admite zoom y desplazamiento. Story mide 1080 × 1920 px y Post recorta 240 px arriba y abajo para producir 1080 × 1440 px.

Guardar genera un HTML con carrusel y medios. Solo la compilación local incluye fuentes. Recargar sin guardar pierde la sesión. PNG y video producen el slide activo. El video se graba en tiempo real sin audio y depende de los formatos del navegador. El nombre se calcula con semana ISO, día o combinación y posición del slide.

Consulta el [manual local](../README.md) y las [pruebas pendientes](RELEASE_6_1.md).
