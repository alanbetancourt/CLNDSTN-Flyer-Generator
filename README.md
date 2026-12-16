# Clandestina Flyer Generator · 2026

Base de trabajo para el primer generador interno de flyers de Clandestina.

## Estado

- Brief inicial: disponible.
- Aplicación: scaffold preparado; pendiente de integrar diseño y assets.
- Templates: pendientes de selección y normalización.
- Exportación: pendiente de implementar.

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

Seleccionar una familia de flyers representativa y documentar sus campos, módulos bloqueados, módulos variables, reglas del grid de 20 × 20 px y formatos de exportación.
