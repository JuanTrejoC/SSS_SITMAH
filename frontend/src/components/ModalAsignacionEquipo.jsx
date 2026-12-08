import React, { useState, useEffect, useMemo } from 'react';
import Swal from 'sweetalert2';
import { FaLaptop, FaUser, FaBuilding, FaLink, FaTimes, FaSave } from 'react-icons/fa';
import { API_BASE_URL } from '../config';
import { useAuth } from '../context/AuthContext';
import SearchableSelect from './SearchableSelect';
import PersonalAutocomplete from './PersonalAutocomplete';
import { CARGOS_NORMALIZADOS, DIRECCIONES_SITMAH } from '../data/personalSitmah';
import { formatearNombrePorApellido } from '../utils/formatoNombre';

export default function ModalAsignacionEquipo({ isOpen, onClose, reporteId, onSuccess }) {
  const { user } = useAuth();
  const [cargando, setCargando] = useState(false);
  const [equiposStock, setEquiposStock] = useState([]);
  const [equiposActivos, setEquiposActivos] = useState([]);
  const [cargosList, setCargosList] = useState([]);
  const [ubicacionesList, setUbicacionesList] = useState([]);
  const [areasList, setAreasList] = useState([]);
  
  const [form, setForm] = useState({
    equipoNuevoId: '',
    responsable: '',
    cargoResponsable: '',
    areaUbicacion: '',
    direccion: '',
    equipoPrincipalId: ''
  });

  useEffect(() => {
    if (isOpen) {
      cargarEquipos();
      cargarCatalogos();
      setForm({
        equipoNuevoId: '',
        responsable: '',
        cargoResponsable: '',
        areaUbicacion: '',
        direccion: '',
        equipoPrincipalId: ''
      });
    }
  }, [isOpen]);

  
  const cargarCatalogos = async () => {
    try {
      const resSedes = await fetch(`${API_BASE_URL}/api/catalogos/sedes`);
      const resEstaciones = await fetch(`${API_BASE_URL}/api/catalogos/estaciones`);
      let ubi = [];
      if (resSedes.ok) {
        const j = await resSedes.json();
        if (j.data) ubi = [...ubi, ...j.data.map(s => s.nombre)];
      }
      if (resEstaciones.ok) {
        const j = await resEstaciones.json();
        if (j.data) ubi = [...ubi, ...j.data.map(e => e.nombre)];
      }
      setUbicacionesList(ubi);

      const resCargos = await fetch(`${API_BASE_URL}/api/catalogos/cargos`);
      if (resCargos.ok) {
        const j = await resCargos.json();
        if (j.data) setCargosList(j.data.map(c => c.nombre));
      }

      const resAreas = await fetch(`${API_BASE_URL}/api/catalogos/areas`);
      if (resAreas.ok) {
        const j = await resAreas.json();
        if (j.data) setAreasList(j.data.map(a => a.nombre));
      }
    } catch (err) {
      console.error('Error cargando catálogos:', err);
    }
  };

  const cargarEquipos = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/inventario-tecnologico?limit=5000`, {
        headers: { 'Authorization': `Bearer ${user.token}` }
      });
      if (res.ok) {
        const json = await res.json();
        const data = json.data || [];
        setEquiposStock(data.filter(e => e.estatus === 'Stock'));
        setEquiposActivos(data.filter(e => e.estatus === 'Activo'));
      }
    } catch (err) {
      console.error('Error cargando equipos', err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.equipoNuevoId) {
      return Swal.fire('Error', 'Selecciona el equipo a asignar', 'error');
    }

    setCargando(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/reportes/oficina/${reporteId}/asignar-equipo`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.token}`
        },
        body: JSON.stringify(form)
      });
      
      const json = await res.json();
      if (res.ok) {
        Swal.fire('Éxito', 'Equipo asignado correctamente', 'success');
        if (onSuccess) onSuccess(reporteId);
        onClose();
      } else {
        Swal.fire('Error', json.error || 'Error al asignar equipo', 'error');
      }
    } catch (err) {
      Swal.fire('Error', 'Error de conexión', 'error');
    } finally {
      setCargando(false);
    }
  };

  const formatearEquipoLabel = (eq) => {
    const tipo = (eq.tipo || 'EQUIPO').toUpperCase();
    const marcaModelo = [eq.marca, eq.modelo].filter(Boolean).join(' ');
    
    const tieneInv = eq.numeroInventario && eq.numeroInventario !== 'S/N' && eq.numeroInventario !== 'N/A';
    const tieneSerie = eq.numeroSerie && eq.numeroSerie !== 'S/S' && eq.numeroSerie !== 'N/A';

    let idText = '';
    if (tieneInv && tieneSerie) {
      idText = `(Inv: ${eq.numeroInventario} | Serie: ${eq.numeroSerie})`;
    } else if (tieneSerie) {
      idText = `(Serie: ${eq.numeroSerie})`;
    } else if (tieneInv) {
      idText = `(Inv: ${eq.numeroInventario})`;
    } else {
      idText = `(Sin Inv / Sin Serie)`;
    }

    return `${tipo} - ${marcaModelo} ${idText}`.trim();
  };

  if (!isOpen) return null;

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999, padding: '1rem' }}>
      <div style={{ backgroundColor: 'white', borderRadius: '12px', width: '100%', maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' }}>
        
        <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: '12px 12px 0 0' }}>
          <h2 style={{ margin: 0, fontSize: '1.25rem', color: '#1E293B', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FaLaptop color="#0284C7" /> Asignar Equipo / Componente
          </h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}>
            <FaTimes size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            
            {/* EQUIPO A ASIGNAR */}
            <div style={{ backgroundColor: '#F0F9FF', padding: '1rem', borderRadius: '8px', border: '1px solid #BAE6FD' }}>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#0369A1', marginBottom: '0.5rem' }}>
                Equipo en Stock a Asignar *
              </label>
              <SearchableSelect 
                value={form.equipoNuevoId}
                onChange={(val) => setForm({...form, equipoNuevoId: val})}
                placeholder='-- Buscar Equipo en Stock --'
                options={equiposStock.map(eq => ({
                  value: eq.id,
                  label: formatearEquipoLabel(eq),
                  searchTerms: [eq.tipo, eq.marca, eq.modelo, eq.numeroInventario, eq.numeroSerie].filter(Boolean)
                }))}
              />
              {form.equipoNuevoId && (() => {
                const sel = equiposStock.find(e => String(e.id) === String(form.equipoNuevoId));
                if (!sel) return null;
                return (
                  <div style={{ marginTop: '0.5rem', padding: '0.5rem 0.75rem', backgroundColor: '#E0F2FE', borderRadius: '6px', fontSize: '0.8rem', color: '#0369A1', display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <span><strong>Tipo:</strong> {(sel.tipo || 'Equipo').toUpperCase()}</span>
                    <span><strong>Marca/Modelo:</strong> {sel.marca} {sel.modelo}</span>
                    <span><strong>Inv:</strong> {sel.numeroInventario || 'S/N'}</span>
                    <span><strong>Número de Serie:</strong> <strong style={{ color: '#0284C7' }}>{sel.numeroSerie || 'S/S'}</strong></span>
                  </div>
                );
              })()}
            </div>

            {/* DATOS DE ASIGNACIÓN */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#475569', marginBottom: '0.5rem' }}><FaUser /> Responsable</label>
                <PersonalAutocomplete
                  value={form.responsable}
                  onChange={val => setForm(prev => ({ ...prev, responsable: val }))}
                  onSelect={emp => {
                    setForm(prev => ({
                      ...prev,
                      responsable: emp.nombre,
                      cargoResponsable: emp.cargo || prev.cargoResponsable,
                      direccion: emp.direccion || prev.direccion
                    }));
                  }}
                  placeholder="-- Seleccionar Responsable --"
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#475569', marginBottom: '0.5rem' }}>Cargo del Responsable</label>
                <select
                  value={form.cargoResponsable}
                  onChange={e => setForm(prev => ({ ...prev, cargoResponsable: e.target.value }))}
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    fontSize: '0.95rem',
                    color: '#1E293B',
                    backgroundColor: 'white',
                    outline: 'none',
                    minHeight: '45px',
                    boxSizing: 'border-box'
                  }}
                >
                  <option value="">-- Seleccionar Cargo --</option>
                  {CARGOS_NORMALIZADOS.map((c, idx) => (
                    <option key={idx} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#475569', marginBottom: '0.5rem' }}><FaBuilding /> Ubicación / Sede</label>
                <SearchableSelect 
                  value={form.areaUbicacion}
                  onChange={(val) => setForm({...form, areaUbicacion: val})}
                  placeholder="Ej. Bicentenario"
                  options={[{value: '', label: '-- Seleccionar --'}, ...ubicacionesList.map(u => ({ value: u, label: u, searchTerms: [u] }))]}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#475569', marginBottom: '0.5rem' }}>Área (Dirección)</label>
                <select
                  value={form.direccion}
                  onChange={e => setForm(prev => ({ ...prev, direccion: e.target.value }))}
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    fontSize: '0.95rem',
                    color: '#1E293B',
                    backgroundColor: 'white',
                    outline: 'none',
                    minHeight: '45px',
                    boxSizing: 'border-box'
                  }}
                >
                  <option value="">-- Seleccionar Área --</option>
                  {DIRECCIONES_SITMAH.map((dir, idx) => (
                    <option key={idx} value={dir}>{dir}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* VINCULACIÓN */}
            <div style={{ backgroundColor: '#F8FAFC', padding: '1rem', borderRadius: '8px', border: '1px dashed #CBD5E1' }}>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#475569', marginBottom: '0.5rem' }}>
                <FaLink /> Vincular a Equipo Principal (Opcional)
              </label>
              <SearchableSelect 
                  value={form.equipoPrincipalId}
                  onChange={(val) => setForm({...form, equipoPrincipalId: val})}
                  placeholder='-- Ninguno --'
                  options={[{ value: '', label: '-- Ninguno --' }, ...equiposActivos.map(eq => ({
                    value: eq.id,
                    label: `${formatearEquipoLabel(eq)} - Resp: ${eq.responsable ? formatearNombrePorApellido(eq.responsable) : 'Sin asignar'}`,
                    searchTerms: [eq.tipo, eq.marca, eq.modelo, eq.numeroInventario, eq.numeroSerie, eq.responsable].filter(Boolean)
                  }))]}
                />
              <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.75rem', color: '#64748B' }}>Útil si estás asignando un monitor, teclado, o componente menor a una computadora.</p>
            </div>

          </div>

          <div style={{ marginTop: '2rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
            <button type="button" onClick={onClose} style={{ padding: '0.75rem 1.5rem', borderRadius: '8px', border: 'none', backgroundColor: '#E2E8F0', color: '#475569', fontWeight: '600', cursor: 'pointer' }}>
              Cancelar
            </button>
            <button type="submit" disabled={cargando} style={{ padding: '0.75rem 1.5rem', borderRadius: '8px', border: 'none', backgroundColor: '#0284C7', color: 'white', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <FaSave /> {cargando ? 'Asignando...' : 'Asignar Equipo'}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
