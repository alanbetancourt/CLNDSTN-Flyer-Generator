# Flyer Studio 0.9.7 · Pausa por Emily

[Editor publicado](https://clndstn-flyer-generator.vercel.app/) · Commit 43d5d9d. La 1.0 sigue pendiente.

## Qué cambió

- Interfaz en naranja `#FF4723`, fondo oscuro `#190A12`, paneles `#211214` y texto claro `#FFA397`. La paleta del flyer sigue siendo independiente.
- Más espacio entre campos y mejor distinción entre nombres de capas, categorías y controles.
- Orden de módulos web → Evento, Talento, Texto, Logos, Formas, Medios, Tintas y Fuentes.
- En móvil, el zoom inicial encuadra el slide activo. En pantallas estrechas de al menos 531 px de alto, el visor ocupa el 60 % del área principal. En escritorio se conserva la vista del conjunto.

## Verificación y pendientes

Se verificaron la versión en producción, ambos builds y la recuperación simulada del flyer y de los slides seleccionados al volver de Google. Falta revisar el visor en un teléfono real con varios slides y el teclado abierto. La prueba scripts/test-layout.mjs detecta solapamientos en el generador retirado. Revisarla antes de reactivar el acomodo automático.

## Después de Emily

Alan diseñará en Figma la interfaz y el flujo móvil antes de avanzar con motion. Priorizar edición rápida en teléfono y controles avanzados en escritorio.

### Motion · Propuesta para prototipar

1. Elegir un flyer real y dos referencias de movimiento. Probar en Fusion de DaVinci Resolve para aprender nodos o en After Effects para explorar efectos conocidos. Recrear en código los movimientos elegidos.
2. Empezar con título, fecha y talento. Dar a cada capa una entrada y una salida. Probar desplazamiento y fundido con controles compactos de duración, retraso y curva de velocidad.
3. Tomar como referencia el orden de animación de Keynote. Permitir reordenar y enlazar capas con «Con la anterior» o «Después de la anterior». Ejemplo de prueba → título y fecha juntos, luego los nombres escalonados.
4. Usar la misma secuencia para previsualizar y exportar video. Comprobar que el PNG conserve la composición completa, que una plantilla antigua abra sin movimiento y que el ritmo coincida en vista previa y exportación.

Las transiciones entre slides quedan para una segunda prueba. Ninguna de estas funciones de motion forma parte de la 0.9.7.
