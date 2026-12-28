import { notificarCambioReporte } from './notificacionesLeidas';

const DB_NAME = 'sitmah_offline_db';
const DB_VERSION = 1;
const STORE_BORRADORES = 'borradores';
const STORE_COLA = 'cola_envios';

export const EVENTO_COLA_OFFLINE = 'sitmah:cola-offline-cambio';
export const EVENTO_REPORTE_SINCRONIZADO = 'sitmah:reporte-sincronizado';

let dbPromise = null;
let syncEnCurso = null;

function abrirDB() {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB no disponible en este navegador'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_BORRADORES)) {
        db.createObjectStore(STORE_BORRADORES, { keyPath: 'clave' });
      }
      if (!db.objectStoreNames.contains(STORE_COLA)) {
        db.createObjectStore(STORE_COLA, { keyPath: 'clave' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });

  return dbPromise;
}

function emitirCambioCola() {
  try {
    window.dispatchEvent(new CustomEvent(EVENTO_COLA_OFFLINE));
  } catch {
    // noop
  }
}

export function claveReporteOffline(tipo, reporteId) {
  return `${tipo || 'oficina'}-${reporteId}`;
}

export function esErrorDeConexion(err, response = null) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  if (response && (response.status === 502 || response.status === 503 || response.status === 504)) {
    return true;
  }
  if (!err) return false;
  if (err.name === 'AbortError' || err.name === 'TypeError') return true;
  const msg = String(err.message || '').toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('load failed') ||
    msg.includes('timeout')
  );
}

// Convierte Files a objetos serializables en IndexedDB (Blob nativo)
function empaquetarEvidencias(archivos = []) {
  return (archivos || [])
    .filter((f) => f && (f instanceof Blob || f.blob instanceof Blob))
    .map((f) => ({
      name: f.name || `evidencia_${Date.now()}.jpg`,
      type: f.type || f.blob?.type || 'image/jpeg',
      blob: f instanceof Blob ? f : f.blob,
    }));
}

export function desempaquetarEvidencias(evidencias = []) {
  return (evidencias || [])
    .filter((ev) => ev && ev.blob instanceof Blob)
    .map((ev) => {
      try {
        return new File([ev.blob], ev.name || 'evidencia.jpg', {
          type: ev.type || ev.blob.type || 'image/jpeg',
        });
      } catch {
        const b = ev.blob;
        b.name = ev.name || 'evidencia.jpg';
        return b;
      }
    });
}

// ==================== BORRADORES AUTOMÁTICOS ====================

export async function guardarBorradorOffline(clave, datos) {
  try {
    const db = await abrirDB();
    const registro = {
      clave,
      tecnicoAtendio: datos.tecnicoAtendio || '',
      fechaAtencion: datos.fechaAtencion || '',
      horaAtencion: datos.horaAtencion || '',
      diagnostico: datos.diagnostico || '',
      firmaBase64: datos.firmaBase64 || null,
      evidencias: empaquetarEvidencias(datos.evidenciasSolucion),
      actualizadoEn: new Date().toISOString(),
    };
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_BORRADORES, 'readwrite');
      tx.objectStore(STORE_BORRADORES).put(registro);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('No se pudo guardar borrador local:', err);
  }
}

export async function obtenerBorradorOffline(clave) {
  try {
    const db = await abrirDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_BORRADORES, 'readonly');
      const req = tx.objectStore(STORE_BORRADORES).get(clave);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function eliminarBorradorOffline(clave) {
  try {
    const db = await abrirDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_BORRADORES, 'readwrite');
      tx.objectStore(STORE_BORRADORES).delete(clave);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // noop
  }
}

// ==================== COLA DE ENVÍOS PENDIENTES ====================

export async function encolarCierreOffline({
  clave,
  reporteId,
  tipo,
  folio,
  accion, // 'resolver' | 'en_proceso' | 'firma_pendiente'
  rutaEndpoint,
  campos = {},
  evidencias = [],
}) {
  const db = await abrirDB();
  const registro = {
    clave,
    reporteId,
    tipo,
    folio: folio || `#${reporteId}`,
    accion,
    rutaEndpoint,
    campos,
    evidencias: empaquetarEvidencias(evidencias),
    guardadoEn: new Date().toISOString(),
    ultimoError: null,
  };

  await new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_COLA, STORE_BORRADORES], 'readwrite');
    tx.objectStore(STORE_COLA).put(registro);
    tx.objectStore(STORE_BORRADORES).delete(clave);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  emitirCambioCola();
  return registro;
}

export async function obtenerPendienteOffline(clave) {
  try {
    const db = await abrirDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_COLA, 'readonly');
      const req = tx.objectStore(STORE_COLA).get(clave);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function listarColaOffline() {
  try {
    const db = await abrirDB();
    const lista = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_COLA, 'readonly');
      const req = tx.objectStore(STORE_COLA).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    return lista.sort((a, b) => new Date(a.guardadoEn) - new Date(b.guardadoEn));
  } catch {
    return [];
  }
}

export async function eliminarDeColaOffline(clave) {
  try {
    const db = await abrirDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_COLA, 'readwrite');
      tx.objectStore(STORE_COLA).delete(clave);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    emitirCambioCola();
  } catch {
    // noop
  }
}

async function actualizarErrorEnCola(clave, mensaje) {
  try {
    const db = await abrirDB();
    const actual = await obtenerPendienteOffline(clave);
    if (!actual) return;
    actual.ultimoError = mensaje || null;
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_COLA, 'readwrite');
      tx.objectStore(STORE_COLA).put(actual);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    emitirCambioCola();
  } catch {
    // noop
  }
}

// Fetch con timeout de seguridad para evitar esperas infinitas con mala señal móvil
export async function fetchConTimeout(url, options = {}, timeoutMs = 25000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function sincronizarColaOffline({ apiBaseUrl, token }) {
  if (!token) return { enviados: 0, fallidos: 0, pendientes: 0, sesionExpirada: false };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const actuales = await listarColaOffline();
    return { enviados: 0, fallidos: 0, pendientes: actuales.length, sesionExpirada: false };
  }
  if (syncEnCurso) return syncEnCurso;

  syncEnCurso = (async () => {
    const lista = await listarColaOffline();
    if (lista.length === 0) {
      return { enviados: 0, fallidos: 0, pendientes: 0, sesionExpirada: false };
    }

    let enviados = 0;
    let fallidos = 0;
    let sesionExpirada = false;
    const sincronizados = [];

    for (const item of lista) {
      try {
        const url = `${apiBaseUrl}${item.rutaEndpoint}`;
        let res;

        if (item.accion === 'firma_pendiente') {
          res = await fetchConTimeout(
            url,
            {
              method: 'PATCH',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                firma_satisfaccion: item.campos?.firma_satisfaccion || '',
              }),
            },
            25000
          );
        } else {
          const formData = new FormData();
          Object.entries(item.campos || {}).forEach(([k, v]) => {
            if (v !== undefined && v !== null) {
              formData.append(k, String(v));
            }
          });
          const files = desempaquetarEvidencias(item.evidencias);
          files.forEach((f) => formData.append('evidencia', f));

          res = await fetchConTimeout(
            url,
            {
              method: 'PATCH',
              headers: {
                Authorization: `Bearer ${token}`,
              },
              body: formData,
            },
            35000
          );
        }

        if (res.status === 401) {
          sesionExpirada = true;
          break;
        }

        if (esErrorDeConexion(null, res)) {
          fallidos++;
          continue;
        }

        const json = await res.json().catch(() => ({}));
        if (res.ok && json.ok) {
          await eliminarDeColaOffline(item.clave);
          await eliminarBorradorOffline(item.clave);
          enviados++;
          sincronizados.push({
            clave: item.clave,
            reporteId: item.reporteId,
            tipo: item.tipo,
            folio: item.folio,
            data: json.data || null,
          });
        } else {
          const msgError = json.error || `Error del servidor (${res.status})`;
          // Si el reporte ya había sido firmado o ya no existe, limpiar la cola para no atascarla
          const yaRegistrado =
            res.status === 404 ||
            msgError.toLowerCase().includes('ya cuenta con firma');
          if (yaRegistrado) {
            await eliminarDeColaOffline(item.clave);
            enviados++;
          } else {
            await actualizarErrorEnCola(item.clave, msgError);
            fallidos++;
          }
        }
      } catch (err) {
        if (!esErrorDeConexion(err)) {
          await actualizarErrorEnCola(item.clave, err.message || 'Error al sincronizar');
        }
        fallidos++;
      }
    }

    if (enviados > 0) {
      notificarCambioReporte();
      try {
        window.dispatchEvent(
          new CustomEvent(EVENTO_REPORTE_SINCRONIZADO, { detail: { sincronizados } })
        );
      } catch {
        // noop
      }
    }

    const restantes = await listarColaOffline();
    return {
      enviados,
      fallidos,
      pendientes: restantes.length,
      sesionExpirada,
      sincronizados,
    };
  })().finally(() => {
    syncEnCurso = null;
  });

  return syncEnCurso;
}
