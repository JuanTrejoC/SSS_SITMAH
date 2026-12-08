import { useState, useEffect } from 'react';
import Swal from 'sweetalert2';
import { API_BASE_URL } from '../config';
import { useAuth } from '../context/AuthContext';
import { mostrarAlertaError, verificarConexion } from '../utils/conexionUtils';
import { FaChair, FaPlus, FaEdit, FaTrashAlt, FaChevronLeft, FaChevronRight, FaTimes, FaFileExcel, FaFileWord } from 'react-icons/fa';
import { generarResguardoDocx } from '../utils/resguardoDocx';
import { registrarResguardo } from '../utils/registrarResguardo';
import PersonalAutocomplete from '../components/PersonalAutocomplete';
import { CARGOS_NORMALIZADOS, DIRECCIONES_SITMAH } from '../data/personalSitmah';
import { formatearNombrePorApellido } from '../utils/formatoNombre';

export default function InventarioMobiliario() {
  const { user } = useAuth() || {};
  
  const [mobiliario, setMobiliario] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [limite] = useState(10);
  const [busqueda, setBusqueda] = useState('');
  
  const [catalogoDirecciones, setCatalogoDirecciones] = useState([]);
  const [catalogoCargos, setCatalogoCargos] = useState([]);
  
  const OPCIONES_BIENES_DEFAULT = [
    'Mesa de trabajo',
    'Mesa tipo L',
    'Silla ejecutiva',
    'Silla de visita',
    'Escritorio',
    'Archivero'
  ];

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [seleccionBien, setSeleccionBien] = useState('Mesa de trabajo');
  const [otroBien, setOtroBien] = useState('');
  
  const getInitialForm = () => ({
    numeroInventario: '',
    bien: 'Mesa de trabajo',
    marca: '',
    modelo: '',
    numeroSerie: '',
    descripcion: '',
    nombreResguardante: '',
    cargo: '',
    direccion: ''
  });
  
  const [form, setForm] = useState(getInitialForm());
  
  const cargarMobiliario = async () => {
    setCargando(true);
    try {
      const query = new URLSearchParams({ page: pagina, limit: limite, search: busqueda });
      const res = await fetch(`${API_BASE_URL}/api/inventario/mobiliario?${query}`, {
        headers: { 'Authorization': `Bearer ${user.token}` }
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setMobiliario(json.data.items);
        setTotal(json.data.total);
      }
    } catch (err) {
      console.error('Error al cargar mobiliario:', err);
    } finally {
      setCargando(false);
    }
  };
  
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargarMobiliario();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina, busqueda]);

  // Salir de modales y formularios con la tecla Escape (Esc)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' || e.keyCode === 27) {
        if (document.querySelector('.swal2-container')) return;
        if (modalAbierto) {
          setModalAbierto(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalAbierto]);

  useEffect(() => {
    const fetchCatalogos = async () => {
      try {
        const [resDir, resCargo] = await Promise.all([
          fetch(`${API_BASE_URL}/api/catalogos/areas`), // Dirección
          fetch(`${API_BASE_URL}/api/catalogos/cargos`)  // Cargo
        ]);
        const jsonDir = await resDir.json();
        const jsonCargo = await resCargo.json();
        if (jsonDir.ok) setCatalogoDirecciones(jsonDir.data);
        if (jsonCargo.ok) setCatalogoCargos(jsonCargo.data);
      } catch (err) {
        console.error('Error al cargar catálogos:', err);
      }
    };
    fetchCatalogos();
  }, []);
  
  const exportarAExcel = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/inventario/mobiliario/export?search=${busqueda}`, {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'inventario_mobiliario.xlsx';
        a.click();
        window.URL.revokeObjectURL(url);
      } else {
        Swal.fire('Error', 'Error al exportar a Excel', 'error');
      }
    } catch (err) {
      console.error('Error exportando a Excel:', err);
      Swal.fire('Error', 'Error al exportar a Excel', 'error');
    }
  };

  const exportarResguardoWord = async (item) => {
    try {
      Swal.fire({
        title: 'Generando Word de Resguardo...',
        text: 'Por favor espere un momento.',
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
      });

      const tituloBien = (item.bien || 'MOBILIARIO').toUpperCase();
      const lineasDetalle = [];
      if (item.marca || item.modelo) {
        lineasDetalle.push(`MARCA ${item.marca || 'S/M'}, MODELO ${item.modelo || 'S/M'}`);
      }
      if (item.numeroInventario) {
        lineasDetalle.push(`No. de Inventario: ${item.numeroInventario}`);
      }
      if (item.descripcion) {
        lineasDetalle.push(item.descripcion);
      }

      const payloadResguardo = {
        ...item,
        nombreResguardante: item.nombreResguardante,
        cargo: item.cargo,
        direccion: item.direccion,
        area: item.area || item.direccion || '',
        ubicacionFisica: item.area || item.direccion || '',
        numeroInventario: item.numeroInventario || 'S/N',
        tipoInventario: 'mobiliario',
        descripcionPdf: `${tituloBien}\n\n${lineasDetalle.join('\n')}`,
        numeroSeriePdf: item.numeroSerie || 'S/S',
        fechaPrestamo: new Date()
      };

      const resguardoCreado = await registrarResguardo(user?.token, { ...payloadResguardo, itemId: item.id });
      await generarResguardoDocx({
        ...payloadResguardo,
        numeroResguardo: resguardoCreado?.id ? String(resguardoCreado.id).padStart(4, '0') : '0000'
      });
      Swal.close();
    } catch (err) {
      console.error('Error al generar Word de resguardo mobiliario:', err);
      Swal.fire('Error Word', err.message || 'Error al exportar a Word', 'error');
    }
  };
  
  const handleGuardar = async (e) => {
    e.preventDefault();
    if (!verificarConexion()) return;
    const bienFinal = seleccionBien === 'Otro' ? otroBien.trim() : seleccionBien;

    if (!form.numeroInventario || !bienFinal || !form.descripcion || !form.nombreResguardante || !form.direccion) {
      Swal.fire('Error', (seleccionBien === 'Otro' && !bienFinal) ? 'Por favor especifique qué tipo de bien es en el campo de texto' : 'Por favor complete todos los campos obligatorios', 'warning');
      return;
    }
    
    try {
      const url = editandoId 
        ? `${API_BASE_URL}/api/inventario/mobiliario/${editandoId}` 
        : `${API_BASE_URL}/api/inventario/mobiliario`;
      const method = editandoId ? 'PUT' : 'POST';
      
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.token}`
        },
        body: JSON.stringify({ ...form, bien: bienFinal })
      });
      const json = await res.json().catch(() => ({}));
      
      if (res.ok && json.ok) {
        Swal.fire('Éxito', editandoId ? 'Mobiliario actualizado' : 'Mobiliario registrado', 'success');
        setModalAbierto(false);
        cargarMobiliario();
      } else {
        mostrarAlertaError(json.error || 'Error al guardar', 'Error', 'No se pudo guardar el mobiliario.');
      }
    } catch (err) {
      console.error('Error al guardar:', err);
      mostrarAlertaError(err, 'Error', 'No se pudo guardar el mobiliario.');
    }
  };
  
  const handleEditar = (item) => {
    setEditandoId(item.id);
    const esPredefinido = OPCIONES_BIENES_DEFAULT.includes(item.bien);
    setSeleccionBien(esPredefinido ? item.bien : 'Otro');
    setOtroBien(esPredefinido ? '' : (item.bien || ''));
    setForm({
      numeroInventario: item.numeroInventario || '',
      bien: item.bien || '',
      marca: item.marca || '',
      modelo: item.modelo || '',
      numeroSerie: item.numeroSerie || '',
      descripcion: item.descripcion || '',
      nombreResguardante: item.nombreResguardante || '',
      cargo: item.cargo || '',
      direccion: item.direccion || ''
    });
    setModalAbierto(true);
  };
  
  const handleEliminar = async (id) => {
    const confirmacion = await Swal.fire({
      title: '¿Está seguro?',
      text: 'Se eliminará este mobiliario.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#A02142',
      cancelButtonColor: '#6F7271',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    });

    if (confirmacion.isConfirmed) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/inventario/mobiliario/${id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${user.token}` }
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.ok) {
          Swal.fire('Eliminado', 'El mobiliario ha sido eliminado.', 'success');
          cargarMobiliario();
        } else {
          mostrarAlertaError(json.error || 'No se pudo eliminar', 'Error', 'No se pudo eliminar el mobiliario.');
        }
      } catch (err) {
        console.error('Error al eliminar:', err);
        mostrarAlertaError(err, 'Error', 'No se pudo eliminar el mobiliario.');
      }
    }
  };
  
  return (
    <main style={{ padding: '2.5rem', flex: 1, backgroundColor: '#f8fafc', overflowY: 'auto', minHeight: '800px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: '#691B31', margin: 0, display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <FaChair /> Mobiliario
          </h1>
          <p style={{ color: '#6F7271', margin: '0.5rem 0 0', fontSize: '1rem' }}>
            Gestione el stock de mesas, sillas y escritorios.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button
            onClick={exportarAExcel}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#10b981', color: 'white',
              border: 'none', padding: '0.75rem 1.5rem', borderRadius: '8px', fontWeight: '600', cursor: 'pointer',
              boxShadow: '0 4px 6px rgba(16,185,129,0.2)', transition: 'background-color 0.2s', fontSize: '1rem'
            }}
          >
            <FaFileExcel /> Exportar a Excel
          </button>
          <button
            onClick={() => {
              setEditandoId(null);
              setForm(getInitialForm());
              setSeleccionBien('Mesa de trabajo');
              setOtroBien('');
              setModalAbierto(true);
            }}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#691B31', color: 'white',
              border: 'none', padding: '0.75rem 1.5rem', borderRadius: '8px', fontWeight: '600', cursor: 'pointer',
              boxShadow: '0 4px 6px rgba(105,27,49,0.2)', transition: 'background-color 0.2s', fontSize: '1rem'
            }}
          >
            <FaPlus /> Agregar Mobiliario
          </button>
        </div>
      </div>
      
      <div style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', marginBottom: '2rem' }}>
        <input 
          type="text" 
          placeholder="Buscar mobiliario..." 
          value={busqueda}
          onChange={(e) => { setBusqueda(e.target.value); setPagina(1); }}
          style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #e2e8f0', outline: 'none' }}
        />
      </div>
      
      <div style={{ overflowX: 'auto', backgroundColor: 'white', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead style={{ backgroundColor: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
            <tr>
              <th style={{ padding: '1rem', color: '#64748B', fontWeight: '600' }}>NO. INVENTARIO</th>
              <th style={{ padding: '1rem', color: '#64748B', fontWeight: '600' }}>BIEN</th>
              <th style={{ padding: '1rem', color: '#64748B', fontWeight: '600' }}>MARCA / MODELO</th>
              <th style={{ padding: '1rem', color: '#64748B', fontWeight: '600' }}>DESCRIPCIÓN</th>
              <th style={{ padding: '1rem', color: '#64748B', fontWeight: '600' }}>RESGUARDANTE / DIRECCIÓN</th>
              <th style={{ padding: '1rem', color: '#64748B', fontWeight: '600', textAlign: 'center' }}>ACCIONES</th>
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr><td colSpan="6" style={{ textAlign: 'center', padding: '2rem' }}>Cargando...</td></tr>
            ) : mobiliario.length === 0 ? (
              <tr><td colSpan="6" style={{ textAlign: 'center', padding: '2rem' }}>No se encontraron registros</td></tr>
            ) : mobiliario.map(m => (
              <tr key={m.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                <td style={{ padding: '1rem', fontWeight: '500' }}>{m.numeroInventario}</td>
                <td style={{ padding: '1rem' }}>{m.bien}</td>
                <td style={{ padding: '1rem' }}>{m.marca || 'S/M'}<br/><span style={{fontSize:'0.8rem', color:'#64748B'}}>{m.modelo || 'S/M'}</span></td>
                <td style={{ padding: '1rem', maxWidth: '250px' }}>
                  <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={m.descripcion}>
                    {m.descripcion}
                  </div>
                </td>
                <td style={{ padding: '1rem' }}>
                  <span style={{ fontWeight: '600', color: '#1E293B' }}>{formatearNombrePorApellido(m.nombreResguardante || '')}</span>
                  {m.cargo && <><br/><span style={{ fontSize: '0.75rem', color: '#64748B' }}>{m.cargo}</span></>}
                  {m.direccion && <><br/><span style={{ fontSize: '0.75rem', color: '#BC955B' }}>{m.direccion}</span></>}
                </td>
                <td style={{ padding: '1rem', textAlign: 'center' }}>
                  {m.nombreResguardante && m.nombreResguardante.trim() !== '' && m.nombreResguardante !== 'N/A' && m.nombreResguardante !== 'S/N' && (
                    <button onClick={() => exportarResguardoWord(m)} title="Generar Word de Resguardo (.docx)" style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', cursor: 'pointer', padding: '0.4rem', borderRadius: '6px', marginRight: '0.5rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                      <FaFileWord size={16} />
                    </button>
                  )}
                  <button onClick={() => handleEditar(m)} style={{ background: 'none', border: 'none', color: '#0ea5e9', cursor: 'pointer', marginRight: '0.5rem' }}>
                    <FaEdit size={18} />
                  </button>
                  <button onClick={() => handleEliminar(m.id)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}>
                    <FaTrashAlt size={18} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', borderTop: '1px solid #e2e8f0' }}>
          <span style={{ color: '#64748b' }}>
            Mostrando {mobiliario.length} de {total}
          </span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button onClick={() => setPagina(p => Math.max(1, p - 1))} disabled={pagina === 1} style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #e2e8f0', background: 'white', cursor: pagina === 1 ? 'not-allowed' : 'pointer' }}>
              <FaChevronLeft />
            </button>
            <span style={{ padding: '0.5rem 1rem', borderRadius: '6px', backgroundColor: '#f1f5f9', fontWeight: '500' }}>{pagina}</span>
            <button onClick={() => setPagina(p => p + 1)} disabled={pagina * limite >= total} style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #e2e8f0', background: 'white', cursor: pagina * limite >= total ? 'not-allowed' : 'pointer' }}>
              <FaChevronRight />
            </button>
          </div>
        </div>
      </div>
      
      {modalAbierto && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '1rem' }}>
          <div style={{ backgroundColor: 'white', borderRadius: '16px', padding: '2rem', width: '100%', maxWidth: '800px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: '700', color: '#1e293b', margin: 0 }}>
                {editandoId ? 'Editar Mobiliario' : 'Registrar Mobiliario'}
              </h2>
              <button onClick={() => setModalAbierto(false)} style={{ background: '#f1f5f9', border: 'none', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b' }}>
                <FaTimes />
              </button>
            </div>
            
            <form onSubmit={handleGuardar}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginBottom: '1.5rem' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: '#475569', fontSize: '0.9rem' }}>No. de Inventario *</label>
                  <input required type="text" value={form.numeroInventario} onChange={e => setForm({...form, numeroInventario: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', outlineColor: '#691B31' }} />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: '#475569', fontSize: '0.9rem' }}>Bien *</label>
                  <select
                    required
                    value={seleccionBien}
                    onChange={e => {
                      const val = e.target.value;
                      setSeleccionBien(val);
                      if (val !== 'Otro') {
                        setForm({ ...form, bien: val });
                      }
                    }}
                    style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', outlineColor: '#691B31', backgroundColor: 'white' }}
                  >
                    <option value="Mesa de trabajo">Mesa de trabajo</option>
                    <option value="Mesa tipo L">Mesa tipo L</option>
                    <option value="Silla ejecutiva">Silla ejecutiva</option>
                    <option value="Silla de visita">Silla de visita</option>
                    <option value="Escritorio">Escritorio</option>
                    <option value="Archivero">Archivero</option>
                    <option value="Otro">Otro</option>
                  </select>

                  {seleccionBien === 'Otro' && (
                    <div style={{ marginTop: '0.5rem' }}>
                      <input
                        required
                        type="text"
                        value={otroBien}
                        onChange={e => {
                          setOtroBien(e.target.value);
                          setForm({ ...form, bien: e.target.value });
                        }}
                        placeholder="Especifique el bien (ej. Librero, Credenza, Sillón...)"
                        style={{
                          width: '100%',
                          padding: '0.65rem 0.75rem',
                          borderRadius: '8px',
                          border: '1.5px solid #BC955B',
                          outlineColor: '#691B31',
                          fontSize: '0.875rem',
                          backgroundColor: '#FFFDF9'
                        }}
                      />
                    </div>
                  )}
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: '#475569', fontSize: '0.9rem' }}>Marca</label>
                  <input type="text" value={form.marca} onChange={e => setForm({...form, marca: e.target.value})} placeholder="S/M" style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', outlineColor: '#691B31' }} />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: '#475569', fontSize: '0.9rem' }}>Modelo</label>
                  <input type="text" value={form.modelo} onChange={e => setForm({...form, modelo: e.target.value})} placeholder="S/M" style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', outlineColor: '#691B31' }} />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: '#475569', fontSize: '0.9rem' }}>No. de Serie</label>
                  <input type="text" value={form.numeroSerie} onChange={e => setForm({...form, numeroSerie: e.target.value})} placeholder="S/S" style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', outlineColor: '#691B31' }} />
                </div>
              </div>
              
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: '#475569', fontSize: '0.9rem' }}>Descripción *</label>
                <textarea required rows="3" value={form.descripcion} onChange={e => setForm({...form, descripcion: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', outlineColor: '#691B31', resize: 'vertical' }}></textarea>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginBottom: '1.5rem', backgroundColor: '#f8fafc', padding: '1.25rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <div style={{ gridColumn: '1 / -1' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: '700', color: '#334155', margin: '0 0 1rem 0' }}>Ubicación y Resguardo</h3>
                </div>

                {/* 1. Primero Nombre del Resguardante */}
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: '#475569', fontSize: '0.9rem' }}>Nombre del Resguardante *</label>
                  <PersonalAutocomplete
                    value={form.nombreResguardante}
                    onChange={val => setForm(prev => ({ ...prev, nombreResguardante: val }))}
                    onSelect={emp => setForm(prev => ({
                      ...prev,
                      nombreResguardante: emp.nombre,
                      cargo: emp.cargo || prev.cargo,
                      direccion: emp.direccion || prev.direccion
                    }))}
                    placeholder="-- Seleccionar Resguardante --"
                  />
                </div>

                {/* 2. Después Cargo */}
                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: '#475569', fontSize: '0.9rem' }}>Cargo *</label>
                  <select required value={form.cargo} onChange={e => setForm({...form, cargo: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', outlineColor: '#691B31', backgroundColor: 'white' }}>
                    <option value="">Seleccione un cargo</option>
                    {CARGOS_NORMALIZADOS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                {/* 3. Por último Dirección */}
                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600', color: '#475569', fontSize: '0.9rem' }}>Dirección *</label>
                  <select required value={form.direccion} onChange={e => setForm({...form, direccion: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid #cbd5e1', outlineColor: '#691B31', backgroundColor: 'white' }}>
                    <option value="">Seleccione una dirección</option>
                    <option value="S/N">S/N</option>
                    {DIRECCIONES_SITMAH.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '2rem' }}>
                <button type="button" onClick={() => setModalAbierto(false)} style={{ padding: '0.75rem 1.5rem', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: 'white', color: '#475569', fontWeight: '600', cursor: 'pointer' }}>
                  Cancelar
                </button>
                <button type="submit" style={{ padding: '0.75rem 2rem', borderRadius: '8px', border: 'none', backgroundColor: '#691B31', color: 'white', fontWeight: '600', cursor: 'pointer', boxShadow: '0 4px 6px rgba(105,27,49,0.2)' }}>
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
