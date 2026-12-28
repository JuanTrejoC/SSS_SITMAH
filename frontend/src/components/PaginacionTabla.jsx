export default function PaginacionTabla({
  totalItems,
  paginaActual,
  porPagina,
  onCambiarPagina,
  onCambiarPorPagina,
  colorAcento = '#691B31',
  etiquetaItem = 'reportes'
}) {
  if (!totalItems || totalItems === 0) return null;

  const mostrarTodos = porPagina === 0;
  const totalPaginas = mostrarTodos ? 1 : Math.max(1, Math.ceil(totalItems / porPagina));
  const paginaSegura = Math.min(Math.max(1, paginaActual), totalPaginas);
  const inicio = mostrarTodos ? 1 : (paginaSegura - 1) * porPagina + 1;
  const fin = mostrarTodos ? totalItems : Math.min(totalItems, paginaSegura * porPagina);

  const btnStyle = (deshabilitado) => ({
    padding: '0.38rem 0.78rem',
    borderRadius: '7px',
    border: '1px solid #CBD5E1',
    backgroundColor: deshabilitado ? '#F1F5F9' : '#FFFFFF',
    color: deshabilitado ? '#94A3B8' : '#334155',
    fontWeight: '600',
    fontSize: '0.8rem',
    cursor: deshabilitado ? 'not-allowed' : 'pointer',
    transition: 'all 0.15s ease'
  });

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: '0.75rem',
      padding: '0.8rem 1.15rem',
      backgroundColor: '#F8FAFC',
      borderTop: '1px solid #E5E7EB',
      fontSize: '0.83rem',
      color: '#475569'
    }}>
      <div>
        Mostrando{' '}
        <strong style={{ color: '#0F172A' }}>
          {mostrarTodos ? `1–${totalItems}` : `${inicio}–${fin}`}
        </strong>{' '}
        de <strong style={{ color: '#0F172A' }}>{totalItems}</strong> {etiquetaItem}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', color: '#64748B', fontWeight: '600' }}>
          Mostrar:
          <select
            value={porPagina}
            onChange={(e) => {
              onCambiarPorPagina(Number(e.target.value));
              onCambiarPagina(1);
            }}
            style={{
              padding: '0.3rem 0.5rem',
              borderRadius: '7px',
              border: '1px solid #CBD5E1',
              backgroundColor: '#FFFFFF',
              color: '#1E293B',
              fontSize: '0.8rem',
              fontWeight: '600',
              cursor: 'pointer',
              outlineColor: colorAcento
            }}
          >
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
            <option value={0}>Todos</option>
          </select>
        </label>

        {!mostrarTodos && totalPaginas > 1 && (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <button
              type="button"
              disabled={paginaSegura <= 1}
              onClick={() => onCambiarPagina(paginaSegura - 1)}
              style={btnStyle(paginaSegura <= 1)}
            >
              Anterior
            </button>
            <span style={{
              padding: '0.36rem 0.65rem',
              borderRadius: '7px',
              backgroundColor: colorAcento,
              color: '#FFFFFF',
              fontWeight: '700',
              fontSize: '0.78rem',
              whiteSpace: 'nowrap'
            }}>
              {paginaSegura} / {totalPaginas}
            </span>
            <button
              type="button"
              disabled={paginaSegura >= totalPaginas}
              onClick={() => onCambiarPagina(paginaSegura + 1)}
              style={btnStyle(paginaSegura >= totalPaginas)}
            >
              Siguiente
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
