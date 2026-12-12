/**
 * Dibujo de la pantalla pública con tarjetas 3D flip.
 * Recibe el estado del presentador y lo renderiza en el escenario.
 */
window.VistasPublico = (function () {
  'use strict';

  const { $, formatearTiempo, escapar } = Utilidades;
  const { MAX_ERRORES, META_FINAL } = CONFIG;

  const VISTAS = ['configuracion', 'ronda', 'final', 'fin'];
  const SEGUNDOS_URGENTES = 5;

  let tableroDibujado = null;

  function mostrarVista(fase) {
    VISTAS.forEach((vista) => {
      $(`vista-${vista}`).classList.toggle('activa', vista === fase);
    });
  }

  /* ---------- Ronda ---------- */

  function etiquetaDeRonda(estado) {
    const puntos = estado.multiplicador === 1 ? 'PUNTOS NORMALES' : `PUNTOS X${estado.multiplicador}`;
    return `RONDA ${estado.ronda} · ${puntos}`;
  }

  function dibujarMarcador(estado) {
    estado.equipos.forEach((equipo, i) => {
      const tieneTurno = estado.turno === i && estado.equipoRobo === null;
      const robando = estado.equipoRobo === i;

      $(`nombre-${i}`).textContent = equipo.nombre;
      $(`puntos-${i}`).textContent = equipo.puntos;
      $(`equipo-${i}`).classList.toggle('tiene-turno', tieneTurno);
      $(`equipo-${i}`).classList.toggle('roba', robando);
      $(`insignia-${i}`).textContent = robando ? '¡ROBO!' : 'TURNO';
    });
    $('banco').textContent = estado.banco;
  }

  function crearTablero(respuestas) {
    const filasPorColumna = Math.max(3, Math.ceil(respuestas.length / 2));
    $('respuestas').style.gridTemplateRows = `repeat(${filasPorColumna}, 1fr)`;

    $('respuestas').innerHTML = respuestas
      .map((_, i) => `
        <div class="respuesta">
          <div class="respuesta__cara respuesta__frente">
            <div class="respuesta__medallon">${i + 1}</div>
          </div>
          <div class="respuesta__cara respuesta__dorso">
            <div class="respuesta__numero">${i + 1}</div>
            <div class="respuesta__texto"></div>
            <div class="respuesta__puntos"></div>
          </div>
        </div>`)
      .join('');
  }

  function dibujarRespuestas(estado) {
    if (tableroDibujado !== estado.numeroPregunta) {
      crearTablero(estado.pregunta.respuestas);
      tableroDibujado = estado.numeroPregunta;
    }

    const tarjetas = $('respuestas').children;
    estado.pregunta.respuestas.forEach((respuesta, i) => {
      if (!tarjetas[i]) return;
      tarjetas[i].classList.toggle('revelada', respuesta.revelada);
      tarjetas[i].querySelector('.respuesta__texto').textContent = respuesta.texto;
      tarjetas[i].querySelector('.respuesta__puntos').textContent = respuesta.puntos * estado.multiplicador;
    });
  }

  function dibujarErrores(estado) {
    $('errores').innerHTML = Array.from({ length: MAX_ERRORES }, (_, i) =>
      `<span class="error ${i < estado.errores ? 'activo' : ''}">✕</span>`
    ).join('');
  }

  function renderRonda(estado) {
    $('etiqueta-ronda').textContent = etiquetaDeRonda(estado);
    $('categoria-ronda').textContent = estado.pregunta.categoria;
    $('pregunta').textContent = estado.pregunta.texto;
    $('mensaje').textContent = estado.mensaje;
    dibujarMarcador(estado);
    dibujarRespuestas(estado);
    dibujarErrores(estado);
  }

  /* ---------- Ronda final ---------- */

  function filaFinal(resultado, indice, actual) {
    const clases = ['final__fila'];
    if (resultado) clases.push('respondida');
    if (resultado && !resultado.acierto) clases.push('fallida');
    if (!resultado && indice === actual) clases.push('actual');

    return `
      <div class="${clases.join(' ')}">
        <div class="respuesta__numero">${indice + 1}</div>
        <div class="respuesta__texto">${resultado ? escapar(resultado.texto) : ''}</div>
        <div class="respuesta__puntos">${resultado ? resultado.puntos : ''}</div>
      </div>`;
  }

  function renderFinal(estado) {
    const final = estado.final;
    const quedanPreguntas = final.indice < final.preguntas.length;

    $('final-meta').textContent = `META: ${META_FINAL} PUNTOS`;
    $('cronometro').textContent = formatearTiempo(final.restante);
    $('cronometro').classList.toggle('urgente', final.corriendo && final.restante <= SEGUNDOS_URGENTES);
    $('final-pregunta').textContent = quedanPreguntas ? final.preguntas[final.indice].texto : estado.mensaje;
    $('final-lista').innerHTML = final.resultados
      .map((resultado, i) => filaFinal(resultado, i, final.indice))
      .join('');
    $('final-total').textContent = final.total;
  }

  /* ---------- Fin ---------- */

  function nombreGanador([a, b]) {
    if (a.puntos === b.puntos) return '¡EMPATE!';
    return `¡${a.puntos > b.puntos ? a.nombre : b.nombre}!`;
  }

  function renderFin(estado) {
    $('ganador').textContent = nombreGanador(estado.equipos);
    estado.equipos.forEach((equipo, i) => {
      $(`fin-nombre-${i}`).textContent = equipo.nombre;
      $(`fin-puntos-${i}`).textContent = equipo.puntos;
    });
    $('fin-final').textContent = estado.final ? `Ronda final: ${estado.final.total} puntos` : '';
  }

  /* ---------- Entrada principal ---------- */

  function render(estado) {
    mostrarVista(estado.fase);
    if (estado.fase === 'ronda') renderRonda(estado);
    if (estado.fase === 'final') renderFinal(estado);
    if (estado.fase === 'fin') renderFin(estado);
  }

  return { render };
})();
