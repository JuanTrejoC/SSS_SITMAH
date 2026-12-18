import { useState, useEffect, useCallback } from 'react';
import { FaCloudUploadAlt, FaSyncAlt, FaWifi, FaChevronDown, FaChevronUp, FaTrashAlt } from 'react-icons/fa';
import Swal from 'sweetalert2';
import { API_BASE_URL } from '../config';
import { useAuth } from '../context/AuthContext';
import {
  EVENTO_COLA_OFFLINE,
  listarColaOffline,
  sincronizarColaOffline,
  eliminarDeColaOffline,
} from '../utils/offlineCierres';

export default function BarraSincronizacionOffline() {
  const { user } = useAuth();
  const [pendientes, setPendientes] = useState([]);
  const [enLinea, setEnLinea] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [sincronizando, setSincronizando] = useState(false);
  const [expandido, setExpandido] = useState(false);

  const recargarCola = useCallback(async () => {
    const lista = await listarColaOffline();
    setPendientes(lista);
    if (lista.length === 0) setExpandido(false);
  }, []);

  const ejecutarSincronizacion = useCallback(async (esManual = false) => {
    if (!user?.token) return;
    const listaActual = await listarColaOffline();
    if (listaActual.length === 0) {
      setPendientes([]);
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (esManual) {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'warning',
          title: 'Sin conexión aún. Se enviará automáticamente al volver la señal.',
          showConfirmButton: false,
          timer: 2600,
        });
      }
      return;
    }

    setSincronizando(true);
    try {
      const resultado = await sincronizarColaOffline({
        apiBaseUrl: API_BASE_URL,
        token: user.token,
      });
      await recargarCola();

      if (resultado.enviados > 0) {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title:
            resultado.enviados === 1
              ? '¡Reporte guardado sin conexión sincronizado!'
              : `¡${resultado.enviados} reportes sincronizados con éxito!`,
          showConfirmButton: false,
          timer: 3200,
          timerProgressBar: true,
        });
      } else if (resultado.sesionExpirada) {
        Swal.fire(
          'Inicia sesión para sincronizar',
          'Tu sesión expiró, pero tus reportes siguen guardados de forma segura en este dispositivo. Vuelve a iniciar sesión para enviarlos.',
          'info'
        );
      } else if (esManual && resultado.pendientes > 0) {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'warning',
          title: 'Aún no hay respuesta del servidor. Tus datos siguen resguardados.',
          showConfirmButton: false,
          timer: 3000,
        });
      }
    } finally {
      setSincronizando(false);
    }
  }, [user?.token, recargarCola]);

  useEffect(() => {
    recargarCola();

    const onCambioCola = () => recargarCola();
    const onOnline = () => {
      setEnLinea(true);
      ejecutarSincronizacion(false);
    };
    const onOffline = () => setEnLinea(false);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        recargarCola();
        if (navigator.onLine) {
          ejecutarSincronizacion(false);
        }
      }
    };

    window.addEventListener(EVENTO_COLA_OFFLINE, onCambioCola);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener(EVENTO_COLA_OFFLINE, onCambioCola);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [recargarCola, ejecutarSincronizacion]);

  // Intentar sincronizar al montar si hay pendientes y conexión, y reintentar cada 30s
  useEffect(() => {
    if (!user?.token || pendientes.length === 0 || !enLinea) return;
    const tInicial = setTimeout(() => ejecutarSincronizacion(false), 1200);
    const intervalo = setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        ejecutarSincronizacion(false);
      }
    }, 30000);
    return () => {
      clearTimeout(tInicial);
      clearInterval(intervalo);
    };
  }, [user?.token, pendientes.length, enLinea, ejecutarSincronizacion]);

  if (!user?.token || pendientes.length === 0) return null;

  const foliosResumen = pendientes
    .slice(0, 3)
    .map((p) => p.folio)
    .join(', ');
  const masCount = pendientes.length > 3 ? ` y ${pendientes.length - 3} más` : '';

  const descartarPendiente = async (item) => {
    const confirm = await Swal.fire({
      title: `¿Descartar cierre offline (${item.folio})?`,
      text: 'Se eliminará la foto y firma guardadas localmente para este reporte.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Sí, descartar',
      cancelButtonText: 'Cancelar',
    });
    if (confirm.isConfirmed) {
      await eliminarDeColaOffline(item.clave);
    }
  };

  return (
    <div style={{ padding: '0.65rem 1.25rem 0', maxWidth: '1280px', width: '100%', margin: '0 auto', boxSizing: 'border-box' }}>
      <div
        style={{
          backgroundColor: enLinea ? '#eff6ff' : '#fffbeb',
          border: `1px solid ${enLinea ? '#bfdbfe' : '#fde68a'}`,
          borderRadius: '10px',
          padding: '0.65rem 1rem',
          color: enLinea ? '#1e3a8a' : '#92400e',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.06)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.85rem', fontWeight: '600', minWidth: 0 }}>
            {enLinea ? (
              <FaCloudUploadAlt size={17} style={{ color: '#1d4ed8', flexShrink: 0 }} />
            ) : (
              <FaWifi size={15} style={{ color: '#d97706', flexShrink: 0 }} />
            )}
            <span>
              {enLinea
                ? `${pendientes.length} cierre${pendientes.length === 1 ? '' : 's'} pendiente${pendientes.length === 1 ? '' : 's'} de enviar (${foliosResumen}${masCount})`
                : `Sin señal · ${pendientes.length} cierre${pendientes.length === 1 ? '' : 's'} resguardado${pendientes.length === 1 ? '' : 's'} en tu dispositivo (${foliosResumen}${masCount}). Se enviará${pendientes.length === 1 ? '' : 'n'} al volver el internet.`}
            </span>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
            <button
              type="button"
              disabled={sincronizando || !enLinea}
              onClick={() => ejecutarSincronizacion(true)}
              style={{
                padding: '0.38rem 0.8rem',
                borderRadius: '7px',
                border: 'none',
                backgroundColor: enLinea ? '#1d4ed8' : '#d97706',
                color: '#ffffff',
                fontWeight: '700',
                fontSize: '0.78rem',
                cursor: sincronizando || !enLinea ? 'not-allowed' : 'pointer',
                opacity: !enLinea ? 0.65 : 1,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.38rem',
              }}
            >
              <FaSyncAlt size={11} className={sincronizando ? 'fa-spin' : ''} />
              {sincronizando ? 'Enviando...' : 'Sincronizar ahora'}
            </button>

            <button
              type="button"
              onClick={() => setExpandido((v) => !v)}
              title={expandido ? 'Ocultar lista' : 'Ver detalles guardados'}
              style={{
                padding: '0.38rem 0.55rem',
                borderRadius: '7px',
                border: `1px solid ${enLinea ? '#93c5fd' : '#fcd34d'}`,
                backgroundColor: 'white',
                color: enLinea ? '#1e40af' : '#92400e',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              {expandido ? <FaChevronUp size={11} /> : <FaChevronDown size={11} />}
            </button>
          </div>
        </div>

        {expandido && (
          <div style={{ marginTop: '0.65rem', paddingTop: '0.6rem', borderTop: `1px solid ${enLinea ? '#dbeafe' : '#fef3c7'}`, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {pendientes.map((item) => (
              <div
                key={item.clave}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  backgroundColor: 'white',
                  borderRadius: '8px',
                  padding: '0.5rem 0.75rem',
                  fontSize: '0.8rem',
                  color: '#334155',
                  border: '1px solid #e2e8f0',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <strong style={{ color: '#691B31' }}>{item.folio}</strong>{' '}
                  <span style={{ color: '#64748b' }}>
                    · {item.accion === 'firma_pendiente' ? 'Firma pendiente' : item.accion === 'en_proceso' ? 'Guardar en proceso' : 'Cierre resuelto'}
                    {item.evidencias?.length ? ` · ${item.evidencias.length} foto(s)` : ''}
                    {item.campos?.firma_satisfaccion ? ' · Con firma' : ''}
                  </span>
                  {item.ultimoError && (
                    <div style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '0.15rem' }}>
                      Último aviso: {item.ultimoError}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => descartarPendiente(item)}
                  title="Descartar de la cola local"
                  style={{
                    background: '#fee2e2',
                    border: 'none',
                    color: '#dc2626',
                    borderRadius: '6px',
                    padding: '0.32rem 0.5rem',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <FaTrashAlt size={11} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
