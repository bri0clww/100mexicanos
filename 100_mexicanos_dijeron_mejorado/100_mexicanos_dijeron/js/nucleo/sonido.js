/**
 * Música y efectos de estudio de TV generados con Web Audio API (sin archivos externos).
 * Los navegadores exigen un clic previo: llama a `activar()` desde un botón.
 */
window.Sonido = (function () {
  'use strict';

  /** Cada efecto es una lista de notas: [frecuencia, duración, tipo de onda, retraso]. */
  const EFECTOS = {
    buzzer:   [[880, 0.14, 'square', 0], [1174, 0.18, 'square', 0.08]],
    acierto:  [[587.33, 0.11, 'triangle', 0], [783.99, 0.13, 'triangle', 0.09], [1046.5, 0.24, 'sine', 0.18]],
    error:    [[145, 0.42, 'sawtooth', 0], [110, 0.42, 'sawtooth', 0.02]],
    robo:     [[196, 0.22, 'sawtooth', 0], [146.83, 0.22, 'sawtooth', 0.2], [98, 0.55, 'sawtooth', 0.4]],
    puntos:   [[523.25, 0.11, 'triangle', 0], [659.25, 0.11, 'triangle', 0.1], [783.99, 0.12, 'triangle', 0.2], [1046.5, 0.28, 'triangle', 0.3]],
    pregunta: [[440, 0.1, 'sine', 0], [554.37, 0.15, 'sine', 0.1]],
    ronda:    [[392, 0.14, 'triangle', 0], [493.88, 0.14, 'triangle', 0.14], [587.33, 0.14, 'triangle', 0.28], [783.99, 0.34, 'triangle', 0.42]],
    final:    [[329.63, 0.14, 'square', 0], [440, 0.14, 'square', 0.14], [554.37, 0.14, 'square', 0.28], [659.25, 0.42, 'square', 0.42]],
    tiempo:   [[130.81, 0.7, 'sawtooth', 0], [98, 0.7, 'sawtooth', 0.05]],
    ganador:  [[523.25, 0.18, 'triangle', 0], [659.25, 0.18, 'triangle', 0.18], [783.99, 0.18, 'triangle', 0.36], [1046.5, 0.22, 'triangle', 0.54], [1318.5, 0.65, 'triangle', 0.74]],
    redoble:  [[196, 0.08, 'triangle', 0], [220, 0.08, 'triangle', 0.1], [196, 0.08, 'triangle', 0.2], [220, 0.08, 'triangle', 0.3], [246.94, 0.08, 'triangle', 0.4], [261.63, 0.25, 'triangle', 0.5]],
  };

  const MELODIA = [220, 277.18, 329.63, 440, 329.63, 277.18];
  const PASO_MELODIA_MS = 580;

  class Sonido {
    constructor() {
      this.contexto = null;
      this.temporizadorMusica = null;
      this.pasoMelodia = 0;
      this.ajustes = { musica: true, efectos: true, volumen: 0.35 };
    }

    get listo() {
      return this.contexto !== null;
    }

    activar() {
      const Contexto = window.AudioContext || window.webkitAudioContext;
      if (!Contexto) return;
      this.contexto = this.contexto || new Contexto();
      if (this.contexto.state === 'suspended') this.contexto.resume();
    }

    configurar(ajustes) {
      this.ajustes = { ...this.ajustes, ...ajustes };
    }

    efecto(nombre) {
      if (!this.listo || !this.ajustes.efectos) return;
      if (nombre === 'aplausos') {
        this._aplausos();
        return;
      }
      (EFECTOS[nombre] || []).forEach(([frecuencia, duracion, onda, retraso]) => {
        this._nota(frecuencia, duracion, onda, 0.24, retraso);
      });
    }

    /** Enciende o apaga la música de fondo según `sonar`. */
    musica(sonar) {
      const debeSonar = sonar && this.ajustes.musica && this.listo;
      if (debeSonar && !this.temporizadorMusica) {
        this.temporizadorMusica = setInterval(() => {
          const frecuencia = MELODIA[this.pasoMelodia++ % MELODIA.length];
          this._nota(frecuencia, 0.42, 'triangle', 0.03, 0);
        }, PASO_MELODIA_MS);
      } else if (!debeSonar && this.temporizadorMusica) {
        clearInterval(this.temporizadorMusica);
        this.temporizadorMusica = null;
      }
    }

    _nota(frecuencia, duracion, onda, intensidad, retraso) {
      const inicio = this.contexto.currentTime + retraso;
      const oscilador = this.contexto.createOscillator();
      const ganancia = this.contexto.createGain();

      oscilador.type = onda;
      oscilador.frequency.value = frecuencia;
      ganancia.gain.setValueAtTime(Math.max(0.001, this.ajustes.volumen * intensidad), inicio);
      ganancia.gain.exponentialRampToValueAtTime(0.0008, inicio + duracion);

      oscilador.connect(ganancia);
      ganancia.connect(this.contexto.destination);
      oscilador.start(inicio);
      oscilador.stop(inicio + duracion + 0.02);
    }

    _aplausos() {
      const duracion = 1.4;
      const bufferSize = Math.floor(this.contexto.sampleRate * duracion);
      const buffer = this.contexto.createBuffer(1, bufferSize, this.contexto.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
      }

      const fuente = this.contexto.createBufferSource();
      fuente.buffer = buffer;

      const filtro = this.contexto.createBiquadFilter();
      filtro.type = 'bandpass';
      filtro.frequency.value = 1200;

      const ganancia = this.contexto.createGain();
      ganancia.gain.setValueAtTime(this.ajustes.volumen * 0.35, this.contexto.currentTime);
      ganancia.gain.exponentialRampToValueAtTime(0.001, this.contexto.currentTime + duracion);

      fuente.connect(filtro);
      filtro.connect(ganancia);
      ganancia.connect(this.contexto.destination);
      fuente.start();
    }
  }

  return Sonido;
})();
