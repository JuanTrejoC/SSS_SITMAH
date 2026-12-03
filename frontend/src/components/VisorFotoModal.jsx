import { useEffect } from 'react';
import { FaTimes, FaExternalLinkAlt } from 'react-icons/fa';

export default function VisorFotoModal({ src, alt = 'Evidencia fotográfica', onClose }) {
  useEffect(() => {
    if (!src) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' || e.keyCode === 27) {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.86)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 99999,
        padding: '1.5rem',
        boxSizing: 'border-box'
      }}
    >
      <div
        style={{
          position: 'fixed',
          top: '1rem',
          right: '1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          zIndex: 100000
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          title="Abrir en nueva pestaña"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.5rem 0.85rem',
            borderRadius: '8px',
            backgroundColor: 'rgba(255, 255, 255, 0.14)',
            color: '#ffffff',
            textDecoration: 'none',
            fontSize: '0.82rem',
            fontWeight: '600',
            border: '1px solid rgba(255, 255, 255, 0.22)'
          }}
        >
          <FaExternalLinkAlt size={12} /> Abrir aparte
        </a>
        <button
          type="button"
          onClick={onClose}
          title="Cerrar (Esc)"
          style={{
            width: '38px',
            height: '38px',
            borderRadius: '8px',
            border: '1px solid rgba(255, 255, 255, 0.22)',
            backgroundColor: 'rgba(255, 255, 255, 0.14)',
            color: '#ffffff',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <FaTimes size={16} />
        </button>
      </div>

      <img
        src={src}
        alt={alt}
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '92vw',
          maxHeight: '84vh',
          objectFit: 'contain',
          borderRadius: '10px',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)',
          backgroundColor: '#0f172a'
        }}
      />

      <div style={{ marginTop: '0.75rem', color: 'rgba(255, 255, 255, 0.72)', fontSize: '0.8rem' }}>
        Presiona <kbd style={{ padding: '0.1rem 0.4rem', borderRadius: '4px', backgroundColor: 'rgba(255,255,255,0.16)', color: '#fff', fontFamily: 'inherit' }}>Esc</kbd> o haz clic fuera para cerrar
      </div>
    </div>
  );
}
