/**
 * Dibujo del panel del presentador y del Gestor del Banco de Preguntas.
 */
window.VistasPresentador = (function () {
  'use strict';

  const { $, escapar, formatearTiempo } = Utilidades;
  const { MAX_ERRORES, MULTIPLICADORES, PREGUNTAS_FINAL, META_FINAL } = CONFIG;

  const VISTAS = ['configuracion', 'ronda', 'final', 'fin'];

  function mostrarVista(fase) {
    VISTAS.forEach((vista) => {
      $(`vista-${vista}`).classList.toggle('activa', vista === fase);
    });
  }

  /* ---------- Ronda ---------- */

  function dibujarEquipos(estado) {
    estado.equipos.forEach((equipo, i) => {
      $(`nombre-${i}`).textContent = equipo.nombre;
      $(`puntos-${i}`).textContent = equipo.puntos;
      $(`equipo-${i}`).classList.toggle('tiene-turno', estado.turno === i);
      $(`buzzer-${i}`).disabled = estado.turno !== null || estado.rondaTerminada;

      $(`entregar-${i}`).textContent = `Banco → ${equipo.nombre}`;
      $(`entregar-${i}`).disabled = estado.banco <= 0;
    });

    $('texto-turno').textContent = estado.turno === null ? 'sin asignar' : estado.equipos[estado.turno].nombre;
  }

  function dibujarAvisoRobo(estado) {
    const robando = estado.equipoRobo !== null;
    $('aviso-robo').hidden = !robando;
    if (robando) {
      $('texto-robo').textContent = `¡ROBO! Responde ${estado.equipos[estado.equipoRobo].nombre}`;
    }
  }

  function dibujarErrores(estado) {
    $('errores').innerHTML = Array.from({ length: MAX_ERRORES }, (_, i) =>
      `<span class="error ${i < estado.errores ? 'activo' : ''}">✕</span>`
    ).join('');
  }

  function dibujarRespuestas(estado) {
    $('lista-respuestas').innerHTML = estado.pregunta.respuestas
      .map((respuesta, i) => {
        const sinonimos = respuesta.sinonimos && respuesta.sinonimos.length
          ? `<span class="respuesta-control__sinonimos">Sinónimos: ${escapar(respuesta.sinonimos.join(', '))}</span>`
          : '';
        return `
        <div class="respuesta-control ${respuesta.revelada ? 'revelada' : ''}">
          <span class="respuesta-control__numero">${i + 1}</span>
          <div class="respuesta-control__info">
            <span class="respuesta-control__texto">${escapar(respuesta.texto)}</span>
            ${sinonimos}
          </div>
          <span class="respuesta-control__puntos">${respuesta.puntos * estado.multiplicador}</span>
          <button class="boton boton--chico ${respuesta.revelada ? 'boton--tenue' : 'boton--azul'}"
                  data-accion="revelar" data-indice="${i}" ${respuesta.revelada ? 'disabled' : ''}>
            ${respuesta.revelada ? 'Revelada' : 'Revelar'}
          </button>
        </div>`;
      })
      .join('');
  }

  function dibujarBotonSiguienteRonda(estado) {
    const esUltima = estado.ronda >= MULTIPLICADORES.length;
    $('boton-siguiente-ronda').textContent = esUltima
      ? '⚡ Ir a ronda final'
      : `Siguiente ronda (x${MULTIPLICADORES[estado.ronda]})`;
  }

  function renderRonda(estado) {
    const puntos = estado.multiplicador === 1 ? 'puntos normales' : `puntos x${estado.multiplicador}`;

    $('etiqueta-ronda').textContent = `RONDA ${estado.ronda} · ${puntos.toUpperCase()}`;
    $('categoria-pregunta').textContent = estado.pregunta.categoria;
    $('texto-pregunta').textContent = estado.pregunta.texto;
    $('banco').textContent = estado.banco;
    $('mensaje').textContent = estado.mensaje;

    dibujarEquipos(estado);
    dibujarAvisoRobo(estado);
    dibujarErrores(estado);
    dibujarRespuestas(estado);
    dibujarBotonSiguienteRonda(estado);
  }

  /* ---------- Ronda final ---------- */

  function dibujarOpcionesFinal(final) {
    const hayPregunta = final.indice < PREGUNTAS_FINAL;
    const respuestas = hayPregunta ? final.preguntas[final.indice].respuestas : [];

    $('final-opciones').innerHTML = respuestas
      .map((respuesta, i) => `
        <div class="respuesta-control">
          <div class="respuesta-control__info">
            <span class="respuesta-control__texto">${escapar(respuesta.texto)}</span>
          </div>
          <span class="respuesta-control__puntos">${respuesta.puntos}</span>
          <button class="boton boton--chico boton--azul" data-accion="asignarFinal" data-indice="${i}">Asignar</button>
        </div>`)
      .join('');
  }

  function dibujarResultadosFinal(final) {
    $('final-resultados').innerHTML = final.resultados
      .map((resultado, i) => `
        <div class="final__resultado">
          <span>${i + 1}.</span>
          <span>${resultado ? escapar(resultado.texto) : '—'}</span>
          <strong>${resultado ? `${resultado.puntos} pts` : ''}</strong>
        </div>`)
      .join('');
  }

  function renderFinal(estado) {
    const final = estado.final;
    const hayPregunta = final.indice < PREGUNTAS_FINAL;

    $('final-progreso').textContent = hayPregunta
      ? `Pregunta ${final.indice + 1} de ${PREGUNTAS_FINAL}`
      : 'Ronda final completada';
    $('final-total').textContent = `${final.total} / ${META_FINAL} puntos`;
    $('final-cronometro').textContent = formatearTiempo(final.restante);
    $('final-pregunta').textContent = hayPregunta ? final.preguntas[final.indice].texto : estado.mensaje;

    dibujarOpcionesFinal(final);
    dibujarResultadosFinal(final);
  }

  /* ---------- Fin y audio ---------- */

  function renderFin(estado) {
    const [a, b] = estado.equipos;
    $('resumen-fin').textContent = `${a.nombre}: ${a.puntos} puntos · ${b.nombre}: ${b.puntos} puntos`;
  }

  function renderAudio(audio) {
    $('boton-musica').textContent = `♫ Música: ${audio.musica ? 'ON' : 'OFF'}`;
    $('boton-efectos').textContent = `🔊 Efectos: ${audio.efectos ? 'ON' : 'OFF'}`;
    $('volumen').value = Math.round(audio.volumen * 100);
  }

  /* ---------- Gestor de Banco de Preguntas ---------- */

  function renderListaBanco(banco, filtroTexto = '', filtroCategoria = 'Todas') {
    const q = Utilidades.normalizar(filtroTexto);
    const filtradas = banco.filter((p) => {
      const coincideCat = filtroCategoria === 'Todas' || p.categoria === filtroCategoria;
      if (!coincideCat) return false;
      if (!q) return true;
      const enTexto = Utilidades.normalizar(p.texto).includes(q);
      const enCat = Utilidades.normalizar(p.categoria).includes(q);
      const enResp = p.respuestas.some((r) => Utilidades.normalizar(r.texto).includes(q));
      return enTexto || enCat || enResp;
    });

    const activasTotal = banco.filter((p) => p.activa).length;
    $('contador-preguntas').textContent = `${activasTotal}/${banco.length}`;
    $('tab-contador').textContent = banco.length;

    if (!filtradas.length) {
      $('lista-preguntas-banco').innerHTML = `<p class="texto-suave" style="text-align:center;padding:24px;">No hay preguntas que coincidan con tu búsqueda.</p>`;
      return;
    }

    $('lista-preguntas-banco').innerHTML = filtradas
      .map((p) => `
        <div class="item-banco ${p.activa ? '' : 'inactiva'}">
          <input type="checkbox" class="item-banco__check" data-accion="toggleActivaBanco" data-id="${escapar(p.id)}" ${p.activa ? 'checked' : ''} title="Incluir en partida">
          <div class="item-banco__cuerpo">
            <div class="item-banco__meta">
              <span class="chip-categoria">${escapar(p.categoria)}</span>
              ${p.personalizada ? '<span class="badge-personalizada">★ Personalizada</span>' : ''}
            </div>
            <div class="item-banco__titulo">${escapar(p.texto)}</div>
            <div class="item-banco__respuestas">
              ${p.respuestas.map((r) => `<span class="pill-respuesta">${escapar(r.texto)} <strong>(${r.puntos})</strong></span>`).join('')}
            </div>
          </div>
          <div class="item-banco__acciones">
            <button type="button" class="boton boton--azul boton--chico" data-accion="editarPreguntaBanco" data-id="${escapar(p.id)}">✏️</button>
            <button type="button" class="boton boton--rojo boton--chico" data-accion="eliminarPreguntaBanco" data-id="${escapar(p.id)}">🗑️</button>
          </div>
        </div>`)
      .join('');
  }

  function renderFilasEditor(respuestas = []) {
    const base = respuestas.length ? respuestas : [
      { texto: '', puntos: 35, sinonimos: [] },
      { texto: '', puntos: 25, sinonimos: [] },
      { texto: '', puntos: 18, sinonimos: [] },
      { texto: '', puntos: 12, sinonimos: [] },
      { texto: '', puntos: 6, sinonimos: [] },
      { texto: '', puntos: 4, sinonimos: [] },
    ];

    $('contenedor-filas-respuestas').innerHTML = base
      .map((r, i) => `
        <div class="fila-editor-respuesta">
          <span class="fila-editor-respuesta__num">${i + 1}</span>
          <input type="text" class="campo js-resp-texto" placeholder="Respuesta ${i + 1}" value="${escapar(r.texto)}" required>
          <input type="number" class="campo js-resp-puntos" min="1" max="100" placeholder="Pts" value="${r.puntos}" required>
          <input type="text" class="campo js-resp-sinonimos" placeholder="Sinónimos (separados por coma)" value="${escapar((r.sinonimos || []).join(', '))}">
          <button type="button" class="boton boton--rojo boton--chico" data-accion="quitarFilaRespuesta" title="Quitar fila">✕</button>
        </div>`)
      .join('');
  }

  /* ---------- Entrada principal ---------- */

  function render(estado) {
    mostrarVista(estado.fase);
    if (estado.fase === 'ronda') renderRonda(estado);
    if (estado.fase === 'final') renderFinal(estado);
    if (estado.fase === 'fin') renderFin(estado);
    renderAudio(estado.audio);
  }

  return { render, renderListaBanco, renderFilasEditor };
})();
