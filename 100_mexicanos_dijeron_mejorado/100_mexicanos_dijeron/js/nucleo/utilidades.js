/**
 * Funciones pequeñas y reutilizables, sin relación con el juego.
 */
window.Utilidades = (function () {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const limitar = (valor, minimo, maximo) => Math.max(minimo, Math.min(maximo, valor));

  const elegirAleatorio = (lista) => lista[Math.floor(Math.random() * lista.length)];

  /** Minúsculas, sin acentos ni signos, para comparar respuestas escritas. */
  function normalizar(texto) {
    return String(texto)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[¿?¡!.,;:()\[\]"']/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** 75 -> "01:15" */
  function formatearTiempo(segundos) {
    const minutos = Math.floor(segundos / 60);
    const resto = segundos % 60;
    return `${String(minutos).padStart(2, '0')}:${String(resto).padStart(2, '0')}`;
  }

  /** Escapa texto antes de insertarlo como HTML. */
  function escapar(texto) {
    const nodo = document.createElement('span');
    nodo.textContent = String(texto ?? '');
    return nodo.innerHTML;
  }

  return { $, limitar, elegirAleatorio, normalizar, formatearTiempo, escapar };
})();
