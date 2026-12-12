/**
 * Motor del juego y Gestor del Banco de Preguntas.
 *
 * El presentador es la única "fuente de verdad": cada acción cambia el estado
 * y avisa con `alCambiar(estado)`. La pantalla pública solo dibuja ese estado.
 *
 * Además gestiona el banco dinámico de preguntas (las base de `PREGUNTAS_CRUDAS`
 * más las creadas/editadas/importadas por el usuario en `localStorage`).
 */
window.Motor = (function () {
  'use strict';

  const { MAX_ERRORES, MULTIPLICADORES, PREGUNTAS_FINAL, SEGUNDOS_FINAL, EQUIPOS, CLAVE_BANCO } = CONFIG;
  const { limitar, elegirAleatorio, normalizar } = Utilidades;

  const copiar = (objeto) => JSON.parse(JSON.stringify(objeto));

  /* ---------- Gestión del Banco de Preguntas ---------- */

  function normalizarPreguntaCruda(cruda, indice, personalizada = false) {
    return {
      id: cruda.id || `base-${indice + 1}`,
      categoria: String(cruda.categoria || 'General').trim(),
      texto: String(cruda.texto || '').trim(),
      activa: cruda.activa !== false,
      personalizada: Boolean(cruda.personalizada || personalizada),
      respuestas: (cruda.respuestas || []).map((item) => {
        if (Array.isArray(item)) {
          return {
            texto: String(item[0] || '').trim(),
            puntos: Number(item[1]) || 0,
            sinonimos: Array.isArray(item[2]) ? item[2].map((s) => String(s).trim()).filter(Boolean) : [],
            revelada: false,
          };
        }
        return {
          texto: String(item.texto || '').trim(),
          puntos: Number(item.puntos) || 0,
          sinonimos: Array.isArray(item.sinonimos) ? item.sinonimos.map((s) => String(s).trim()).filter(Boolean) : [],
          revelada: false,
        };
      }).filter((r) => r.texto),
    };
  }

  function cargarBancoInicial() {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE_BANCO));
      if (Array.isArray(guardado) && guardado.length > 0) {
        return guardado.map((p, i) => normalizarPreguntaCruda(p, i, p.personalizada));
      }
    } catch (error) {
      /* fallback al banco base */
    }
    return PREGUNTAS_CRUDAS.map((p, i) => normalizarPreguntaCruda(p, i, false));
  }

  let BANCO = cargarBancoInicial();

  function persistirBanco() {
    try {
      const serializable = BANCO.map((p) => ({
        id: p.id,
        categoria: p.categoria,
        texto: p.texto,
        activa: p.activa,
        personalizada: p.personalizada,
        respuestas: p.respuestas.map((r) => [r.texto, r.puntos, r.sinonimos]),
      }));
      localStorage.setItem(CLAVE_BANCO, JSON.stringify(serializable));
    } catch (error) {
      /* sin almacenamiento */
    }
  }

  function obtenerBanco() {
    return copiar(BANCO);
  }

  function obtenerActivas(categoria = 'Todas') {
    const activas = BANCO.filter((p) => p.activa && p.respuestas.length > 0);
    const fuente = activas.length > 0 ? activas : BANCO;
    if (categoria === 'Todas') return fuente;
    const porCat = fuente.filter((p) => p.categoria === categoria);
    return porCat.length > 0 ? porCat : fuente;
  }

  function categorias() {
    return [...new Set(BANCO.map((p) => p.categoria))].sort((a, b) => a.localeCompare(b, 'es'));
  }

  function guardarPreguntaEnBanco(datos) {
    const limpia = normalizarPreguntaCruda({
      id: datos.id || `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      categoria: datos.categoria,
      texto: datos.texto,
      activa: true,
      personalizada: true,
      respuestas: datos.respuestas,
    }, BANCO.length, true);

    const idx = BANCO.findIndex((p) => p.id === limpia.id);
    if (idx >= 0) {
      BANCO[idx] = limpia;
    } else {
      BANCO.unshift(limpia);
    }
    persistirBanco();
    return limpia;
  }

  function eliminarPreguntaDeBanco(id) {
    if (BANCO.length <= 1) return false;
    BANCO = BANCO.filter((p) => p.id !== id);
    persistirBanco();
    return true;
  }

  function alternarPreguntaActiva(id, activa) {
    const p = BANCO.find((item) => item.id === id);
    if (!p) return;
    p.activa = typeof activa === 'boolean' ? activa : !p.activa;
    persistirBanco();
  }

  function activarTodasPreguntas(activa) {
    BANCO.forEach((p) => { p.activa = Boolean(activa); });
    persistirBanco();
  }

  function restaurarBancoOriginal() {
    BANCO = PREGUNTAS_CRUDAS.map((p, i) => normalizarPreguntaCruda(p, i, false));
    persistirBanco();
  }

  function importarPreguntas(listaCruda) {
    let agregadas = 0;
    listaCruda.forEach((item, i) => {
      if (!item || !item.texto || !Array.isArray(item.respuestas) || item.respuestas.length === 0) return;
      const nueva = normalizarPreguntaCruda({
        ...item,
        id: `imp-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
        activa: true,
        personalizada: true,
      }, BANCO.length + i, true);
      if (nueva.respuestas.length > 0) {
        BANCO.unshift(nueva);
        agregadas += 1;
      }
    });
    if (agregadas > 0) persistirBanco();
    return agregadas;
  }

  /**
   * Devuelve el índice de la respuesta que coincide con lo escrito, o -1.
   * Acepta el texto exacto, un sinónimo o una coincidencia parcial (3+ letras).
   */
  function buscarRespuesta(respuestas, textoEscrito) {
    const escrito = normalizar(textoEscrito);
    if (!escrito) return -1;

    return respuestas.findIndex((r) => {
      if (r.revelada) return false;
      const oficial = normalizar(r.texto);
      const exacta = oficial === escrito || r.sinonimos.some((s) => normalizar(s) === escrito);
      const parcial = escrito.length > 3 && (oficial.includes(escrito) || r.sinonimos.some((s) => normalizar(s).includes(escrito)));
      return exacta || parcial;
    });
  }

  /* ---------- Estado ---------- */

  function estadoInicial() {
    return {
      fase: 'configuracion',
      equipos: EQUIPOS.map((e) => ({ nombre: e.nombre, puntos: 0 })),
      categoria: 'Todas',
      segundosFinal: SEGUNDOS_FINAL.defecto,

      ronda: 1,
      multiplicador: MULTIPLICADORES[0],
      pregunta: null,
      numeroPregunta: 0,
      usadas: [],

      banco: 0,
      errores: 0,
      turno: null,
      equipoRobo: null,
      rondaTerminada: false,

      mensaje: '',
      final: null,
      audio: { musica: true, efectos: true, volumen: 0.35 },
      evento: { id: 0, tipo: null },
    };
  }

  /* ---------- Motor ---------- */

  class Motor {
    constructor(alCambiar) {
      this.estado = estadoInicial();
      this.alCambiar = alCambiar;
      this.cronometro = null;
    }

    static categorias() { return categorias(); }
    static obtenerBanco() { return obtenerBanco(); }
    static obtenerActivas(cat) { return obtenerActivas(cat); }
    static guardarPregunta(datos) { return guardarPreguntaEnBanco(datos); }
    static eliminarPregunta(id) { return eliminarPreguntaDeBanco(id); }
    static alternarActiva(id, activa) { return alternarPreguntaActiva(id, activa); }
    static activarTodas(activa) { return activarTodasPreguntas(activa); }
    static restaurarBanco() { return restaurarBancoOriginal(); }
    static importarPreguntas(lista) { return importarPreguntas(lista); }
    static buscarCoincidencia(respuestas, texto) {
      const idx = buscarRespuesta(respuestas, texto);
      return idx >= 0 ? respuestas[idx] : null;
    }

    /** Continúa una partida guardada. */
    restaurar(estadoGuardado) {
      this.estado = estadoGuardado;
      if (this.estado.final) this.estado.final.corriendo = false;
      this._notificar();
    }

    /* ----- Configuración de partida ----- */

    iniciarPartida({ nombres, categoria, segundosFinal }) {
      const audio = this.estado.audio;
      this.estado = { ...estadoInicial(), audio };

      const e = this.estado;
      e.equipos.forEach((equipo, i) => {
        equipo.nombre = (nombres[i] || '').trim() || EQUIPOS[i].nombre;
      });
      e.categoria = categoria;
      e.segundosFinal = limitar(
        Number(segundosFinal) || SEGUNDOS_FINAL.defecto,
        SEGUNDOS_FINAL.min,
        SEGUNDOS_FINAL.max
      );
      e.fase = 'ronda';

      this._cargarPregunta();
      this._evento('inicio');
      this._notificar();
    }

    nuevaPartida() {
      this._detenerCronometro();
      this.estado = { ...estadoInicial(), audio: this.estado.audio };
      this._notificar();
    }

    configurarAudio(cambios) {
      Object.assign(this.estado.audio, cambios);
      this._notificar();
    }

    emitirEfectoManual(tipo) {
      this._evento(tipo);
      this._notificar();
    }

    /* ----- Flujo de preguntas y rondas ----- */

    siguientePregunta() {
      if (this.estado.fase !== 'ronda') return;
      this._cargarPregunta();
      this._evento('pregunta');
      this._notificar();
    }

    siguienteRonda() {
      const e = this.estado;
      if (e.fase !== 'ronda') return;

      if (e.ronda >= MULTIPLICADORES.length) {
        this.iniciarRondaFinal();
        return;
      }
      e.ronda += 1;
      e.multiplicador = MULTIPLICADORES[e.ronda - 1];
      this._cargarPregunta();
      this._evento('ronda');
      this._notificar();
    }

    /* ----- Turno y buzzer ----- */

    asignarTurno(equipo) {
      const e = this.estado;
      if (e.fase !== 'ronda' || e.rondaTerminada || e.turno !== null) return;

      e.turno = equipo;
      e.mensaje = `¡${e.equipos[equipo].nombre} tiene el control del tablero!`;
      this._evento('buzzer', { equipo });
      this._notificar();
    }

    reiniciarBuzzer() {
      const e = this.estado;
      if (e.fase !== 'ronda') return;

      e.turno = null;
      e.equipoRobo = null;
      e.errores = 0;
      e.mensaje = 'Buzzer listo. ¡A competir por el turno!';
      this._notificar();
    }

    /* ----- Respuestas ----- */

    revelarRespuesta(indice) {
      const e = this.estado;
      const respuesta = e.pregunta && e.pregunta.respuestas[indice];
      if (e.fase !== 'ronda' || !respuesta || respuesta.revelada) return;

      respuesta.revelada = true;
      this._evento('acierto', { indice });

      if (e.rondaTerminada) {
        this._notificar();
        return;
      }

      e.banco += respuesta.puntos * e.multiplicador;
      e.mensaje = `¡${respuesta.texto}! (+${respuesta.puntos * e.multiplicador} pts)`;

      if (e.equipoRobo !== null) {
        this._entregarBanco(e.equipoRobo, 'roba el banco');
      } else if (e.pregunta.respuestas.every((r) => r.revelada)) {
        this._cerrarTablero();
      }
      this._notificar();
    }

    revelarTodas() {
      const e = this.estado;
      if (e.fase !== 'ronda' || !e.pregunta) return;
      e.pregunta.respuestas.forEach((r) => { r.revelada = true; });
      e.rondaTerminada = true;
      this._evento('acierto');
      this._notificar();
    }

    /** Respuesta escrita por el presentador. Devuelve true si la encontró. */
    revelarPorTexto(texto) {
      const indice = buscarRespuesta(this.estado.pregunta.respuestas, texto);
      if (indice < 0) {
        this.estado.mensaje = `No está en el tablero: "${texto}". Registra un Strike (X) si corresponde.`;
        this._notificar();
        return false;
      }
      this.revelarRespuesta(indice);
      return true;
    }

    registrarError() {
      const e = this.estado;
      if (e.fase !== 'ronda' || e.rondaTerminada) return;

      if (e.equipoRobo !== null) {
        this._entregarBanco(e.turno, 'conserva el banco (robo fallido)');
        this._evento('error', { errores: MAX_ERRORES });
        this._notificar();
        return;
      }
      if (e.turno === null) {
        e.mensaje = 'Asigna primero el turno antes de marcar un Strike.';
        this._notificar();
        return;
      }

      e.errores += 1;
      if (e.errores >= MAX_ERRORES) {
        e.equipoRobo = 1 - e.turno;
        e.mensaje = `¡Tres Strikes! Oportunidad de ROBO para ${e.equipos[e.equipoRobo].nombre}`;
        this._evento('robo', { errores: e.errores });
      } else {
        e.mensaje = `¡Strike ${e.errores} de ${MAX_ERRORES}!`;
        this._evento('error', { errores: e.errores });
      }
      this._notificar();
    }

    entregarBanco(equipo) {
      const e = this.estado;
      if (e.fase !== 'ronda' || e.banco <= 0) return;
      this._entregarBanco(equipo, 'se lleva el banco');
      this._notificar();
    }

    ajustarPuntos(equipo, delta) {
      const objetivo = this.estado.equipos[equipo];
      objetivo.puntos = Math.max(0, objetivo.puntos + delta);
      this._notificar();
    }

    /* ----- Ronda final ----- */

    iniciarRondaFinal() {
      const e = this.estado;
      const poolBase = obtenerActivas('Todas');
      const candidatas = poolBase.filter((p) => !e.usadas.includes(p.id));
      const preguntas = [];

      while (preguntas.length < PREGUNTAS_FINAL) {
        const origen = candidatas.length ? candidatas : poolBase;
        const elegida = elegirAleatorio(origen);
        if (preguntas.some((p) => p.id === elegida.id) && origen.length >= PREGUNTAS_FINAL) continue;
        preguntas.push(copiar(elegida));
      }

      e.fase = 'final';
      e.final = {
        segundos: e.segundosFinal,
        restante: e.segundosFinal,
        corriendo: false,
        indice: 0,
        preguntas,
        resultados: Array(PREGUNTAS_FINAL).fill(null),
        total: 0,
      };
      e.mensaje = '';
      this._evento('final');
      this._notificar();
    }

    iniciarCronometro() {
      const f = this.estado.final;
      if (this.estado.fase !== 'final' || f.corriendo || f.indice >= PREGUNTAS_FINAL) return;

      if (f.restante <= 0) f.restante = f.segundos;
      f.corriendo = true;
      this.cronometro = setInterval(() => this._tick(), 1000);
      this._notificar();
    }

    pausarCronometro() {
      this._detenerCronometro();
      this._notificar();
    }

    registrarRespuestaFinal(texto) {
      const f = this.estado.final;
      if (this.estado.fase !== 'final' || f.indice >= PREGUNTAS_FINAL) return;

      const pregunta = f.preguntas[f.indice];
      const encontrada = buscarRespuesta(pregunta.respuestas, texto);
      this._guardarResultadoFinal(texto.trim() || '—', pregunta.respuestas[encontrada]);
    }

    asignarRespuestaFinal(indiceRespuesta) {
      const f = this.estado.final;
      if (this.estado.fase !== 'final' || f.indice >= PREGUNTAS_FINAL) return;

      const respuesta = f.preguntas[f.indice].respuestas[indiceRespuesta];
      this._guardarResultadoFinal(respuesta.texto, respuesta);
    }

    /* ----- Fin ----- */

    terminarJuego() {
      this._detenerCronometro();
      this.estado.fase = 'fin';
      this.estado.mensaje = '';
      this._evento('ganador');
      this._notificar();
    }

    /* ----- Internos ----- */

    _cargarPregunta() {
      const e = this.estado;
      const candidatas = obtenerActivas(e.categoria);

      let pool = candidatas.filter((p) => !e.usadas.includes(p.id));
      if (!pool.length) {
        e.usadas = [];
        pool = candidatas;
      }

      const elegida = elegirAleatorio(pool);
      e.usadas.push(elegida.id);
      e.pregunta = copiar(elegida);
      e.numeroPregunta += 1;

      e.banco = 0;
      e.errores = 0;
      e.turno = null;
      e.equipoRobo = null;
      e.rondaTerminada = false;
      e.mensaje = 'Presiona un buzzer (A o L) para competir por el turno.';
    }

    _cerrarTablero() {
      const e = this.estado;
      if (e.turno === null) {
        e.mensaje = '¡Tablero completo! Entrega el banco a un equipo.';
        return;
      }
      this._entregarBanco(e.turno, 'completa el tablero');
    }

    _entregarBanco(equipo, motivo) {
      const e = this.estado;
      const premio = e.banco;

      e.equipos[equipo].puntos += premio;
      e.mensaje = `¡${e.equipos[equipo].nombre} ${motivo}: +${premio} pts!`;
      e.banco = 0;
      e.equipoRobo = null;
      e.rondaTerminada = true;
      this._evento('puntos', { equipo, premio });
    }

    _guardarResultadoFinal(textoMostrado, respuestaOficial) {
      const f = this.estado.final;
      const puntos = respuestaOficial ? respuestaOficial.puntos : 0;

      f.resultados[f.indice] = {
        texto: textoMostrado,
        puntos,
        acierto: Boolean(respuestaOficial),
      };
      f.total += puntos;
      f.indice += 1;

      this._evento(respuestaOficial ? 'acierto' : 'error', { errores: 1 });
      if (f.indice >= PREGUNTAS_FINAL) {
        this._detenerCronometro();
        this.estado.mensaje = f.total >= CONFIG.META_FINAL
          ? `¡META SUPERADA! ${f.total} PUNTOS`
          : `Ronda final terminada: ${f.total} puntos`;
      }
      this._notificar();
    }

    _tick() {
      const f = this.estado.final;
      f.restante -= 1;
      if (f.restante <= 0) {
        f.restante = 0;
        this._detenerCronometro();
        this._evento('tiempo');
      }
      this._notificar();
    }

    _detenerCronometro() {
      clearInterval(this.cronometro);
      this.cronometro = null;
      if (this.estado.final) this.estado.final.corriendo = false;
    }

    _evento(tipo, datos = {}) {
      this.estado.evento = { id: this.estado.evento.id + 1, tipo, ...datos };
    }

    _notificar() {
      if (this.alCambiar) this.alCambiar(this.estado);
    }
  }

  return Motor;
})();
