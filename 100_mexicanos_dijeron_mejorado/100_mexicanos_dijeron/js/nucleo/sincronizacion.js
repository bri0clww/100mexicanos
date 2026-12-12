/**
 * Comunicación entre ventanas (presentador ⇄ pantalla pública).
 *
 * Usa BroadcastChannel y, como respaldo, localStorage + evento "storage".
 * Cada mensaje lleva un id para ignorar duplicados.
 */
window.Canal = (function () {
  'use strict';

  const { CANAL, CLAVE_ESTADO, CLAVE_COMANDO } = CONFIG;

  class Canal {
    constructor() {
      this.broadcast = 'BroadcastChannel' in window ? new BroadcastChannel(CANAL) : null;
      this.escuchasEstado = [];
      this.escuchasComando = [];
      this.vistos = new Set();

      if (this.broadcast) {
        this.broadcast.onmessage = (e) => this._recibir(e.data);
      }
      window.addEventListener('storage', (e) => this._alCambiarAlmacenamiento(e));
    }

    /* ----- Envío ----- */

    publicarEstado(estado) {
      this._guardar(CLAVE_ESTADO, estado);
      this._enviar({ tipo: 'estado', estado });
    }

    enviarComando(comando) {
      const mensaje = { tipo: 'comando', comando, id: this._nuevoId() };
      if (this.broadcast) this.broadcast.postMessage(mensaje);
      this._guardar(CLAVE_COMANDO, mensaje);
    }

    /* ----- Recepción ----- */

    alRecibirEstado(funcion) {
      this.escuchasEstado.push(funcion);
    }

    alRecibirComando(funcion) {
      this.escuchasComando.push(funcion);
    }

    leerEstadoGuardado() {
      try {
        return JSON.parse(localStorage.getItem(CLAVE_ESTADO));
      } catch (error) {
        return null;
      }
    }

    /* ----- Internos ----- */

    _enviar(mensaje) {
      if (this.broadcast) this.broadcast.postMessage({ ...mensaje, id: this._nuevoId() });
    }

    _guardar(clave, valor) {
      try {
        localStorage.setItem(clave, JSON.stringify(valor));
      } catch (error) {
        /* almacenamiento lleno o bloqueado: el canal directo sigue funcionando */
      }
    }

    _alCambiarAlmacenamiento(evento) {
      if (!evento.newValue) return;
      if (evento.key === CLAVE_ESTADO) {
        this._recibir({ tipo: 'estado', estado: JSON.parse(evento.newValue) });
      } else if (evento.key === CLAVE_COMANDO) {
        this._recibir(JSON.parse(evento.newValue));
      }
    }

    _recibir(mensaje) {
      if (mensaje.tipo === 'estado') {
        this.escuchasEstado.forEach((f) => f(mensaje.estado));
        return;
      }
      if (mensaje.tipo === 'comando' && !this._yaVisto(mensaje.id)) {
        this.escuchasComando.forEach((f) => f(mensaje.comando));
      }
    }

    _yaVisto(id) {
      if (this.vistos.has(id)) return true;
      this.vistos.add(id);
      if (this.vistos.size > 200) this.vistos.clear();
      return false;
    }

    _nuevoId() {
      return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }
  }

  return Canal;
})();
