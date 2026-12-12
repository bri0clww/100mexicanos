# 100mexicanos
# 100 Mexicanos Dijeron — Edición TV Show Pro

Juego de concurso interactivo con **panel del presentador**, **pantalla pública** sincronizada en tiempo real y **gestor visual de banco de preguntas y respuestas**.

## Cómo usarlo

1. Abre `index.html` (recomendado en Chrome o Edge).
2. **Panel del presentador**: controla equipos, turnos, tablero, audio y tu **Banco de Preguntas** personalizado.
3. **Pantalla pública**: se abre en otra ventana/pestaña; arrástrala al proyector o TV y presiona `F` para pantalla completa.
4. En la pantalla pública haz clic en *Activar sonido y comenzar* para habilitar los efectos de audio y la música del estudio.

> Si usas Firefox con archivos locales (`file://`), sirve la carpeta con `python -m http.server` y abre `http://localhost:8000`.

## Novedades incluidas

- **Frontend estilo estudio de TV**: tablero LED con tarjetas 3D flip, luces de escenario, indicadores de turno, multiplicadores (`x1`, `x2`, `x3`), modo **Robo de Puntos**, destello dramático de **Strikes (X)** con sacudida y lluvia de **confeti**.
- **Gestor completo de preguntas y respuestas**:
  - Agrega, edita o elimina tus propias preguntas desde el panel del presentador (con sinónimos y auto-ajuste a 100 puntos).
  - Crea tus propias categorías o selecciona exactamente qué preguntas entran en cada partida.
  - Importa y exporta tu banco personalizado en **JSON** o **Texto rápido** (`Pregunta | Respuesta:Puntos`).
  - Se guarda automáticamente en `localStorage` junto con las preguntas base.
- **Audio sintetizado profesional (Web Audio API)**: fanfarria de inicio, ding de acierto, buzzer de error, sirena de robo, aplausos, redoble, música ambiental y tic-tac de reloj sin depender de archivos externos.

## Estructura del proyecto

```
100_mexicanos_dijeron/
├── index.html              # Menú principal con acceso a presentador, público y editor
├── presentador.html        # Consola de control del presentador + modal gestor de preguntas
├── publico.html            # Pantalla del escenario / proyector
├── LEEME.md                # Guía rápida
├── css/
│   ├── base.css            # Variables, tema estudio TV, animaciones 3D y modales
│   ├── presentador.css     # Estilos del panel de control y gestor de banco
│   └── publico.css         # Estilos del tablero LED, marcador y efectos visuales
└── js/
    ├── datos/
    │   └── preguntas.js    # Banco base de preguntas y gestor de almacenamiento local
    ├── nucleo/
    │   ├── config.js       # Reglas, claves de almacenamiento y atajos
    │   ├── utilidades.js   # Funciones auxiliares y coincidencia inteligente
    │   ├── motor.js        # Lógica del juego (rondas, robo, dinero rápido, banco dinámico)
    │   ├── sincronizacion.js # Comunicación en tiempo real entre ventanas
    │   └── sonido.js       # Sintetizador de audio y música de TV con Web Audio API
    ├── presentador/
    │   ├── vistas.js       # Renderizado del panel del presentador y editor de banco
    │   └── presentador.js  # Eventos, teclado, CRUD de preguntas e importación/exportación
    └── publico/
        ├── vistas.js       # Renderizado del tablero 3D y efectos del escenario
        └── publico.js      # Sincronización, audio y buzzers en pantalla pública
```
