/**
 * Arranque de la pantalla pública: recibe el estado del presentador,
 * lo dibuja, reproduce sonidos, lanza confeti y manda los buzzers de los jugadores.
 */
(function () {
  'use strict';

  const { $ } = Utilidades;
  const { TECLAS, LATIDO_MS, META_FINAL } = CONFIG;

  const canal = new Canal();
  const sonido = new Sonido();

  let ultimoEvento = null;
  let ultimoEstado = null;
  const DURACION_DESTELLO_MS = 1150;
  const PIEZAS_CONFETI = 80;
  const COLORES_CONFETI = ['#ffd447', '#38dcff', '#ff4d67', '#36e88a', '#ffffff'];

  /* ---------- Estado recibido ---------- */

  function recibirEstado(estado) {
    ultimoEstado = estado;
    VistasPublico.render(estado);

    sonido.configurar(estado.audio);
    sonido.musica(estado.fase === 'ronda' || estado.fase === 'final');

    reaccionarAlEvento(estado.evento, estado);
  }

  function reaccionarAlEvento(evento, estado) {
    if (ultimoEvento === null) {
      ultimoEvento = evento.id;
      return;
    }
    if (evento.id === ultimoEvento) return;
    ultimoEvento = evento.id;

    sonido.efecto(evento.tipo);
    if (evento.tipo === 'error' || evento.tipo === 'robo') {
      mostrarDestelloError(evento.errores || 1);
    }
    if (evento.tipo === 'ganador' || evento.tipo === 'puntos') {
      lanzarConfeti(evento.tipo === 'ganador' ? 90 : 35);
    }
    if (estado.fase === 'final' && estado.final && estado.final.indice >= estado.final.preguntas.length && estado.final.total >= META_FINAL) {
      lanzarConfeti(90);
    }
  }

  /* ---------- Efectos visuales ---------- */

  function mostrarDestelloError(cantidad = 1) {
    const destello = $('destello-error');
    const escenario = $('escenario');
    destello.textContent = '✕ '.repeat(cantidad).trim();
    destello.classList.add('visible');
    escenario.classList.remove('sacudida');
    void escenario.offsetWidth;
    escenario.classList.add('sacudida');
    setTimeout(() => destello.classList.remove('visible'), DURACION_DESTELLO_MS);
  }

  function lanzarConfeti(cantidad = PIEZAS_CONFETI) {
    for (let i = 0; i < cantidad; i++) {
      const pieza = document.createElement('i');
      pieza.className = 'confeti';
      pieza.style.left = `${Math.random() * 100}vw`;
      pieza.style.background = COLORES_CONFETI[i % COLORES_CONFETI.length];
      pieza.style.animationDelay = `${Math.random() * 0.8}s`;
      document.body.appendChild(pieza);
      setTimeout(() => pieza.remove(), 4200);
    }
  }

  function alternarPantallaCompleta() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  }

  /* ---------- Entrada del usuario ---------- */

  function activarSonido() {
    sonido.activar();
    $('activar-sonido').hidden = true;
    if (ultimoEstado) recibirEstado(ultimoEstado);
  }

  function alPresionarTecla(evento) {
    const tecla = evento.key.toLowerCase();
    const equipo = TECLAS.buzzer.indexOf(tecla);

    if (equipo >= 0) canal.enviarComando({ tipo: 'buzzer', equipo });
    if (tecla === 'f') alternarPantallaCompleta();
  }

  /* ---------- Arranque ---------- */

  function iniciar() {
    canal.alRecibirEstado(recibirEstado);

    const guardado = canal.leerEstadoGuardado();
    if (guardado) recibirEstado(guardado);

    canal.enviarComando({ tipo: 'hola' });
    setInterval(() => canal.enviarComando({ tipo: 'latido' }), LATIDO_MS);

    document.addEventListener('keydown', alPresionarTecla);
    document.querySelector('[data-accion="activarSonido"]').addEventListener('click', activarSonido);
  }

  iniciar();
})();
