# Flyer Studio 2026 · Especificación de la versión 0.9.1

## Alcance

Herramienta interna de Clandestina para producir un carrusel por evento. La familia inicial es Popsada. El asistente local compone la portada según el título y la fecha y genera slides adicionales para el reparto. Admite tres DJs por grupo de slide y cinco Dolls por slide. Se revisa el resultado antes de exportar.

## Composición tipográfica

La revisión visual de 174 referencias de baja resolución de 2026 orientó las reglas. Los carruseles iniciales repiten la cabecera. En las semanas intermedias aparecen franjas de nombres y logos al pie. En las últimas semanas cobran más peso el título, los pares de fecha y marca, y los tags pequeños cercanos a su fuente.

Shuffle calcula las dimensiones en Canvas. Reserva las capas fijas y el texto que cruza desde otro slide. Agrupa el talento por categoría, ajusta tamaños y coloca los tags en huecos. Los highlights móviles vuelven al tamaño mínimo. El contenido gráfico se conserva oculto. Si falta espacio, la propuesta queda desactivada. En Nuevo se avisa qué slides requieren ajuste manual si tampoco cabe la alternativa Díptico.

Las referencias y fuentes quedan fuera del sitio público. Las seis WOFF2 de la compilación local se leen de public/fonts según app/style.css.

## Editor

- En escritorio, los módulos y las capas flanquean el monitor. Seleccionar un elemento abre sus ajustes de Forma, Tinta y Acciones. Hasta 880 px de ancho se usan las pestañas Módulos, Capas y Salida.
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

El highlight se redondea hacia arriba a columnas de 40 px. Por ejemplo, 106 px requiere 120 px y 122 px requiere 160 px. Se puede ampliar, alinear y restablecer. El ancho y alto del recorte del radial son independientes del tamaño del dibujo de 48 rayos. Un rectángulo sólido usa una sola tinta.

## Fecha y tintas

Fecha permite mostrar el día, el número o los dos. Separar crea dos bloques con la misma fecha, y Reunir conserva el estilo del día y el tracking del número. Duplicar permite una fecha independiente.

Paleta y fondo admite entre tres y seis tintas. El tono general rota todas y el tono individual modifica la tinta seleccionada. Las paletas compactas sustituyen el casi negro para conservar contraste en Diferencia. Los degradados lineal y reflejado usan dos tintas. El metálico añade una tercera automáticamente. Los bloques llevan un halo exterior con desenfoque de 8 px al 32 % y una máscara que excluye el interior. Las cruces se dibujan al final en blanco opaco con Diferencia.

## Salida y persistencia

El render usa Canvas y composición en Diferencia. Las imágenes y videos reciben semitono de 4 a 40 px. La máscara admite zoom y desplazamiento. Story mide 1080 × 1920 px y Post recorta 240 px arriba y abajo para producir 1080 × 1440 px. PNG y video duplican la resolución a 2160 × 3840 y 2160 × 2880 px respectivamente para Story y Post.

Guardar genera un HTML con carrusel y medios. Solo la compilación local incluye fuentes. Recargar sin guardar pierde la sesión. PNG y video producen el slide activo. El video se graba en tiempo real sin audio y depende de los formatos del navegador. El nombre se calcula con semana ISO, día o combinación y posición del slide.

Consulta el [manual local](../README.md) y las [pruebas pendientes](RELEASE_6_1.md).
