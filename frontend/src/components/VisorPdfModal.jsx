import { useEffect, useRef, useState } from 'react';
import { FaDownload, FaExternalLinkAlt, FaFilePdf, FaFileWord, FaPrint, FaTimes, FaTrashAlt } from 'react-icons/fa';
import { VISOR_PDF_EVENT } from '../utils/visorPdf';

/**
 * Visor global de Vista Previa de Documentos (PDF y Word .docx) dentro de SITRAC-H.
 * - Muestra PDFs embebidos y documentos Word (.docx) renderizados como hojas antes de descargar.
 * - Incluye botones para Descargar, Abrir en pestaña (PDF), Eliminar (cuando aplica) y Cerrar.
 * - Cierra con la tecla Esc (en fase capture para no cerrar modales padre).
 * - Libera automáticamente los Blob URLs al cerrar.
 */
export default function VisorPdfModal() {
  const [docActual, setDocActual] = useState(null);
  const [cargandoDocx, setCargandoDocx] = useState(false);
  const [errorDocx, setErrorDocx] = useState('');
  const urlActivaRef = useRef(null);
  const contenedorRef = useRef(null);
  const docxHostRef = useRef(null);
  const iframeRef = useRef(null);

  const cerrarVisor = () => {
    setDocActual((prev) => {
      if (prev?.url) {
        const urlABorrar = prev.url;
        setTimeout(() => {
          try {
            window.URL.revokeObjectURL(urlABorrar);
          } catch {
            // ignorar
          }
        }, 300);
      }
      urlActivaRef.current = null;
      return null;
    });
    setCargandoDocx(false);
    setErrorDocx('');
  };

  useEffect(() => {
    const handleAbrir = (event) => {
      const detail = event?.detail;
      if (!detail?.url) return;

      const anterior = urlActivaRef.current;
      urlActivaRef.current = detail.url;
      setErrorDocx('');
      setDocActual({
        tipo: detail.tipo || 'pdf',
        blob: detail.blob || null,
        url: detail.url,
        nombreArchivo: detail.nombreArchivo || 'Documento_SITRACH.pdf',
        titulo: detail.titulo || 'Vista previa del documento',
        onEliminar: typeof detail.onEliminar === 'function' ? detail.onEliminar : null
      });

      if (anterior && anterior !== detail.url) {
        setTimeout(() => {
          try {
            window.URL.revokeObjectURL(anterior);
          } catch {
            // ignorar
          }
        }, 300);
      }
    };

    window.addEventListener(VISOR_PDF_EVENT, handleAbrir);
    return () => {
      window.removeEventListener(VISOR_PDF_EVENT, handleAbrir);
      if (urlActivaRef.current) {
        try {
          window.URL.revokeObjectURL(urlActivaRef.current);
        } catch {
          // ignorar
        }
        urlActivaRef.current = null;
      }
    };
  }, []);

  // Renderizado de vista previa Word (.docx) mediante docx-preview
  useEffect(() => {
    if (!docActual || docActual.tipo !== 'docx' || !docActual.blob) return;

    let cancelado = false;
    setCargandoDocx(true);
    setErrorDocx('');

    (async () => {
      try {
        const { renderAsync } = await import('docx-preview');
        if (cancelado || !docxHostRef.current) return;
        docxHostRef.current.innerHTML = '';
        await renderAsync(docActual.blob, docxHostRef.current, null, {
          className: 'sitrach-docx-preview',
          inWrapper: true,
          ignoreWidth: false,
          ignoreHeight: false,
          ignoreFonts: false,
          breakPages: true,
          renderHeaders: true,
          renderFooters: true,
          useBase64URL: true
        });
      } catch (err) {
        console.error('Error al renderizar vista previa Word:', err);
        if (!cancelado) {
          setErrorDocx('No se pudo renderizar la vista previa del documento Word. Puedes descargarlo directamente con el botón superior.');
        }
      } finally {
        if (!cancelado) setCargandoDocx(false);
      }
    })();

    return () => {
      cancelado = true;
    };
  }, [docActual]);

  // Cierre exclusivo con tecla Esc en fase capture + foco inicial al abrir
  useEffect(() => {
    if (!docActual) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    requestAnimationFrame(() => {
      contenedorRef.current?.focus();
    });

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === 'function') {
          e.stopImmediatePropagation();
        }
        cerrarVisor();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      document.body.style.overflow = prevOverflow;
    };
  }, [docActual]);

  if (!docActual) return null;

  const esDocx = docActual.tipo === 'docx';

  const handleDescargar = () => {
    const a = document.createElement('a');
    a.href = docActual.url;
    a.download = docActual.nombreArchivo;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleAbrirPestana = () => {
    window.open(docActual.url, '_blank', 'noopener,noreferrer');
  };

  const handleImprimir = () => {
    try {
      iframeRef.current?.contentWindow?.focus();
      iframeRef.current?.contentWindow?.print();
    } catch {
      handleAbrirPestana();
    }
  };

  return (
    <div
      ref={contenedorRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={docActual.titulo}
      onClick={cerrarVisor}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        backgroundColor: 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'clamp(0.5rem, 2vw, 1.25rem)',
        outline: 'none'
      }}
    >
      <style>{`
        .sitrach-docx-host .sitrach-docx-preview-wrapper {
          background: #525659 !important;
          padding: 24px 16px !important;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 18px;
          min-height: 100%;
          box-sizing: border-box;
        }
        .sitrach-docx-host .sitrach-docx-preview-wrapper > section.sitrach-docx-preview {
          background: #ffffff !important;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35) !important;
          margin-bottom: 0 !important;
          max-width: 100% !important;
        }
      `}</style>

      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '1220px',
          height: '92vh',
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.45)',
          border: '1px solid rgba(255, 255, 255, 0.14)'
        }}
      >
        {/* Barra superior institucional */}
        <div
          style={{
            backgroundColor: '#691B31',
            color: '#ffffff',
            padding: '0.78rem 1.15rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.85rem',
            flexWrap: 'wrap',
            borderBottom: '2px solid #BC955B'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: '1 1 240px' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                backgroundColor: 'rgba(255, 255, 255, 0.14)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              {esDocx ? (
                <FaFileWord size={17} color="#BFDBFE" />
              ) : (
                <FaFilePdf size={17} color="#FDE68A" />
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '0.96rem',
                  fontWeight: 700,
                  lineHeight: 1.2,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
                title={docActual.titulo}
              >
                {docActual.titulo}
              </div>
              <div
                style={{
                  fontSize: '0.74rem',
                  color: 'rgba(255, 255, 255, 0.78)',
                  marginTop: '0.12rem',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {docActual.nombreArchivo} · Presiona Esc para cerrar
              </div>
            </div>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
            <button
              type="button"
              onClick={handleDescargar}
              title={esDocx ? 'Descargar archivo Word (.docx)' : 'Descargar archivo PDF'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.46rem 0.9rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#BC955B',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(0, 0, 0, 0.18)'
              }}
            >
              <FaDownload size={13} />
              {esDocx ? 'Descargar Word' : 'Descargar PDF'}
            </button>

            {!esDocx && (
              <>
                <button
                  type="button"
                  onClick={handleImprimir}
                  title="Imprimir PDF"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.46rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.35)',
                    backgroundColor: 'rgba(255, 255, 255, 0.12)',
                    color: '#ffffff',
                    fontWeight: 600,
                    fontSize: '0.82rem',
                    cursor: 'pointer'
                  }}
                >
                  <FaPrint size={12} />
                  Imprimir
                </button>
                <button
                  type="button"
                  onClick={handleAbrirPestana}
                  title="Abrir en una pestaña nueva"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.46rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.35)',
                    backgroundColor: 'rgba(255, 255, 255, 0.12)',
                    color: '#ffffff',
                    fontWeight: 600,
                    fontSize: '0.82rem',
                    cursor: 'pointer'
                  }}
                >
                  <FaExternalLinkAlt size={12} />
                  Abrir en pestaña
                </button>
              </>
            )}

            {docActual.onEliminar && (
              <button
                type="button"
                onClick={async () => {
                  const fn = docActual.onEliminar;
                  cerrarVisor();
                  await fn();
                }}
                title="Eliminar PDF firmado"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.38rem',
                  padding: '0.46rem 0.78rem',
                  borderRadius: '8px',
                  border: '1px solid rgba(254, 202, 202, 0.45)',
                  backgroundColor: 'rgba(220, 38, 38, 0.35)',
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: 'pointer'
                }}
              >
                <FaTrashAlt size={12} />
                Eliminar
              </button>
            )}

            <button
              type="button"
              onClick={cerrarVisor}
              title="Cerrar vista previa (Esc)"
              aria-label="Cerrar vista previa"
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                border: '1px solid rgba(255, 255, 255, 0.28)',
                backgroundColor: 'rgba(0, 0, 0, 0.18)',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <FaTimes size={15} />
            </button>
          </div>
        </div>

        {/* Contenido del visor: PDF embebido o Word renderizado */}
        {esDocx ? (
          <div
            style={{
              flex: 1,
              backgroundColor: '#525659',
              overflowY: 'auto',
              overflowX: 'auto',
              position: 'relative'
            }}
          >
            {cargandoDocx && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ffffff',
                  fontSize: '0.95rem',
                  fontWeight: 600,
                  backgroundColor: 'rgba(82, 86, 89, 0.85)',
                  zIndex: 2
                }}
              >
                Cargando vista previa del documento Word...
              </div>
            )}
            {errorDocx ? (
              <div
                style={{
                  padding: '3rem 1.5rem',
                  textAlign: 'center',
                  color: '#ffffff',
                  fontSize: '0.95rem'
                }}
              >
                {errorDocx}
              </div>
            ) : (
              <div ref={docxHostRef} className="sitrach-docx-host" style={{ minHeight: '100%' }} />
            )}
          </div>
        ) : (
          <div style={{ flex: 1, backgroundColor: '#525659', position: 'relative' }}>
            <iframe
              ref={iframeRef}
              src={`${docActual.url}#toolbar=0&navpanes=0`}
              title={docActual.titulo}
              style={{
                width: '100%',
                height: '100%',
                border: 'none',
                display: 'block'
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
