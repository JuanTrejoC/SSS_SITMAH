// src/utils/visorPdf.js
// Bus de eventos ligero para abrir la vista previa global de cualquier PDF dentro de SITRAC-H

const EVENT_NAME = 'sitrach:abrir-vista-previa-pdf';

/**
 * Abre la vista previa de un documento jsPDF en el modal global dentro del sistema.
 * @param {import('jspdf').jsPDF} doc Instancia de jsPDF ya construida
 * @param {string} nombreArchivo Nombre sugerido para descarga (ej. 'Reporte.pdf')
 * @param {string} [titulo] Título amigable en la barra del visor
 */
export function abrirVistaPreviaPdf(doc, nombreArchivo = 'Documento_SITRACH.pdf', titulo = '') {
  if (!doc || typeof doc.output !== 'function') return;
  const nombreFinal = String(nombreArchivo || 'Documento_SITRACH.pdf').endsWith('.pdf')
    ? String(nombreArchivo || 'Documento_SITRACH.pdf')
    : `${nombreArchivo}.pdf`;

  try {
    if (typeof doc.setProperties === 'function') {
      doc.setProperties({
        title: titulo || nombreFinal.replace(/\.pdf$/i, '').replace(/_/g, ' ')
      });
    }
    const blob = doc.output('blob');
    abrirVistaPreviaPdfBlob(blob, nombreFinal, titulo);
  } catch (err) {
    console.warn('No se pudo abrir vista previa del PDF, descargando directamente:', err);
    doc.save(nombreFinal);
  }
}

/**
 * Abre la vista previa de un Blob PDF (ej. resguardos firmados descargados desde el servidor)
 * dentro del modal global del sistema.
 * @param {Blob} blob Blob con el contenido PDF
 * @param {string} nombreArchivo Nombre sugerido para descarga
 * @param {string} [titulo] Título amigable en la barra del visor
 */
export function abrirVistaPreviaPdfBlob(blob, nombreArchivo = 'Documento_SITRACH.pdf', titulo = '', opciones = {}) {
  if (!blob || typeof window === 'undefined') return;
  const pdfBlob = blob.type === 'application/pdf'
    ? blob
    : new Blob([blob], { type: 'application/pdf' });

  const nombreFinal = String(nombreArchivo || 'Documento_SITRACH.pdf').endsWith('.pdf')
    ? String(nombreArchivo || 'Documento_SITRACH.pdf')
    : `${nombreArchivo}.pdf`;

  const blobUrl = window.URL.createObjectURL(pdfBlob);

  window.dispatchEvent(
    new CustomEvent(EVENT_NAME, {
      detail: {
        tipo: 'pdf',
        url: blobUrl,
        nombreArchivo: nombreFinal,
        titulo: titulo || nombreFinal.replace(/\.pdf$/i, '').replace(/_/g, ' '),
        onEliminar: typeof opciones?.onEliminar === 'function' ? opciones.onEliminar : null
      }
    })
  );
}

/**
 * Abre la vista previa de un documento Word (.docx) en el modal global del sistema.
 * @param {Blob} blob Blob con el contenido .docx
 * @param {string} nombreArchivo Nombre sugerido para descarga (ej. 'Resguardo.docx')
 * @param {string} [titulo] Título amigable en la barra del visor
 */
export function abrirVistaPreviaDocxBlob(blob, nombreArchivo = 'Resguardo_SITRACH.docx', titulo = '') {
  if (!blob || typeof window === 'undefined') return;

  const nombreFinal = String(nombreArchivo || 'Resguardo_SITRACH.docx').endsWith('.docx')
    ? String(nombreArchivo || 'Resguardo_SITRACH.docx')
    : `${nombreArchivo}.docx`;

  const blobUrl = window.URL.createObjectURL(blob);

  window.dispatchEvent(
    new CustomEvent(EVENT_NAME, {
      detail: {
        tipo: 'docx',
        blob,
        url: blobUrl,
        nombreArchivo: nombreFinal,
        titulo: titulo || nombreFinal.replace(/\.docx$/i, '').replace(/_/g, ' '),
        onEliminar: null
      }
    })
  );
}

export { EVENT_NAME as VISOR_PDF_EVENT };
