# Cierre 6.1 · 17 de diciembre de 2026

## Historial

| Revisión | Commit | Cambios |
|---|---|---|
| Tipografía | `8af403c` | Altura de mayúsculas, cinco niveles de tracking y orden reversible del carrusel. |
| 5.1 | `938f8e1` | Controles comunes, talento y logos, salida móvil y exportación de video con nombre. |
| 6.0 | `3684b24` | Interfaz clara, lienzo oscuro, creación guiada, mayor interletrado de la cabecera y marca fija con tracking cero. |
| 6.1 | `8d9c152` | Acciones por bloque, highlight ajustado al texto, radial 4∶3 y rectángulos. |

La etiqueta anotada `v6.1` incluye el cierre documental. La aplicación sigue siendo local. El repositorio público excluye el HTML compilado, las fuentes y el material de referencia. Revisa los permisos de los recursos antes de distribuir una compilación.

## Pruebas realizadas

- 6.0 en navegador de escritorio y vistas móviles simuladas de 390 y 412 px. Se completaron las cinco preguntas, se corrigió una superposición de título y fecha, se recuperó Popsada con Deshacer y se comprobó la salida PNG Story.
- 6.1 en navegador. Se seleccionó y duplicó el título. Al cambiar la copia de Popsada a Club, el ancho mínimo pasó de 936 a 424 px con altura de 320 px. El título original se conservó y se eliminó la copia.
- Se agregó un radial, se cambió a Elipse y se verificó la proporción del dibujo. Se comprobó que el rectángulo aparece con controles separados de 320 y 160 px.

## Pendientes de validación

1. En un teléfono físico, comprobar teclado, arrastre, selección y guardado del HTML. Reabrirlo y comparar textos, medios y orden.
2. Variar solo el alto de un rectángulo. En el radial modificar ambos ejes de la máscara, alternar formas y comprobar que se recupera el recorte.
3. Ampliar un highlight, cambiar fuente y tamaño, restablecerlo y comparar dos líneas con descendientes contra Illustrator.
4. Probar un video cruzando la unión y comparar el PNG, el video y el recorte Post en Chrome y Safari. Verificar formato, duración, nombres y ausencia de guías.
5. Revisar nombres largos, tags, slides sin talento y superposiciones. El asistente aún requiere revisión visual.

## Exploración futura, sin implementar

- Estudiar seis a diez ejemplos representativos por tipo de evento. Registrar anclajes, tamaños, espacios libres y cruces de slide que Alan considere intencionales.
- Probar tres composiciones con los mismos datos. Una centrada en el título, otra en la imagen y otra en el reparto.
- Mantener fijos los bloques elegidos y variar solo el resto. Guardar una semilla para recuperar una variante y permitir volver atrás.
- Descartar versiones con fechas cortadas, nombres ilegibles o información fuera de la zona útil. Permitir superposición ornamental intencional.
- Evaluar primero tiempo hasta exportar, ajustes manuales y preferencia visual. Dejar animación y personalización de la interfaz para una etapa posterior.
