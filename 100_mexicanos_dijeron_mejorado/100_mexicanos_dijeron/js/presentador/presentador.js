/**
 * Arranque del panel del presentador: conecta botones, teclado,
 * motor del juego, pantalla pública y el Gestor de Banco de Preguntas.
 */
(function () {
  'use strict';

  const { $, limitar, escapar } = Utilidades;
  const { TECLAS, CLAVE_PARTIDA, LATIDO_VENCE_MS } = CONFIG;

  const canal = new Canal();
  const motor = new Motor(alCambiarEstado);

  let ultimoLatido = 0;

  /* ---------- Sincronización y autoguardado ---------- */

  function alCambiarEstado(estado) {
    canal.publicarEstado(estado);
    VistasPresentador.render(estado);
    guardarPartida(estado);
  }

  function guardarPartida(estado) {
    const enCurso = estado.fase === 'ronda' || estado.fase === 'final';
    try {
      if (enCurso) localStorage.setItem(CLAVE_PARTIDA, JSON.stringify(estado));
      else localStorage.removeItem(CLAVE_PARTIDA);
    } catch (error) {
      /* sin almacenamiento */
    }
  }

  function leerPartidaGuardada() {
    try {
      return JSON.parse(localStorage.getItem(CLAVE_PARTIDA));
    } catch (error) {
      return null;
    }
  }

  /* ---------- Gestor del Banco de Preguntas ---------- */

  function actualizarSelectoresCategorias() {
    const cats = Motor.categorias();
    const catActual = $('categoria').value || 'Todas';
    const catFiltroActual = $('filtro-categoria-banco').value || 'Todas';

    const opcionesHtml = ['Todas', ...cats]
      .map((nombre) => `<option value="${escapar(nombre)}">${nombre === 'Todas' ? 'Todas las categorías' : escapar(nombre)}</option>`)
      .join('');

    $('categoria').innerHTML = opcionesHtml;
    if (['Todas', ...cats].includes(catActual)) $('categoria').value = catActual;

    $('filtro-categoria-banco').innerHTML = opcionesHtml;
    if (['Todas', ...cats].includes(catFiltroActual)) $('filtro-categoria-banco').value = catFiltroActual;

    $('lista-categorias-datalist').innerHTML = cats
      .map((nombre) => `<option value="${escapar(nombre)}">`)
      .join('');

    actualizarResumenBanco();
  }

  function actualizarResumenBanco() {
    const cat = $('categoria').value || 'Todas';
    const activas = Motor.obtenerActivas(cat);
    const totalBanco = Motor.obtenerBanco();
    $('resumen-banco-activo').textContent = `${activas.length} preguntas`;
    $('contador-preguntas').textContent = `${totalBanco.filter((p) => p.activa).length}/${totalBanco.length}`;
    refrescarListaBanco();
  }

  function refrescarListaBanco() {
    VistasPresentador.renderListaBanco(
      Motor.obtenerBanco(),
      $('filtro-busqueda-banco').value,
      $('filtro-categoria-banco').value
    );
  }

  function abrirModalBanco(tabInicial = 'lista') {
    $('modal-banco').hidden = false;
    cambiarTabBanco(tabInicial);
    refrescarListaBanco();
  }

  function cerrarModalBanco() {
    $('modal-banco').hidden = true;
    actualizarSelectoresCategorias();
  }

  function cambiarTabBanco(tab) {
    ['lista', 'formulario', 'importar'].forEach((nombre) => {
      $(`tab-${nombre}`).classList.toggle('activa', nombre === tab);
      $(`panel-banco-${nombre}`).hidden = nombre !== tab;
    });
    if (tab === 'formulario' && !$('edit-pregunta-id').value) {
      prepararNuevaPregunta();
    }
  }

  function prepararNuevaPregunta() {
    $('edit-pregunta-id').value = '';
    $('tab-texto-form').textContent = 'Nueva pregunta';
    $('form-categoria').value = '';
    $('form-texto').value = '';
    VistasPresentador.renderFilasEditor();
    actualizarSumaFormulario();
  }

  function editarPreguntaBanco(id) {
    const pregunta = Motor.obtenerBanco().find((p) => p.id === id);
    if (!pregunta) return;
    $('edit-pregunta-id').value = pregunta.id;
    $('tab-texto-form').textContent = 'Editando pregunta';
    $('form-categoria').value = pregunta.categoria;
    $('form-texto').value = pregunta.texto;
    VistasPresentador.renderFilasEditor(pregunta.respuestas);
    actualizarSumaFormulario();
    cambiarTabBanco('formulario');
  }

  function agregarFilaRespuesta() {
    const contenedor = $('contenedor-filas-respuestas');
    const indice = contenedor.children.length + 1;
    if (indice > 8) return;
    const fila = document.createElement('div');
    fila.className = 'fila-editor-respuesta';
    fila.innerHTML = `
      <span class="fila-editor-respuesta__num">${indice}</span>
      <input type="text" class="campo js-resp-texto" placeholder="Respuesta ${indice}" required>
      <input type="number" class="campo js-resp-puntos" min="1" max="100" value="10" required>
      <input type="text" class="campo js-resp-sinonimos" placeholder="Sinónimos (separados por coma)">
      <button type="button" class="boton boton--rojo boton--chico" data-accion="quitarFilaRespuesta" title="Quitar fila">✕</button>
    `;
    contenedor.appendChild(fila);
    actualizarSumaFormulario();
  }

  function quitarFilaRespuesta(boton) {
    const contenedor = $('contenedor-filas-respuestas');
    if (contenedor.children.length <= 2) return;
    boton.closest('.fila-editor-respuesta').remove();
    [...contenedor.children].forEach((fila, i) => {
      fila.querySelector('.fila-editor-respuesta__num').textContent = i + 1;
    });
    actualizarSumaFormulario();
  }

  function actualizarSumaFormulario() {
    const inputs = [...document.querySelectorAll('#contenedor-filas-respuestas .js-resp-puntos')];
    const suma = inputs.reduce((acc, inp) => acc + (Number(inp.value) || 0), 0);
    const chip = $('suma-puntos-form');
    chip.textContent = `Suma: ${suma} pts`;
    chip.classList.toggle('alerta', suma !== 100);
  }

  function autoAjustarPuntos() {
    const inputs = [...document.querySelectorAll('#contenedor-filas-respuestas .js-resp-puntos')];
    const suma = inputs.reduce((acc, inp) => acc + (Number(inp.value) || 0), 0);
    if (!inputs.length || suma <= 0) return;

    let acumulado = 0;
    inputs.forEach((inp, i) => {
      if (i === inputs.length - 1) {
        inp.value = Math.max(1, 100 - acumulado);
      } else {
        const val = Math.max(1, Math.round(((Number(inp.value) || 0) / suma) * 100));
        inp.value = val;
        acumulado += val;
      }
    });
    actualizarSumaFormulario();
  }

  function guardarFormularioPregunta(evento) {
    evento.preventDefault();
    const filas = [...document.querySelectorAll('#contenedor-filas-respuestas .fila-editor-respuesta')];
    const respuestas = filas.map((fila) => {
      const texto = fila.querySelector('.js-resp-texto').value.trim();
      const puntos = Number(fila.querySelector('.js-resp-puntos').value) || 0;
      const sinonimos = fila.querySelector('.js-resp-sinonimos').value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      return [texto, puntos, sinonimos];
    }).filter((r) => r[0] && r[1] > 0);

    if (respuestas.length < 2) return;
    respuestas.sort((a, b) => b[1] - a[1]);

    Motor.guardarPregunta({
      id: $('edit-pregunta-id').value || null,
      categoria: $('form-categoria').value.trim() || 'Personalizada',
      texto: $('form-texto').value.trim(),
      respuestas,
    });

    prepararNuevaPregunta();
    actualizarSelectoresCategorias();
    cambiarTabBanco('lista');
  }

  function exportarBancoJSON() {
    const datos = Motor.obtenerBanco().map((p) => ({
      categoria: p.categoria,
      texto: p.texto,
      respuestas: p.respuestas.map((r) => [r.texto, r.puntos, r.sinonimos]),
    }));
    const blob = new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'banco_100_mexicanos_dijeron.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  function copiarBancoJSON() {
    const datos = Motor.obtenerBanco().map((p) => ({
      categoria: p.categoria,
      texto: p.texto,
      respuestas: p.respuestas.map((r) => [r.texto, r.puntos, r.sinonimos]),
    }));
    navigator.clipboard.writeText(JSON.stringify(datos, null, 2));
    alert('Banco copiado al portapapeles en formato JSON.');
  }

  function importarDesdeArchivoJSON(evento) {
    const archivo = evento.target.files[0];
    if (!archivo) return;
    const lector = new FileReader();
    lector.onload = () => {
      try {
        const json = JSON.parse(lector.result);
        const lista = Array.isArray(json) ? json : (json.preguntas || []);
        const n = Motor.importarPreguntas(lista);
        actualizarSelectoresCategorias();
        cambiarTabBanco('lista');
        alert(`Se importaron ${n} preguntas correctamente.`);
      } catch (err) {
        alert('El archivo JSON no tiene un formato válido.');
      }
      evento.target.value = '';
    };
    lector.readAsText(archivo);
  }

  function importarDesdeTextoRapido() {
    const crudo = $('texto-carga-rapida').value.trim();
    if (!crudo) return;
    const lineas = crudo.split('\n').map((l) => l.trim()).filter(Boolean);
    const lista = [];

    lineas.forEach((linea) => {
      const partes = linea.split('|').map((p) => p.trim());
      if (partes.length < 3) return;
      const [categoria, texto, respStr] = partes;
      const respuestas = respStr.split(',').map((item) => {
        const [rTexto, rPts] = item.split(':').map((x) => x.trim());
        return [rTexto, Number(rPts) || 10, []];
      }).filter((r) => r[0]);

      if (texto && respuestas.length >= 2) {
        lista.push({ categoria, texto, respuestas });
      }
    });

    const n = Motor.importarPreguntas(lista);
    if (n > 0) {
      $('texto-carga-rapida').value = '';
      actualizarSelectoresCategorias();
      cambiarTabBanco('lista');
      alert(`Se agregaron ${n} preguntas al banco.`);
    } else {
      alert('Revisa el formato: Categoría | Pregunta | Respuesta1:35, Respuesta2:25');
    }
  }

  /* ---------- Acciones de los botones (data-accion) ---------- */

  const ACCIONES = {
    iniciar: () => motor.iniciarPartida(leerConfiguracion()),
    continuar: () => motor.restaurar(leerPartidaGuardada()),
    nuevaPartida: () => motor.nuevaPartida(),
    abrirPublico: () => window.open('publico.html', 'pantalla-publica', 'width=1280,height=720'),

    buzzer: (boton) => motor.asignarTurno(Number(boton.dataset.equipo)),
    reiniciarBuzzer: () => motor.reiniciarBuzzer(),
    error: () => motor.registrarError(),

    revelar: (boton) => motor.revelarRespuesta(Number(boton.dataset.indice)),
    revelarTodas: () => motor.revelarTodas(),
    revelarTexto: () => revelarDesdeCampo(),
    entregarBanco: (boton) => motor.entregarBanco(Number(boton.dataset.equipo)),
    puntos: (boton) => motor.ajustarPuntos(Number(boton.dataset.equipo), Number(boton.dataset.signo) * leerAjuste()),

    siguientePregunta: () => motor.siguientePregunta(),
    siguienteRonda: () => motor.siguienteRonda(),
    terminar: () => motor.terminarJuego(),

    iniciarCronometro: () => motor.iniciarCronometro(),
    pausarCronometro: () => motor.pausarCronometro(),
    registrarFinal: () => registrarFinalDesdeCampo(),
    pasarFinal: () => motor.registrarRespuestaFinal(''),
    asignarFinal: (boton) => motor.asignarRespuestaFinal(Number(boton.dataset.indice)),

    alternarMusica: () => motor.configurarAudio({ musica: !motor.estado.audio.musica }),
    alternarEfectos: () => motor.configurarAudio({ efectos: !motor.estado.audio.efectos }),
    sonarEfecto: (boton) => motor.emitirEfectoManual(boton.dataset.efecto),

    // Gestor del Banco
    abrirBanco: () => abrirModalBanco('lista'),
    cerrarBanco: () => cerrarModalBanco(),
    cambiarTabBanco: (boton) => cambiarTabBanco(boton.dataset.tab),
    toggleActivaBanco: (boton) => {
      Motor.alternarActiva(boton.dataset.id, boton.checked);
      actualizarResumenBanco();
    },
    seleccionarTodasBanco: (boton) => {
      Motor.activarTodas(boton.dataset.valor === '1');
      actualizarResumenBanco();
    },
    editarPreguntaBanco: (boton) => editarPreguntaBanco(boton.dataset.id),
    eliminarPreguntaBanco: (boton) => {
      if (confirm('¿Eliminar esta pregunta del banco?')) {
        Motor.eliminarPregunta(boton.dataset.id);
        actualizarSelectoresCategorias();
      }
    },
    restaurarBancoDefecto: () => {
      if (confirm('¿Restaurar las preguntas originales? Se perderán las personalizadas no exportadas.')) {
        Motor.restaurarBanco();
        actualizarSelectoresCategorias();
      }
    },
    agregarFilaRespuesta: () => agregarFilaRespuesta(),
    quitarFilaRespuesta: (boton) => quitarFilaRespuesta(boton),
    autoAjustarPuntos: () => autoAjustarPuntos(),
    cancelarEdicionPregunta: () => {
      prepararNuevaPregunta();
      cambiarTabBanco('lista');
    },
    exportarJSON: () => exportarBancoJSON(),
    copiarJSON: () => copiarBancoJSON(),
    importarTextoRapido: () => importarDesdeTextoRapido(),
  };

  function alHacerClic(evento) {
    const boton = evento.target.closest('[data-accion]');
    if (!boton || boton.disabled) return;
    const accion = ACCIONES[boton.dataset.accion];
    if (accion) accion(boton);
  }

  /* ---------- Lectura de campos ---------- */

  function leerConfiguracion() {
    return {
      nombres: [$('nombre-equipo-0').value, $('nombre-equipo-1').value],
      categoria: $('categoria').value,
      segundosFinal: $('segundos-final').value,
    };
  }

  function leerAjuste() {
    return limitar(Number($('ajuste').value) || 0, 0, 1000);
  }

  function revelarDesdeCampo() {
    const texto = $('respuesta-manual').value.trim();
    if (!texto) return;
    motor.revelarPorTexto(texto);
    $('respuesta-manual').value = '';
    $('sugerencia-coincidencia').textContent = '';
  }

  function actualizarSugerenciaEnVivo() {
    if (motor.estado.fase !== 'ronda' || !motor.estado.pregunta) return;
    const texto = $('respuesta-manual').value.trim();
    if (!texto) {
      $('sugerencia-coincidencia').textContent = '';
      return;
    }
    const match = Motor.buscarCoincidencia(motor.estado.pregunta.respuestas, texto);
    $('sugerencia-coincidencia').textContent = match
      ? `✓ Coincide con: "${match.texto}" (${match.puntos * motor.estado.multiplicador} pts) — Presiona Enter`
      : '';
  }

  function registrarFinalDesdeCampo() {
    motor.registrarRespuestaFinal($('final-respuesta').value);
    $('final-respuesta').value = '';
    $('final-respuesta').focus();
  }

  /* ---------- Teclado ---------- */

  function alPresionarTecla(evento) {
    const escribiendo = ['INPUT', 'SELECT', 'TEXTAREA'].includes(evento.target.tagName);

    if (evento.key === 'Escape' && !$('modal-banco').hidden) {
      cerrarModalBanco();
      return;
    }

    if (evento.key === 'Enter') {
      if (evento.target.id === 'respuesta-manual') revelarDesdeCampo();
      if (evento.target.id === 'final-respuesta') registrarFinalDesdeCampo();
      return;
    }
    if (escribiendo || !$('modal-banco').hidden || motor.estado.fase !== 'ronda') return;

    const tecla = evento.key.toLowerCase();
    const equipo = TECLAS.buzzer.indexOf(tecla);

    if (equipo >= 0) motor.asignarTurno(equipo);
    if (tecla === TECLAS.error) motor.registrarError();
    if (evento.key === TECLAS.reiniciarBuzzer) {
      evento.preventDefault();
      motor.reiniciarBuzzer();
    }
    if (/^[1-8]$/.test(tecla)) {
      motor.revelarRespuesta(Number(tecla) - 1);
    }
  }

  /* ---------- Pantalla pública ---------- */

  function alRecibirComando(comando) {
    if (comando.tipo === 'latido' || comando.tipo === 'hola') ultimoLatido = Date.now();
    if (comando.tipo === 'hola') canal.publicarEstado(motor.estado);
    if (comando.tipo === 'buzzer') motor.asignarTurno(comando.equipo);
    dibujarConexion();
  }

  function dibujarConexion() {
    const conectada = Date.now() - ultimoLatido < LATIDO_VENCE_MS;
    $('conexion').classList.toggle('conectada', conectada);
    $('texto-conexion').textContent = conectada ? 'Pantalla pública conectada' : 'Pantalla pública desconectada';
  }

  /* ---------- Arranque ---------- */

  function iniciar() {
    actualizarSelectoresCategorias();
    $('bloque-continuar').hidden = !leerPartidaGuardada();

    document.addEventListener('click', alHacerClic);
    document.addEventListener('keydown', alPresionarTecla);
    $('volumen').addEventListener('input', (e) => motor.configurarAudio({ volumen: e.target.value / 100 }));
    $('categoria').addEventListener('change', actualizarResumenBanco);
    $('respuesta-manual').addEventListener('input', actualizarSugerenciaEnVivo);

    // Eventos del Gestor de Banco
    $('filtro-busqueda-banco').addEventListener('input', refrescarListaBanco);
    $('filtro-categoria-banco').addEventListener('change', refrescarListaBanco);
    $('form-pregunta').addEventListener('submit', guardarFormularioPregunta);
    $('contenedor-filas-respuestas').addEventListener('input', actualizarSumaFormulario);
    $('archivo-importar-json').addEventListener('change', importarDesdeArchivoJSON);

    canal.alRecibirComando(alRecibirComando);
    setInterval(dibujarConexion, 1000);

    canal.publicarEstado(motor.estado);
    VistasPresentador.render(motor.estado);

    if (window.location.hash === '#banco') {
      abrirModalBanco('lista');
    }
  }

  iniciar();
})();
