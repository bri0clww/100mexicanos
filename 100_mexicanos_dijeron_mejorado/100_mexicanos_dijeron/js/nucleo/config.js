/**
 * Configuración general del juego.
 * Aquí se cambian reglas, claves de almacenamiento y teclas sin tocar la lógica.
 */
window.CONFIG = Object.freeze({
  // Comunicación entre la ventana del presentador y la pantalla pública
  CANAL: '100md-canal',
  CLAVE_ESTADO: '100md:estado',
  CLAVE_COMANDO: '100md:comando',
  CLAVE_PARTIDA: '100md:partida',   // autoguardado para continuar una partida
  CLAVE_BANCO: '100md:banco_v1',    // banco personalizado de preguntas en localStorage
  LATIDO_MS: 2000,
  LATIDO_VENCE_MS: 5000,

  // Reglas
  MAX_ERRORES: 3,
  MULTIPLICADORES: [1, 2, 3],       // un valor por ronda; después viene la ronda final
  PREGUNTAS_FINAL: 5,
  META_FINAL: 200,
  SEGUNDOS_FINAL: { min: 15, max: 120, defecto: 30 },

  // Equipos
  EQUIPOS: [
    { clave: 'azul', nombre: 'Equipo azul' },
    { clave: 'rojo', nombre: 'Equipo rojo' },
  ],

  // Teclas (también funcionan en la pantalla pública para los jugadores)
  TECLAS: {
    buzzer: ['a', 'l'],             // equipo azul, equipo rojo
    error: 'x',
    reiniciarBuzzer: ' ',
  },
});
