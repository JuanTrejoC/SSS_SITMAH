import { useState, useEffect, useMemo, useRef } from 'react';
import {
  FaClipboardCheck, FaPlus, FaSearch, FaFileWord, FaCheck,
  FaCouch, FaDesktop, FaTrafficLight, FaChevronDown, FaTimes, FaUpload,
  FaDownload, FaUndo, FaTrashAlt, FaExchangeAlt, FaFilePdf, FaEye, FaFolderOpen,
  FaEdit, FaExclamationTriangle
} from 'react-icons/fa';
import Swal from 'sweetalert2';
import { useAuth } from '../context/AuthContext';
import { generarResguardoDocx, generarResguardoConsolidadoDocx } from '../utils/resguardoDocx';
import { abrirVistaPreviaPdfBlob } from '../utils/visorPdf';
import PersonalAutocomplete from '../components/PersonalAutocomplete';
import { CARGOS_NORMALIZADOS, DIRECCIONES_SITMAH, PERSONAL_SITMAH } from '../data/personalSitmah';
import { formatearNombrePorApellido } from '../utils/formatoNombre';

const normalizarTextoPersona = (txt) =>
  String(txt || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const TITULOS_PERSONA = new Set(['ing', 'lic', 'arq', 'mtro', 'mtra', 'dr', 'dra', 'c', 'cp', 'tec']);

// Clave de identidad independiente del orden de palabras, acentos o títulos (ej. "ISRAEL MORENO GÓMEZ" === "MORENO GOMEZ ISRAEL")
const normalizarClavePersona = (txt) => {
  const palabras = normalizarTextoPersona(txt).split(' ').filter(Boolean);
  while (palabras.length > 1 && TITULOS_PERSONA.has(palabras[0])) {
    palabras.shift();
  }
  return palabras.sort().join(' ');
};

const formatearAreaCorta = (txt) => {
  const s = String(txt || '').trim();
  if (!s) return '';
  if (s === s.toUpperCase() && s.length > 6) {
    const minus = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'en', 'a', 'para', 'por']);
    const siglas = new Set(['ti', 'sitmah', 'ccgo', 'rh', 'oic']);
    return s
      .toLowerCase()
      .split(/\s+/)
      .map((w, i) => {
        if (siglas.has(w)) return w.toUpperCase();
        if (i > 0 && minus.has(w)) return w;
        return w.charAt(0).toUpperCase() + w.slice(1);
      })
      .join(' ');
  }
  return s;
};

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// Chips rápidos solo para equipos portátiles o mobiliario con chapa donde los accesorios sueltos suelen extraviarse
const obtenerChipsAccesorios = ({ tipoInventario, tipoEquipo, bien, descripcion } = {}) => {
  const tipoInv = String(tipoInventario || '').toLowerCase();
  const tipo = String(tipoEquipo || '').toLowerCase();
  const texto = `${tipo} ${bien || ''} ${descripcion || ''}`.toLowerCase();

  if (tipo === 'laptop' || /\blaptop\b|\bport[aá]til\b/.test(texto)) {
    return ['Cargador original', 'Mochila / Maletín', 'Mouse'];
  }
  if (tipo === 'tableta' || /\btableta?\b|\bipad\b/.test(texto)) {
    return ['Cargador original', 'Funda protectora', 'Lápiz óptico (Stylus)'];
  }
  if (tipo === 'celular' || /\bcelular\b|\bsmartphone\b/.test(texto)) {
    return ['Cargador original', 'Cable USB', 'Funda'];
  }
  if (tipo === 'radio' || /\bradio\b/.test(texto)) {
    return ['Base / Cargador', 'Batería', 'Clip'];
  }
  if (
    tipoInv === 'mobiliario' &&
    /(archivero|escritorio|credenza|gaveta|locker|cajonera|gabinete)/.test(texto)
  ) {
    return ['Juego de llaves'];
  }
  return [];
};

const agregarChipATexto = (textoActual, acc) => {
  const curr = (textoActual || '').trim();
  if (curr.toLowerCase().includes(acc.toLowerCase())) return textoActual;
  const seccion = 'Accesorios incluidos:';
  if (curr.toLowerCase().includes('accesorios')) {
    return `${curr}\n• ${acc}`;
  }
  return `${curr}${curr ? '\n\n' : ''}${seccion}\n• ${acc}`;
};

function SelectorEquipoResguardo({ items, selectedId, tipoOpcion, onSelect, onClear }) {
  const [abierto, setAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [familiaSeleccionada, setFamiliaSeleccionada] = useState('Todos');
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setAbierto(false);
      }
    }
    if (abierto) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [abierto]);

  useEffect(() => {
    setFamiliaSeleccionada('Todos');
    setBusqueda('');
  }, [tipoOpcion]);

  const itemSeleccionado = useMemo(() => {
    if (!selectedId) return null;
    return (items || []).find(i => String(i.id) === String(selectedId)) || null;
  }, [items, selectedId]);

  const getFamilia = (item) => {
    if (tipoOpcion === 'mobiliario') {
      const b = (item.bien || '').toUpperCase().trim();
      if (b.includes('SILLA') || b.includes('SILLON')) return 'Sillas';
      if (b.includes('ESCRITORIO')) return 'Escritorios';
      if (b.includes('ISLA')) return 'Islas de Trabajo';
      if (b.includes('ARCHIVERO') || b.includes('GAVETA')) return 'Archiveros';
      if (b.includes('MESA')) return 'Mesas';
      if (b.includes('LIBRERO') || b.includes('ESTANTE')) return 'Estantes / Libreros';
      if (b.includes('CREDENZA')) return 'Credenzas';
      return item.bien ? (item.bien.charAt(0).toUpperCase() + item.bien.slice(1).toLowerCase()) : 'Otros';
    } else if (tipoOpcion === 'ti') {
      const t = (item.tipo || '').toLowerCase();
      if (t.includes('laptop')) return 'Laptops';
      if (t.includes('escritorio') || t.includes('computadora')) return 'Computadoras';
      if (t.includes('monitor') || t.includes('pantalla')) return 'Monitores';
      if (t.includes('impresora') || t.includes('plotter')) return 'Impresoras';
      if (t.includes('teclado') || t.includes('mouse')) return 'Periféricos';
      if (t.includes('servidor') || t.includes('switch') || t.includes('router')) return 'Redes / Servidores';
      return item.tipo ? (item.tipo.charAt(0).toUpperCase() + item.tipo.slice(1).toLowerCase()) : 'Otros';
    }
    return 'Controladores';
  };

  const familias = useMemo(() => {
    if (!items || items.length === 0) return [];
    const counts = {};
    items.forEach(i => {
      const f = getFamilia(i);
      counts[f] = (counts[f] || 0) + 1;
    });

    const ordenadas = Object.keys(counts).map(name => ({
      name,
      count: counts[name]
    })).sort((a, b) => b.count - a.count);

    return [{ name: 'Todos', count: items.length }, ...ordenadas];
  }, [items, tipoOpcion]);

  const itemsFiltrados = useMemo(() => {
    let res = items || [];
    if (familiaSeleccionada !== 'Todos') {
      res = res.filter(i => getFamilia(i) === familiaSeleccionada);
    }
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase().trim();
      res = res.filter(i => {
        const nombre = (i.bien || i.tipo || i.nombre || i.modelo || '').toLowerCase();
        const inv = (i.numeroInventario || '').toLowerCase();
        const serie = (i.numeroSerie || i.sn || '').toLowerCase();
        const marca = (i.marca || '').toLowerCase();
        return nombre.includes(q) || inv.includes(q) || serie.includes(q) || marca.includes(q);
      });
    }
    return res;
  }, [items, familiaSeleccionada, busqueda, tipoOpcion]);

  const placeholderButton = useMemo(() => {
    if (tipoOpcion === 'mobiliario') return 'Buscar mueble o no. de inventario...';
    if (tipoOpcion === 'ti') return 'Buscar equipo o no. de serie...';
    return 'Buscar controlador semafórico o crucero...';
  }, [tipoOpcion]);

  const placeholderInput = useMemo(() => {
    if (tipoOpcion === 'mobiliario') return 'Escribe nombre de mueble o no. de inventario...';
    if (tipoOpcion === 'ti') return 'Escribe equipo, serie o inventario...';
    return 'Escribe modelo de controlador o crucero...';
  }, [tipoOpcion]);

  const tipoPlural = useMemo(() => {
    if (tipoOpcion === 'mobiliario') return 'muebles';
    if (tipoOpcion === 'ti') return 'equipos';
    return 'controladores';
  }, [tipoOpcion]);

  const getIcon = () => {
    if (tipoOpcion === 'mobiliario') return <FaCouch style={{ color: '#0284c7' }} size={16} />;
    if (tipoOpcion === 'ti') return <FaDesktop style={{ color: '#4f46e5' }} size={16} />;
    return <FaTrafficLight style={{ color: '#d97706' }} size={16} />;
  };

  return (
    <div ref={dropdownRef} style={{ position: 'relative' }}>
      {!abierto && itemSeleccionado ? (
        <div
          onClick={() => setAbierto(true)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.55rem 0.85rem',
            borderRadius: '8px',
            border: '1.5px solid #691B31',
            backgroundColor: '#ffffff',
            cursor: 'pointer',
            transition: 'all 0.2s',
            boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
          }}
          title="Clic para cambiar bien seleccionado"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: 1 }}>
            <div style={{
              backgroundColor: '#f1f5f9',
              padding: '0.45rem',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              {getIcon()}
            </div>
            <div style={{ minWidth: 0, flex: 1, lineHeight: 1.25 }}>
              <div style={{
                fontWeight: 700,
                color: '#1e293b',
                fontSize: '0.875rem',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}>
                {itemSeleccionado.bien || itemSeleccionado.tipo || itemSeleccionado.modelo || itemSeleccionado.nombre}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.2rem', flexWrap: 'wrap' }}>
                {itemSeleccionado.numeroInventario && (
                  <span style={{
                    backgroundColor: '#e0e7ff',
                    color: '#3730a3',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    padding: '0.1rem 0.4rem',
                    borderRadius: '4px'
                  }}>
                    Inv: {itemSeleccionado.numeroInventario}
                  </span>
                )}
                <span style={{ color: '#64748b', fontSize: '0.75rem' }}>
                  {itemSeleccionado.marca ? `Marca: ${itemSeleccionado.marca}` : 'Sin Marca'}
                  {(itemSeleccionado.numeroSerie || itemSeleccionado.sn) && ` • S/N: ${itemSeleccionado.numeroSerie || itemSeleccionado.sn}`}
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClear();
            }}
            title="Quitar selección"
            style={{
              background: 'none',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              padding: '0.35rem',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginLeft: '0.5rem',
              transition: 'color 0.2s'
            }}
            onMouseOver={e => e.currentTarget.style.color = '#ef4444'}
            onMouseOut={e => e.currentTarget.style.color = '#94a3b8'}
          >
            <FaTimes size={13} />
          </button>
        </div>
      ) : (
        <div
          onClick={() => setAbierto(true)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.72rem 0.85rem',
            borderRadius: '8px',
            border: abierto ? '1.5px solid #691B31' : '1px solid #cbd5e1',
            backgroundColor: 'white',
            cursor: 'pointer',
            transition: 'border-color 0.2s',
            boxShadow: abierto ? '0 0 0 3px rgba(105, 27, 49, 0.1)' : 'none'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#94a3b8', fontSize: '0.875rem' }}>
            <FaSearch size={13} style={{ color: '#64748b' }} />
            <span>{placeholderButton}</span>
          </div>
          <FaChevronDown size={12} style={{ color: '#94a3b8', transform: abierto ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
        </div>
      )}

      {abierto && (
        <div style={{
          position: 'absolute',
          top: 'calc(100% + 6px)',
          left: 0,
          right: 0,
          backgroundColor: 'white',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 12px 28px rgba(0, 0, 0, 0.14), 0 4px 10px rgba(0, 0, 0, 0.06)',
          zIndex: 100,
          padding: '0.75rem',
          minWidth: '320px'
        }}>
          <div style={{ position: 'relative', marginBottom: '0.65rem' }}>
            <FaSearch size={13} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input
              type="text"
              autoFocus
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              placeholder={placeholderInput}
              style={{
                width: '100%',
                padding: '0.55rem 2rem 0.55rem 2.2rem',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
                outlineColor: '#691B31',
                backgroundColor: '#f8fafc'
              }}
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda('')}
                style={{
                  position: 'absolute',
                  right: '0.5rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '0.25rem'
                }}
              >
                <FaTimes size={11} />
              </button>
            )}
          </div>

          {familias.length > 2 && (
            <div style={{
              display: 'flex',
              gap: '0.35rem',
              overflowX: 'auto',
              paddingBottom: '0.5rem',
              marginBottom: '0.5rem',
              scrollbarWidth: 'thin'
            }}>
              {familias.map(fam => {
                const activa = familiaSeleccionada === fam.name;
                return (
                  <button
                    key={fam.name}
                    type="button"
                    onClick={() => setFamiliaSeleccionada(fam.name)}
                    style={{
                      padding: '0.25rem 0.6rem',
                      borderRadius: '9999px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      border: 'none',
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                      backgroundColor: activa ? '#691B31' : '#f1f5f9',
                      color: activa ? '#ffffff' : '#475569',
                      transition: 'all 0.15s'
                    }}
                  >
                    {fam.name} <span style={{ opacity: activa ? 0.9 : 0.6, fontSize: '0.7rem' }}>({fam.count})</span>
                  </button>
                );
              })}
            </div>
          )}

          <div style={{ maxHeight: '250px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            {itemsFiltrados.length === 0 ? (
              <div style={{ padding: '1.5rem 1rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>
                No se encontraron {tipoPlural} con ese criterio de búsqueda.
              </div>
            ) : (
              itemsFiltrados.map((item, idx) => {
                const esSeleccionado = String(item.id) === String(selectedId);
                const nombreItem = item.bien || item.tipo || item.modelo || item.nombre || 'Item';
                return (
                  <div
                    key={`${item.__formTipo}-${item.id}-${idx}`}
                    onClick={() => {
                      onSelect(item);
                      setAbierto(false);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.55rem 0.75rem',
                      borderRadius: '8px',
                      backgroundColor: esSeleccionado ? '#fdf2f4' : 'transparent',
                      border: esSeleccionado ? '1px solid #fbcfe8' : '1px solid transparent',
                      cursor: 'pointer',
                      transition: 'background-color 0.15s'
                    }}
                    onMouseOver={e => {
                      if (!esSeleccionado) e.currentTarget.style.backgroundColor = '#f8fafc';
                    }}
                    onMouseOut={e => {
                      if (!esSeleccionado) e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1, paddingRight: '0.5rem' }}>
                      <div style={{
                        fontWeight: 700,
                        color: esSeleccionado ? '#691B31' : '#1e293b',
                        fontSize: '0.85rem',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}>
                        {nombreItem}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.15rem', flexWrap: 'wrap' }}>
                        {item.numeroInventario && (
                          <span style={{
                            backgroundColor: '#e0e7ff',
                            color: '#3730a3',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            padding: '0.08rem 0.35rem',
                            borderRadius: '4px'
                          }}>
                            Inv: {item.numeroInventario}
                          </span>
                        )}
                        <span style={{ color: '#64748b', fontSize: '0.73rem' }}>
                          {item.marca ? `Marca: ${item.marca}` : 'Sin Marca'}
                          {(item.numeroSerie || item.sn) && ` • Serie: ${item.numeroSerie || item.sn}`}
                        </span>
                      </div>
                    </div>
                    {esSeleccionado && (
                      <span style={{ color: '#691B31', display: 'flex', alignItems: 'center' }}>
                        <FaCheck size={11} />
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div style={{
            borderTop: '1px solid #f1f5f9',
            marginTop: '0.5rem',
            paddingTop: '0.4rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.75rem',
            color: '#94a3b8'
          }}>
            <span>Mostrando {itemsFiltrados.length} de {items.length} {tipoPlural} disponibles</span>
            <button
              type="button"
              onClick={() => setAbierto(false)}
              style={{
                background: 'none',
                border: 'none',
                color: '#691B31',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '0.75rem'
              }}
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Resguardos() {
  const { user, logout } = useAuth();
  const [resguardos, setResguardos] = useState([]);
  const [direcciones, setDirecciones] = useState([]);
  const [cargos, setCargos] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [categoriaTab, setCategoriaTab] = useState('tecnologico'); // 'tecnologico' | 'mobiliario'
  const [filtroPersonal, setFiltroPersonal] = useState('todos'); // 'todos' | 'con_bienes' | 'firmados' | 'pendientes'
  const [personaExpedienteClave, setPersonaExpedienteClave] = useState(null);
  const [modalSubirPersona, setModalSubirPersona] = useState(null);
  const [destinoSubirPdf, setDestinoSubirPdf] = useState('__ALL__');
  const [modalPdfPersona, setModalPdfPersona] = useState(null);
  const [subiendoId, setSubiendoId] = useState(null);
  const inputFirmadoRef = useRef(null);
  const resguardoSubirRef = useRef(null);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [resguardoEditando, setResguardoEditando] = useState(null);
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);
  const [formEditar, setFormEditar] = useState({
    nombreResguardante: '',
    cargo: '',
    direccion: '',
    fechaPrestamo: '',
    descripcionPdf: '',
    numeroSeriePdf: '',
    observaciones: ''
  });

  const [form, setForm] = useState({
    tipoOpcion: 'mobiliario',
    tipoInventario: 'mobiliario', // actual type for db
    itemId: '',
    nombreResguardante: '',
    cargo: '',
    direccion: '',
    area: '',
    observaciones: '',
    descripcionPdf: '',
    numeroSeriePdf: ''
  });

  const [itemsDisponibles, setItemsDisponibles] = useState([]);
  const [personasConocidas, setPersonasConocidas] = useState([]);

  // Recolectar personas conocidas a partir de resguardos e inventarios para autocompletar cargo y dirección
  const actualizarPersonasConocidas = (listaResguardos = [], listaItems = []) => {
    const mapa = new Map();

    listaResguardos.forEach(r => {
      if (r.nombreResguardante && r.nombreResguardante.trim()) {
        const key = normalizarClavePersona(r.nombreResguardante);
        if (key && !mapa.has(key)) {
          mapa.set(key, {
            nombre: formatearNombrePorApellido(r.nombreResguardante),
            cargo: r.cargo || '',
            direccion: r.direccion || r.area || ''
          });
        }
      }
    });

    listaItems.forEach(i => {
      const nombre = i.nombreResguardante || i.responsable;
      if (nombre && nombre.trim()) {
        const key = normalizarClavePersona(nombre);
        if (key && !mapa.has(key)) {
          mapa.set(key, {
            nombre: formatearNombrePorApellido(nombre),
            cargo: i.cargo || i.cargoResponsable || '',
            direccion: i.direccion || i.areaUbicacion || ''
          });
        }
      }
    });

    setPersonasConocidas(Array.from(mapa.values()));
  };

  const cargarResguardos = async () => {
    if (!user?.token) return;
    setCargando(true);
    try {
      const token = user.token;
      const res = await fetch(`${API_BASE_URL}/api/resguardos`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.status === 401 || data.error === 'Token inválido o expirado') {
        Swal.fire('Sesión Expirada', 'Tu sesión ha expirado. Por favor, inicia sesión de nuevo.', 'warning').then(() => logout());
        return;
      }
      if (data.ok) {
        setResguardos(data.data);
        actualizarPersonasConocidas(data.data, itemsDisponibles);
      }
    } catch (err) {
      console.error('Error al cargar resguardos:', err);
    }
    setCargando(false);
  };

  const cargarItemsDisponibles = async (tipoOpcion) => {
    if (!user?.token) return;
    try {
      const token = user.token;
      let items = [];
      let debugInfo = [];

      if (tipoOpcion === 'mobiliario') {
        const res = await fetch(`${API_BASE_URL}/api/inventario/mobiliario?limit=2000`, { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        if (data.ok && data.data) {
          const arr = Array.isArray(data.data) ? data.data : (data.data.items || []);
          items = arr.map(i => {
            const titulo = (i.bien || 'MOBILIARIO').toUpperCase();
            const desc = i.descripcion ? `${titulo}\n\n${i.descripcion}` : titulo;
            return {
              ...i,
              __formTipo: 'mobiliario',
              label: `${i.bien}${i.numeroInventario ? ` — Inv: ${i.numeroInventario}` : ''}${i.marca ? ` (${i.marca})` : ''}`,
              desc: desc,
              sn: i.numeroSerie || 'S/S',
              nombreResguardante: i.nombreResguardante || '',
              cargo: i.cargo || '',
              direccion: i.direccion || ''
            };
          });
        } else { debugInfo.push('Mobiliario not ok: ' + JSON.stringify(data)); }
      } else if (tipoOpcion === 'ti') {
        const [resTec, resExis] = await Promise.all([
          fetch(`${API_BASE_URL}/api/inventario/tecnologico?limit=2000`, { headers: { 'Authorization': `Bearer ${token}` } }),
          fetch(`${API_BASE_URL}/api/inventario/existencias?limit=2000`, { headers: { 'Authorization': `Bearer ${token}` } })
        ]);
        const dataTec = await resTec.json();
        const dataExis = await resExis.json();

        if (dataTec.ok && dataTec.data) {
          const arrTec = Array.isArray(dataTec.data) ? dataTec.data : (dataTec.data.items || []);
          // Solo mostrar equipos principales (no componentes hijos ya vinculados a una PC/Laptop)
          const principales = arrTec.filter(i => !i.equipoPrincipalId);
          items = [...items, ...principales.map(i => {
            const esOtro = (i.tipo || '').toLowerCase() === 'otro';
            const det = i.detalles;
            const nombreReal = esOtro
              ? ((typeof det === 'object' && det) ? (det.nombre || det.nombreEquipo || det.especificarTipo || '') : '') || i.modelo || 'EQUIPO ESPECIAL'
              : (i.tipo || 'TECNOLÓGICO');
            const titulo = `${nombreReal} ${i.marca || ''} ${i.modelo || ''}`.replace(/\s+/g, ' ').trim().toUpperCase();

            const lineasDesc = [];
            const detalle = i.observaciones || i.caracteristicas || `MARCA ${i.marca || 'S/M'}, MODELO ${i.modelo || 'S/M'}`;
            lineasDesc.push(detalle);
            if (i.numeroInventario) lineasDesc.push(`No. Inventario: ${i.numeroInventario}`);
            if (i.areaUbicacion) lineasDesc.push(`Ubicación: ${i.areaUbicacion}`);

            const seriesArr = [];
            if (i.numeroSerie && i.numeroSerie !== 'S/S' && i.numeroSerie !== 'N/A') {
              seriesArr.push(`${nombreReal}: ${i.numeroSerie}`);
            }

            if (i.componentes && i.componentes.length > 0) {
              lineasDesc.push('');
              lineasDesc.push('Accesorios y componentes vinculados (Kit de Cómputo):');
              i.componentes.forEach(c => {
                const cTipo = (c.tipo || 'Periférico').replace(/_/g, ' ').toUpperCase();
                const cMarcaMod = [c.marca, c.modelo].filter(Boolean).join(' ');
                const cInv = c.numeroInventario ? ` | No. Inv: ${c.numeroInventario}` : '';
                const cSer = (c.numeroSerie && c.numeroSerie !== 'S/S' && c.numeroSerie !== 'N/A') ? ` | Serie: ${c.numeroSerie}` : '';
                lineasDesc.push(`• ${cTipo}${cMarcaMod ? ` ${cMarcaMod}` : ''}${cInv}${cSer}`);

                if (c.numeroSerie && c.numeroSerie !== 'S/S' && c.numeroSerie !== 'N/A') {
                  seriesArr.push(`${cTipo}: ${c.numeroSerie}`);
                }
              });
            }

            const desc = `${titulo}\n\n${lineasDesc.join('\n')}`;
            const snFinal = seriesArr.length > 0 ? seriesArr.join('\n') : (i.numeroSerie || 'S/S');
            const kitTag = i.componentes?.length > 0 ? ` [Kit: +${i.componentes.length} componentes]` : '';

            return {
              ...i,
              __formTipo: 'tecnologico',
              label: `[Tecnológico] ${nombreReal} - ${[i.marca, i.modelo].filter(Boolean).join(' ')}${kitTag} (${i.numeroInventario ? `Inv: ${i.numeroInventario}` : ''}${i.numeroInventario && i.numeroSerie ? ' | ' : ''}${i.numeroSerie ? `Serie: ${i.numeroSerie}` : (!i.numeroInventario ? 'Sin Inv / Sin Serie' : '')})`.trim(),
              desc: desc,
              sn: snFinal,
              nombreResguardante: i.responsable || '',
              cargo: i.cargoResponsable || '',
              direccion: i.direccion || i.areaUbicacion || ''
            };
          })];
        } else { debugInfo.push('Tec not ok: ' + JSON.stringify(dataTec)); }

        if (dataExis.ok && dataExis.data) {
          const arrExis = Array.isArray(dataExis.data) ? dataExis.data : (dataExis.data.items || []);
          const exisTi = arrExis.filter(i => i.tipoInventario !== 'semaforos' && (i.categoria === 'herramienta' || i.categoria === 'equipo' || i.categoria === 'accesorio'));
          items = [...items, ...exisTi.map(i => {
            const titulo = (i.nombre || 'HERRAMIENTA / EQUIPO').toUpperCase();
            const detalle = `MARCA ${i.marca || 'S/M'}${i.descripcion ? `, ${i.descripcion}` : ''}`;
            return {
              ...i,
              __formTipo: 'existencia',
              label: `[Existencia] ${i.nombre} - ${i.marca || ''}`,
              desc: `${titulo}\n\n${detalle}`,
              sn: i.numeroSerie || 'S/S',
              nombreResguardante: i.responsable || '',
              cargo: i.cargoResponsable || '',
              direccion: i.areaUbicacion || ''
            };
          })];
        } else { debugInfo.push('Exis not ok: ' + JSON.stringify(dataExis)); }
      } else if (tipoOpcion === 'semaforos') {
        const res = await fetch(`${API_BASE_URL}/api/inventario/controladores?limit=2000`, { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        if (data.ok && data.data) {
          const arr = Array.isArray(data.data) ? data.data : (data.data.items || []);
          items = arr.map(i => {
            const titulo = `CONTROLADOR SEMAFÓRICO MODELO ${i.modelo || 'S/M'}`.toUpperCase();
            const detalle = `CRUCERO: ${i.crucero?.nombre || (i.cruceroId ? `ID ${i.cruceroId}` : 'S/C')}`;
            return {
              ...i,
              __formTipo: 'semaforos',
              label: `[Semáforos] Controlador ${i.modelo} — Crucero: ${i.crucero?.nombre || (i.cruceroId ? `ID ${i.cruceroId}` : 'S/C')}`,
              desc: `${titulo}\n\n${detalle}`,
              sn: 'S/S',
              nombreResguardante: '',
              cargo: '',
              direccion: 'DIRECCIÓN DE OPERACIÓN Y SUPERVISIÓN'
            };
          });
        } else { debugInfo.push('Semaforos not ok: ' + JSON.stringify(data)); }
      }

      setItemsDisponibles(items);
      actualizarPersonasConocidas(resguardos, items);
    } catch (err) {
      console.error('Error al cargar items:', err);
      Swal.fire('Error', 'Fallo al cargar ítems: ' + err.message, 'error');
    }
  };

  const cargarCatalogos = async () => {
    if (!user?.token) return;
    try {
      const token = user.token;
      const [resDir, resCargo] = await Promise.all([
        fetch(`${API_BASE_URL}/api/catalogos/areas`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_BASE_URL}/api/catalogos/cargos`, { headers: { 'Authorization': `Bearer ${token}` } })
      ]);
      const jsonDir = await resDir.json();
      const jsonCargo = await resCargo.json();
      if (jsonDir.ok) setDirecciones(jsonDir.data);
      if (jsonCargo.ok) setCargos(jsonCargo.data);
    } catch (err) {
      console.error('Error al cargar catálogos:', err);
    }
  };

  useEffect(() => {
    cargarResguardos();
    cargarCatalogos();
  }, []);

  useEffect(() => {
    if (modalAbierto) {
      cargarItemsDisponibles(form.tipoOpcion);
    }
  }, [modalAbierto, form.tipoOpcion]);

  // Salir de modales y formularios con la tecla Escape (Esc)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' || e.keyCode === 27) {
        if (document.querySelector('.swal2-container')) return;
        if (resguardoEditando) {
          setResguardoEditando(null);
          return;
        }
        if (modalAbierto) {
          setModalAbierto(false);
          return;
        }
        if (modalSubirPersona) {
          setModalSubirPersona(null);
          return;
        }
        if (modalPdfPersona) {
          setModalPdfPersona(null);
          return;
        }
        if (personaExpedienteClave) {
          setPersonaExpedienteClave(null);
          return;
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [resguardoEditando, modalAbierto, modalSubirPersona, modalPdfPersona, personaExpedienteClave]);

  const formatearFechaInput = (fecha) => {
    if (!fecha) return '';
    const d = new Date(fecha);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const abrirEditarResguardo = (r) => {
    if (!r) return;
    setFormEditar({
      nombreResguardante: r.nombreResguardante || '',
      cargo: r.cargo || '',
      direccion: r.direccion || r.area || '',
      fechaPrestamo: formatearFechaInput(r.fechaPrestamo || r.createdAt),
      descripcionPdf: r.descripcionPdf || '',
      numeroSeriePdf: r.numeroSeriePdf || r.equipoTecnologico?.numeroSerie || r.mobiliario?.numeroSerie || '',
      observaciones: r.observaciones || ''
    });
    setResguardoEditando(r);
  };

  const handleGuardarEdicion = async (e, abrirWordAlGuardar = false) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!resguardoEditando || !user?.token) return;
    if (!formEditar.nombreResguardante.trim()) {
      return Swal.fire('Dato requerido', 'El nombre del resguardante no puede quedar vacío.', 'warning');
    }

    setGuardandoEdicion(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/resguardos/${resguardoEditando.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.token}`
        },
        body: JSON.stringify({
          nombreResguardante: formEditar.nombreResguardante.trim(),
          cargo: formEditar.cargo,
          direccion: formEditar.direccion,
          area: formEditar.direccion,
          fechaPrestamo: formEditar.fechaPrestamo || undefined,
          descripcionPdf: formEditar.descripcionPdf,
          numeroSeriePdf: formEditar.numeroSeriePdf,
          observaciones: formEditar.observaciones
        })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || data.message || 'No se pudo actualizar el resguardo');
      }

      const actualizado = data.data;
      setResguardos(prev => prev.map(item => (item.id === actualizado.id ? actualizado : item)));
      setResguardoEditando(null);
      cargarResguardos();

      if (abrirWordAlGuardar) {
        exportarDocx(actualizado);
      } else {
        Swal.fire({
          icon: 'success',
          title: 'Resguardo actualizado',
          text: actualizado.archivoFirmado
            ? 'Los cambios se guardaron. Recuerda generar el Word actualizado y reemplazar el PDF firmado si corresponde.'
            : 'Los datos del resguardo se actualizaron correctamente.',
          timer: 2600,
          showConfirmButton: false
        });
      }
    } catch (err) {
      Swal.fire('Error', err.message || 'Ocurrió un error al actualizar el resguardo', 'error');
    } finally {
      setGuardandoEdicion(false);
    }
  };

  const abrirNuevoResguardo = (personaPrefill = null, categoriaForzada = null) => {
    const cat = categoriaForzada || categoriaTab;
    const esMob = cat === 'mobiliario';
    const tipoOpc = esMob ? 'mobiliario' : 'ti';
    setForm({
      tipoOpcion: tipoOpc,
      tipoInventario: esMob ? 'mobiliario' : 'tecnologico',
      itemId: '',
      nombreResguardante: personaPrefill?.nombre || '',
      cargo: personaPrefill?.cargo || '',
      direccion: personaPrefill?.direccion || '',
      area: personaPrefill?.direccion || '',
      observaciones: '',
      descripcionPdf: '',
      numeroSeriePdf: ''
    });
    cargarItemsDisponibles(tipoOpc);
    setModalAbierto(true);
  };

  const handleOpcionChange = (e) => {
    const newVal = e.target.value;
    setForm(prev => ({
      ...prev,
      tipoOpcion: newVal,
      itemId: '',
      tipoInventario: '',
      descripcionPdf: '',
      numeroSeriePdf: ''
    }));
    cargarItemsDisponibles(newVal);
  };

  const handleItemChange = (e) => {
    const idVal = e.target.value;
    if (!idVal) {
      setForm(prev => ({
        ...prev,
        itemId: '',
        tipoInventario: '',
        descripcionPdf: '',
        numeroSeriePdf: ''
      }));
      return;
    }

    const id = Number(idVal);
    const item = itemsDisponibles.find(i => i.id === id);
    if (item) {
      setForm(prev => ({
        ...prev,
        itemId: id,
        tipoInventario: item.__formTipo,
        descripcionPdf: item.desc || '',
        numeroSeriePdf: item.sn || 'S/S'
      }));
    }
  };

  const handleNombreResguardanteChange = (valor) => {
    const conocido = personasConocidas.find(p => p.nombre?.toLowerCase().trim() === valor.toLowerCase().trim());
    if (conocido) {
      setForm(prev => ({
        ...prev,
        nombreResguardante: valor,
        cargo: conocido.cargo || prev.cargo,
        direccion: conocido.direccion || prev.direccion,
        area: conocido.direccion || prev.area
      }));
    } else {
      setForm(prev => ({
        ...prev,
        nombreResguardante: valor
      }));
    }
  };

  const handleGuardar = async (e) => {
    e.preventDefault();
    if (!form.itemId) return Swal.fire('Error', 'Seleccione un dispositivo o equipo', 'error');
    if (!form.nombreResguardante.trim()) return Swal.fire('Error', 'El nombre del resguardante es requerido', 'warning');
    if (!user?.token) return;

    try {
      const token = user.token;
      const res = await fetch(`${API_BASE_URL}/api/resguardos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...form,
          nombreResguardante: formatearNombrePorApellido(form.nombreResguardante),
          area: form.direccion || form.area || 'General'
        })
      });
      const data = await res.json();
      if (data.ok) {
        Swal.fire('Guardado', 'Resguardo registrado exitosamente', 'success');
        setModalAbierto(false);
        setForm({
          tipoOpcion: 'mobiliario',
          tipoInventario: 'mobiliario',
          itemId: '',
          nombreResguardante: '',
          cargo: '',
          direccion: '',
          area: '',
          observaciones: '',
          descripcionPdf: '',
          numeroSeriePdf: ''
        });
        cargarItemsDisponibles('mobiliario');
        cargarResguardos();
      } else {
        Swal.fire('Error', data.message || 'Error al guardar', 'error');
      }
    } catch {
      Swal.fire('Error', 'No se pudo registrar el resguardo', 'error');
    }
  };

  const marcarDevuelto = async (id, itemNombre) => {
    const confirm = await Swal.fire({
      title: '¿Regresar a Stock?',
      html: `
        <div style="font-size: 0.95rem; color: #475569; text-align: left; line-height: 1.5;">
          ${itemNombre ? `<p style="margin-bottom: 0.5rem;"><strong>Bien:</strong> ${itemNombre}</p>` : ''}
          <div style="margin-top: 0.5rem; color: #166534; background: #dcfce7; padding: 0.65rem; border-radius: 8px; border: 1px solid #bbf7d0;">
            <svg style="display:inline-block; vertical-align:-2px; margin-right:5px;" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>El equipo regresará <strong>automáticamente a Stock</strong> en el inventario y se liberará su asignación.
          </div>
          <p style="margin-top: 0.65rem; font-size: 0.85rem; color: #64748b;">
            El resguardo cambiará a estado <strong>Devuelto</strong> en el historial.
          </p>
        </div>
      `,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, regresar a Stock',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#166534',
      cancelButtonColor: '#64748b'
    });

    if (confirm.isConfirmed) {
      if (!user?.token) return;
      try {
        const token = user.token;
        const res = await fetch(`${API_BASE_URL}/api/resguardos/${id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ estado: 'Devuelto', fechaDevolucion: new Date() })
        });
        const data = await res.json();
        if (data.ok) {
          Swal.fire({
            icon: 'success',
            title: 'Equipo devuelto a Stock',
            text: 'El equipo ahora está disponible en Stock y el resguardo quedó registrado como devuelto.',
            timer: 2000,
            showConfirmButton: false
          });
          cargarResguardos();
        } else {
          Swal.fire('Error', data.message || 'Ocurrió un problema', 'error');
        }
      } catch (err) {
        Swal.fire('Error', 'Ocurrió un problema: ' + err.message, 'error');
      }
    }
  };

  const getNombreItem = (r) => {
    const limpiar = (txt) => {
      const s = String(txt || '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
      if (!s) return '';
      const cap = s.charAt(0).toUpperCase() + s.slice(1);
      return cap.replace(/\bwi-?fi\b/gi, 'Wi-Fi');
    };
    if (r.tipoInventario === 'mobiliario' && r.mobiliario) {
      return [limpiar(r.mobiliario.bien), r.mobiliario.numeroInventario].filter(Boolean).join(' - ');
    }
    if (r.tipoInventario === 'tecnologico' && r.equipoTecnologico) {
      const eq = r.equipoTecnologico;
      const esOtro = (eq.tipo || '').toLowerCase() === 'otro';
      const det = eq.detalles;
      const nombreReal = esOtro
        ? ((typeof det === 'object' && det) ? (det.nombre || det.nombreEquipo || det.especificarTipo || '') : '') || eq.modelo || 'Equipo Especial'
        : eq.tipo;
      return [limpiar(nombreReal), eq.numeroInventario || eq.marca || eq.modelo].filter(Boolean).join(' - ');
    }
    if (r.tipoInventario === 'existencia' && r.existencia) {
      return [limpiar(r.existencia.nombre), r.existencia.marca].filter(Boolean).join(' - ');
    }
    if (r.tipoInventario === 'semaforos' && r.controladorSemaforo) {
      return `Controlador ${r.controladorSemaforo.modelo || ''}`.trim();
    }
    return 'Desconocido';
  };

  const tokenUrl = user?.token ? encodeURIComponent(user.token) : '';
  const urlFirmado = (r) => `${API_BASE_URL}/api/resguardos/${r.id}/firmado?token=${tokenUrl}&v=${r.fechaFirmado ? new Date(r.fechaFirmado).getTime() : 0}`;

  const esPdf = (r) => {
    return (
      r?.archivoFirmadoMime === 'application/pdf' ||
      (r?.archivoFirmado && r.archivoFirmado.toLowerCase().endsWith('.pdf'))
    );
  };

  const elegirArchivoFirmado = (ids) => {
    resguardoSubirRef.current = Array.isArray(ids) ? ids : [ids];
    inputFirmadoRef.current?.click();
  };

  const elegirArchivoFirmadoPersona = (persona) => {
    const activos = persona?.activos || [];
    if (activos.length === 0) return;

    if (activos.length === 1) {
      elegirArchivoFirmado(activos[0].id);
      return;
    }

    setDestinoSubirPdf('__ALL__');
    setModalSubirPersona(persona);
  };

  const confirmarSubirDesdeModal = () => {
    if (!modalSubirPersona) return;
    const activos = modalSubirPersona.activos || [];
    const ids = destinoSubirPdf === '__ALL__'
      ? activos.map(r => r.id)
      : [Number(destinoSubirPdf)];
    setModalSubirPersona(null);
    elegirArchivoFirmado(ids);
  };

  const subirFirmado = async (e) => {
    const archivo = e.target.files?.[0];
    const idsRaw = resguardoSubirRef.current;
    const ids = Array.isArray(idsRaw) ? idsRaw : (idsRaw ? [idsRaw] : []);
    e.target.value = '';
    if (!archivo || ids.length === 0) return;

    const esPdfFile = archivo.type === 'application/pdf' || archivo.name.toLowerCase().endsWith('.pdf');
    if (!esPdfFile) {
      return Swal.fire('Solo formato PDF', 'Por favor sube el resguardo firmado en formato PDF (.pdf).', 'warning');
    }
    if (archivo.size > 25 * 1024 * 1024) {
      return Swal.fire('Archivo muy pesado', 'El tamaño máximo permitido es de 25 MB.', 'warning');
    }

    setSubiendoId(ids[0]);
    try {
      const actualizados = new Map();
      if (ids.length > 1) {
        // Subir 1 solo archivo PDF consolidado y enlazarlo a todos los folios sin duplicar en disco
        const fd = new FormData();
        fd.append('archivo', archivo);
        fd.append('ids', JSON.stringify(ids));
        const res = await fetch(`${API_BASE_URL}/api/resguardos/firmado-lote`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${user.token}` },
          body: fd
        });
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error(json.error || 'No se pudo subir el archivo PDF consolidado');
        (json.data || []).forEach(item => actualizados.set(item.id, item));
      } else {
        const fd = new FormData();
        fd.append('archivo', archivo);
        const res = await fetch(`${API_BASE_URL}/api/resguardos/${ids[0]}/firmado`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${user.token}` },
          body: fd
        });
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error(json.error || 'No se pudo subir el archivo PDF');
        actualizados.set(ids[0], json.data);
      }
      setResguardos(prev => prev.map(r => (actualizados.has(r.id) ? { ...r, ...actualizados.get(r.id) } : r)));
      Swal.fire({
        icon: 'success',
        title: ids.length > 1 ? `PDF consolidado guardado (${ids.length} bienes)` : 'PDF firmado guardado',
        timer: 1600,
        showConfirmButton: false
      });
    } catch (err) {
      Swal.fire('Error', err.message || 'No se pudo subir el archivo', 'error');
    } finally {
      setSubiendoId(null);
    }
  };

  // Agrupa los resguardos firmados por archivo PDF real (y agrupa también lotes consolidados previos subidos en el mismo instante)
  const agruparPdfsFirmados = (listaActivos = []) => {
    const firmados = (listaActivos || []).filter(r => !!r.archivoFirmado);
    if (firmados.length === 0) return [];

    // 1) Agrupar por mismo nombre de archivo físico
    const porArchivo = new Map();
    firmados.forEach((r) => {
      const key = String(r.archivoFirmado).trim();
      if (!porArchivo.has(key)) porArchivo.set(key, []);
      porArchivo.get(key).push(r);
    });

    const grupos = [];
    const sueltos = [];
    porArchivo.forEach((lista) => {
      if (lista.length > 1) {
        grupos.push(lista);
      } else {
        sueltos.push(lista[0]);
      }
    });

    // 2) Compatibilidad con lotes consolidados subidos antes de este cambio (mismo instante <= 6 seg entre consecutivos)
    if (sueltos.length > 1) {
      const ordenados = [...sueltos].sort((a, b) => {
        const ta = a.fechaFirmado ? new Date(a.fechaFirmado).getTime() : 0;
        const tb = b.fechaFirmado ? new Date(b.fechaFirmado).getTime() : 0;
        return ta - tb;
      });
      let bloque = [ordenados[0]];
      for (let i = 1; i < ordenados.length; i++) {
        const prevT = ordenados[i - 1].fechaFirmado ? new Date(ordenados[i - 1].fechaFirmado).getTime() : 0;
        const currT = ordenados[i].fechaFirmado ? new Date(ordenados[i].fechaFirmado).getTime() : 0;
        if (prevT > 0 && currT > 0 && Math.abs(currT - prevT) <= 6000) {
          bloque.push(ordenados[i]);
        } else {
          grupos.push(bloque);
          bloque = [ordenados[i]];
        }
      }
      grupos.push(bloque);
    } else if (sueltos.length === 1) {
      grupos.push(sueltos);
    }

    return grupos
      .map((lista) => {
        const ordenadosDesc = [...lista].sort((a, b) => (b.id || 0) - (a.id || 0));
        const fechaMax = ordenadosDesc.reduce((max, r) => {
          const t = r.fechaFirmado ? new Date(r.fechaFirmado).getTime() : 0;
          return t > max ? t : max;
        }, 0);
        return {
          key: ordenadosDesc.map(r => r.id).join('-'),
          representante: ordenadosDesc[0],
          resguardos: ordenadosDesc,
          esConsolidado: ordenadosDesc.length > 1,
          fechaFirmado: fechaMax ? new Date(fechaMax) : null
        };
      })
      .sort((a, b) => {
        const ta = a.fechaFirmado ? a.fechaFirmado.getTime() : 0;
        const tb = b.fechaFirmado ? b.fechaFirmado.getTime() : 0;
        return tb - ta;
      });
  };

  const eliminarFirmadoGrupo = async (grupo) => {
    if (!grupo?.resguardos?.length) return;
    if (!grupo.esConsolidado) {
      return eliminarFirmado(grupo.representante);
    }

    const { isConfirmed } = await Swal.fire({
      title: `¿Eliminar el PDF consolidado (${grupo.resguardos.length} bienes)?`,
      text: 'Se retirará este archivo PDF de todos los bienes incluidos para que puedas volver a subirlo.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc2626'
    });
    if (!isConfirmed) return;

    try {
      const ids = grupo.resguardos.map(r => r.id);
      const res = await fetch(`${API_BASE_URL}/api/resguardos/firmado-lote/eliminar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`
        },
        body: JSON.stringify({ ids })
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'No se pudo eliminar el PDF consolidado');
      const actualizados = new Map((json.data || []).map(x => [x.id, x]));
      setResguardos(prev => prev.map(x => (actualizados.has(x.id) ? { ...x, ...actualizados.get(x.id) } : x)));
      Swal.fire({
        title: 'PDF consolidado eliminado',
        text: 'El documento firmado ha sido retirado correctamente.',
        icon: 'success',
        timer: 1600,
        showConfirmButton: false
      });
    } catch (err) {
      Swal.fire('Error', err.message || 'No se pudo eliminar el PDF', 'error');
    }
  };

  const eliminarFirmado = async (r) => {
    const { isConfirmed } = await Swal.fire({
      title: '¿Eliminar el PDF firmado?',
      text: 'Se retirará el archivo actual para que puedas volver a subir el documento correcto.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc2626'
    });
    if (!isConfirmed) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/resguardos/${r.id}/firmado`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${user.token}` }
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'No se pudo eliminar el PDF firmado');
      setResguardos(prev => prev.map(x => (x.id === r.id ? { ...x, ...json.data } : x)));
      Swal.fire({
        title: 'PDF eliminado',
        text: 'El documento firmado ha sido retirado correctamente.',
        icon: 'success',
        timer: 1600,
        showConfirmButton: false
      });
    } catch (err) {
      Swal.fire('Error', err.message || 'No se pudo eliminar el PDF', 'error');
    }
  };

  const visualizarFirmado = async (r, grupoOpcional = null) => {
    if (!r.archivoFirmado) return;
    const url = `${API_BASE_URL}/api/resguardos/${r.id}/firmado?token=${tokenUrl}&v=${r.fechaFirmado ? new Date(r.fechaFirmado).getTime() : 0}`;
    const nombreLimpio = (r.nombreResguardante || 'firmado').replace(/\s+/g, '_');
    const esCons = Boolean(grupoOpcional?.esConsolidado);
    const tituloVisor = esCons
      ? `Resguardo Consolidado (${grupoOpcional.resguardos.length} bienes) — ${formatearNombrePorApellido(r.nombreResguardante || '')}`
      : `Resguardo Firmado — ${formatearNombrePorApellido(r.nombreResguardante || '') || `#${String(r.id || 0).padStart(4, '0')}`}`;

    try {
      const res = await fetch(url, {
        headers: user?.token ? { Authorization: `Bearer ${user.token}` } : {}
      });
      if (!res.ok) throw new Error('Error al obtener el archivo');
      const blob = await res.blob();
      abrirVistaPreviaPdfBlob(
        blob,
        `Resguardo_Firmado_${nombreLimpio}.pdf`,
        tituloVisor,
        {
          onEliminar: () => (grupoOpcional ? eliminarFirmadoGrupo(grupoOpcional) : eliminarFirmado(r))
        }
      );
    } catch (e) {
      window.open(url, '_blank');
    }
  };

  // Al hacer clic en el icono PDF de una persona: si tiene 1 solo PDF (individual o consolidado),
  // abre directamente la vista previa sin mostrar el modal intermedio; solo abre lista si tiene 2+ PDFs distintos.
  const abrirPdfDePersona = (persona) => {
    const grupos = agruparPdfsFirmados(persona?.activos || []);
    if (grupos.length === 1) {
      visualizarFirmado(grupos[0].representante, grupos[0]);
      return;
    }
    setModalPdfPersona(persona);
  };

  const descargarFirmado = async (r) => {
    if (!r.archivoFirmado) return;
    const nombre = (r.nombreResguardante || 'firmado').replace(/\s+/g, '_');
    const url = `${API_BASE_URL}/api/resguardos/${r.id}/firmado?token=${tokenUrl}&download=1&v=${r.fechaFirmado ? new Date(r.fechaFirmado).getTime() : 0}`;

    try {
      const res = await fetch(url, {
        headers: user?.token ? { Authorization: `Bearer ${user.token}` } : {}
      });
      if (!res.ok) throw new Error('Error al obtener el archivo');
      const blob = await res.blob();
      const pdfBlob = new Blob([blob], { type: 'application/pdf' });
      const blobUrl = window.URL.createObjectURL(pdfBlob);

      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `Resguardo_Firmado_${nombre}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);
    } catch (e) {
      const a = document.createElement('a');
      a.href = url;
      a.download = `Resguardo_Firmado_${nombre}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const exportarDocx = async (resguardo) => {
    try {
      Swal.fire({
        title: 'Generando Word...',
        text: 'Por favor espere un momento.',
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
      });
      await generarResguardoDocx(resguardo);
      Swal.close();
    } catch (err) {
      console.error('Error al generar Word:', err);
      Swal.fire('Error Word', err.message || 'Error al exportar a Word', 'error');
    }
  };

  const exportarDocxConsolidado = async (persona, listaActivos) => {
    if (!listaActivos || listaActivos.length === 0) {
      return Swal.fire('Sin bienes activos', 'Esta persona no tiene bienes activos asignados para generar el Word.', 'info');
    }
    try {
      Swal.fire({
        title: 'Generando Resguardo Consolidado...',
        text: `Compilando ${listaActivos.length} ${listaActivos.length === 1 ? 'bien' : 'bienes'} en formato oficial SITMAH...`,
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
      });
      await generarResguardoConsolidadoDocx(persona, listaActivos);
      Swal.close();
    } catch (err) {
      console.error('Error al generar Word consolidado:', err);
      Swal.fire('Error Word', err.message || 'Error al exportar Word consolidado', 'error');
    }
  };

  // Directorio unificado de todo el personal SITMAH separado en Tecnológicos y Mobiliario
  const directorioPersonal = useMemo(() => {
    const mapa = new Map();

    (PERSONAL_SITMAH || []).forEach((emp) => {
      const clave = normalizarClavePersona(emp.nombre);
      if (!clave || mapa.has(clave)) return;
      mapa.set(clave, {
        clave,
        nombre: formatearNombrePorApellido(emp.nombre || ''),
        cargo: emp.cargo || '',
        direccion: emp.direccion || '',
        areaFuncional: emp.areaFuncional || '',
        enCatalogo: true,
        resguardos: []
      });
    });

    (resguardos || []).forEach((r) => {
      const nombre = (r.nombreResguardante || '').trim().replace(/\s+/g, ' ');
      const clave = normalizarClavePersona(nombre || 'sin asignar');
      if (!clave) return;
      if (!mapa.has(clave)) {
        mapa.set(clave, {
          clave,
          nombre: nombre ? formatearNombrePorApellido(nombre) : 'SIN ASIGNAR',
          cargo: r.cargo || '',
          direccion: r.direccion || r.area || '',
          areaFuncional: '',
          enCatalogo: false,
          resguardos: []
        });
      }
      const entry = mapa.get(clave);
      entry.resguardos.push(r);
      if (!entry.cargo && r.cargo) entry.cargo = r.cargo;
      if (!entry.direccion && (r.direccion || r.area)) entry.direccion = r.direccion || r.area;
    });

    return Array.from(mapa.values())
      .map((p) => {
        const resTec = p.resguardos.filter(r => r.tipoInventario !== 'mobiliario');
        const resMob = p.resguardos.filter(r => r.tipoInventario === 'mobiliario');

        const activosTec = resTec.filter(r => (r.estado || 'Activo') === 'Activo');
        const devueltosTec = resTec.filter(r => r.estado === 'Devuelto');
        const activosMob = resMob.filter(r => (r.estado || 'Activo') === 'Activo');
        const devueltosMob = resMob.filter(r => r.estado === 'Devuelto');

        const activos = categoriaTab === 'mobiliario' ? activosMob : activosTec;
        const devueltos = categoriaTab === 'mobiliario' ? devueltosMob : devueltosTec;
        const resguardosCat = categoriaTab === 'mobiliario' ? resMob : resTec;

        const firmados = activos.filter(r => !!r.archivoFirmado).length;
        const sinFirma = activos.length - firmados;
        const perifericosVinculados = activos.reduce(
          (acc, r) => acc + ((r.equipoTecnologico?.componentes || []).filter(c => !['baja', 'desincorporado'].includes(String(c.estatus || '').toLowerCase())).length),
          0
        );

        return {
          ...p,
          resguardosCat,
          activos,
          devueltos,
          activosTec,
          devueltosTec,
          activosMob,
          devueltosMob,
          firmados,
          sinFirma,
          perifericosVinculados
        };
      })
      .sort((a, b) => {
        if (b.activos.length !== a.activos.length) return b.activos.length - a.activos.length;
        return a.nombre.localeCompare(b.nombre, 'es');
      });
  }, [resguardos, categoriaTab]);

  const coincideBusquedaEnResguardo = (r, term, termCompacto) => {
    if (!term) return false;
    const partes = [
      getNombreItem(r),
      String(r.id || '').padStart(4, '0'),
      r.numeroSeriePdf,
      r.descripcionPdf,
      r.mobiliario?.numeroInventario,
      r.mobiliario?.numeroSerie,
      r.mobiliario?.marca,
      r.mobiliario?.modelo,
      r.equipoTecnologico?.numeroInventario,
      r.equipoTecnologico?.numeroSerie,
      r.equipoTecnologico?.marca,
      r.equipoTecnologico?.modelo,
      r.equipoTecnologico?.areaUbicacion,
      r.existencia?.numeroInventario,
      r.existencia?.numeroSerie
    ];

    // Incluir detalles JSON del equipo (series de monitor/teclado/mouse/regulador, MAC, etc.)
    const det = r.equipoTecnologico?.detalles;
    if (det && typeof det === 'object') {
      Object.values(det).forEach(v => {
        if (v !== null && v !== undefined && typeof v !== 'object') partes.push(String(v));
      });
    }

    // Incluir periféricos/componentes vinculados dentro del Kit de Cómputo
    const comps = r.equipoTecnologico?.componentes || [];
    comps.forEach(c => {
      partes.push(c.tipo, c.marca, c.modelo, c.numeroInventario, c.numeroSerie);
      if (c.detalles && typeof c.detalles === 'object') {
        Object.values(c.detalles).forEach(v => {
          if (v !== null && v !== undefined && typeof v !== 'object') partes.push(String(v));
        });
      }
    });

    const texto = partes.filter(Boolean).join(' ').toLowerCase();
    if (texto.includes(term)) return true;
    if (termCompacto && termCompacto.length >= 3) {
      const textoCompacto = texto.replace(/[\s\-_]/g, '');
      if (textoCompacto.includes(termCompacto)) return true;
    }
    return false;
  };

  const personalFiltrado = useMemo(() => {
    const term = busqueda.toLowerCase().trim();
    const termCompacto = term.replace(/[\s\-_]/g, '');
    const palabrasTerm = normalizarTextoPersona(busqueda).split(' ').filter(Boolean);

    return directorioPersonal.filter((p) => {
      if (filtroPersonal === 'con_bienes' && p.activos.length === 0) return false;
      if (filtroPersonal === 'firmados' && !(p.activos.length > 0 && p.sinFirma === 0)) return false;
      if (filtroPersonal === 'pendientes' && p.sinFirma === 0) return false;

      if (!term) return true;

      const textoPersona = normalizarTextoPersona(`${p.nombre} ${p.cargo} ${p.direccion} ${p.areaFuncional}`);
      if (palabrasTerm.length > 0 && palabrasTerm.every(w => textoPersona.includes(w))) {
        return true;
      }

      return p.resguardosCat.some((r) => coincideBusquedaEnResguardo(r, term, termCompacto));
    });
  }, [directorioPersonal, filtroPersonal, busqueda]);

  const personaExpediente = useMemo(() => {
    if (!personaExpedienteClave) return null;
    return directorioPersonal.find(p => p.clave === personaExpedienteClave) || null;
  }, [directorioPersonal, personaExpedienteClave]);

  const modalPdfPersonaActual = useMemo(() => {
    if (!modalPdfPersona) return null;
    return directorioPersonal.find(p => p.clave === modalPdfPersona.clave) || modalPdfPersona;
  }, [directorioPersonal, modalPdfPersona]);

  const gruposPdfModal = useMemo(() => {
    if (!modalPdfPersonaActual) return [];
    return agruparPdfsFirmados(modalPdfPersonaActual.activos || []);
  }, [modalPdfPersonaActual]);

  const conteosCategoria = useMemo(() => {
    const activos = (resguardos || []).filter(r => (r.estado || 'Activo') === 'Activo');
    const tecnologicos = activos.filter(r => r.tipoInventario !== 'mobiliario').length;
    const mobiliario = activos.filter(r => r.tipoInventario === 'mobiliario').length;
    return { tecnologicos, mobiliario };
  }, [resguardos]);

  return (
    <main style={{ padding: '2.25rem 2.5rem', flex: 1, backgroundColor: '#f8fafc', overflowY: 'auto', minHeight: '800px', boxSizing: 'border-box' }}>
      <input ref={inputFirmadoRef} type="file" accept="application/pdf,.pdf" onChange={subirFirmado} style={{ display: 'none' }} />

      {/* Encabezado limpio y sencillo */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: '#691B31', margin: 0, display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <FaClipboardCheck /> Resguardos
          </h1>
          <p style={{ color: '#6F7271', margin: '0.4rem 0 0', fontSize: '0.98rem' }}>
            Gestión de préstamos y asignaciones de dispositivos y mobiliario con exportación de documentos oficiales.
          </p>
        </div>
        <button
          type="button"
          onClick={() => abrirNuevoResguardo()}
          style={{
            display: 'flex', alignItems: 'center', gap: '0.5rem',
            backgroundColor: '#BC955B', color: 'white',
            border: 'none', padding: '0.75rem 1.45rem', borderRadius: '8px', fontWeight: '600', cursor: 'pointer',
            boxShadow: '0 4px 6px rgba(188,149,91,0.25)', transition: 'all 0.2s', fontSize: '0.95rem', whiteSpace: 'nowrap'
          }}
          onMouseOver={e => e.currentTarget.style.transform = 'translateY(-1px)'}
          onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}
        >
          <FaPlus /> Nuevo Resguardo
        </button>
      </div>

      {/* Pestañas de categoría estilo barra inferior */}
      <div style={{ display: 'flex', gap: '0.25rem', borderBottom: '2px solid #e2e8f0', marginBottom: '1.25rem' }}>
        <button
          type="button"
          onClick={() => setCategoriaTab('tecnologico')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.65rem 1.2rem',
            background: 'none',
            border: 'none',
            borderBottom: categoriaTab === 'tecnologico' ? '3px solid #691B31' : '3px solid transparent',
            marginBottom: '-2px',
            fontSize: '0.92rem',
            fontWeight: categoriaTab === 'tecnologico' ? '700' : '600',
            color: categoriaTab === 'tecnologico' ? '#691B31' : '#64748b',
            cursor: 'pointer',
            outline: 'none'
          }}
        >
          <FaDesktop size={14} /> Tecnológicos ({conteosCategoria.tecnologicos})
        </button>
        <button
          type="button"
          onClick={() => setCategoriaTab('mobiliario')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.65rem 1.2rem',
            background: 'none',
            border: 'none',
            borderBottom: categoriaTab === 'mobiliario' ? '3px solid #691B31' : '3px solid transparent',
            marginBottom: '-2px',
            fontSize: '0.92rem',
            fontWeight: categoriaTab === 'mobiliario' ? '700' : '600',
            color: categoriaTab === 'mobiliario' ? '#691B31' : '#64748b',
            cursor: 'pointer',
            outline: 'none'
          }}
        >
          <FaCouch size={14} /> Mobiliario ({conteosCategoria.mobiliario})
        </button>
      </div>

      {/* Buscador y filtros sencillos (igual a tu diseño) */}
      <div style={{ display: 'flex', gap: '0.85rem', marginBottom: '1.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="text"
          placeholder={
            categoriaTab === 'mobiliario'
              ? 'Buscar en todos los campos (personal, mueble, inventario, serie, cargo, dirección)...'
              : 'Buscar en todos los campos (personal, equipo, inventario, serie, cargo, dirección)...'
          }
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
          style={{ padding: '0.75rem 1.15rem', border: '1px solid #CBD5E1', borderRadius: '8px', flex: 1, minWidth: '280px', fontSize: '0.94rem', boxShadow: '0 1px 2px rgba(0,0,0,0.04)', backgroundColor: 'white', outlineColor: '#691B31' }}
        />

        <div style={{ display: 'flex', gap: '0.3rem', backgroundColor: 'white', padding: '0.32rem', borderRadius: '8px', border: '1px solid #CBD5E1', boxShadow: '0 1px 2px rgba(0,0,0,0.04)', flexWrap: 'wrap' }}>
          {[
            ['todos', 'Todos'],
            ['con_bienes', 'Con bienes'],
            ['firmados', 'Con firma'],
            ['pendientes', 'Sin firma']
          ].map(([valor, etiqueta]) => (
            <button
              key={valor}
              type="button"
              onClick={() => setFiltroPersonal(valor)}
              style={{
                padding: '0.45rem 0.95rem',
                borderRadius: '6px',
                fontSize: '0.84rem',
                fontWeight: '600',
                cursor: 'pointer',
                border: 'none',
                whiteSpace: 'nowrap',
                backgroundColor: filtroPersonal === valor ? '#691B31' : 'transparent',
                color: filtroPersonal === valor ? 'white' : '#64748B',
                transition: 'all 0.15s'
              }}
            >
              {etiqueta}
            </button>
          ))}
        </div>
      </div>

      {/* Tabla limpia del personal filtrada por Tecnológicos o Mobiliario */}
      <div style={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 10px -2px rgba(0,0,0,0.06)', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '880px' }}>
          <thead style={{ backgroundColor: '#f1f5f9', color: '#475569', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            <tr>
              <th style={{ padding: '1rem 1.25rem' }}>Personal / Resguardante</th>
              <th style={{ padding: '1rem 1rem' }}>Dirección</th>
              <th style={{ padding: '1rem 1rem', whiteSpace: 'nowrap' }}>
                {categoriaTab === 'mobiliario' ? 'Mobiliario a su Resguardo' : 'Equipos Tecnológicos'}
              </th>
              <th style={{ padding: '1rem 1rem', textAlign: 'center', whiteSpace: 'nowrap' }}>Resguardo</th>
              <th style={{ padding: '1rem 1.25rem', textAlign: 'right', whiteSpace: 'nowrap' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr><td colSpan="5" style={{ textAlign: 'center', padding: '3rem', color: '#64748b', fontSize: '0.95rem' }}>Cargando personal y resguardos...</td></tr>
            ) : personalFiltrado.length === 0 ? (
              <tr>
                <td colSpan="5" style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.95rem' }}>
                  No se encontró personal que coincida con la búsqueda o filtro.
                </td>
              </tr>
            ) : (
              personalFiltrado.map((p) => {
                const tieneBienes = p.activos.length > 0;
                const todoFirmado = tieneBienes && p.sinFirma === 0;
                const areaLimpia = formatearAreaCorta(p.areaFuncional);

                return (
                  <tr
                    key={p.clave}
                    onClick={() => setPersonaExpedienteClave(p.clave)}
                    style={{ borderBottom: '1px solid #f1f5f9', cursor: 'pointer', transition: 'background-color 0.15s' }}
                    onMouseOver={e => { e.currentTarget.style.backgroundColor = '#f8fafc'; }}
                    onMouseOut={e => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                  >
                    <td style={{ padding: '0.95rem 1.25rem' }}>
                      <div style={{ fontWeight: '700', color: '#1e293b', fontSize: '0.93rem' }}>
                        {p.nombre}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.15rem' }}>
                        <span>{p.cargo || 'Sin cargo especificado'}</span>
                        {areaLimpia && areaLimpia.toLowerCase() !== (p.cargo || '').toLowerCase() && (
                          <span style={{ color: '#94a3b8' }}> · {areaLimpia}</span>
                        )}
                      </div>
                    </td>

                    <td style={{ padding: '0.95rem 1rem', color: '#334155', fontSize: '0.86rem', maxWidth: '240px' }}>
                      {p.direccion && p.direccion !== 'S/N' ? p.direccion : <span style={{ color: '#94a3b8' }}>—</span>}
                    </td>

                    <td style={{ padding: '0.95rem 1rem', whiteSpace: 'nowrap' }}>
                      {tieneBienes ? (
                        <div>
                          <span
                            title={p.perifericosVinculados > 0 ? `Incluye ${p.perifericosVinculados} periférico(s) vinculado(s) dentro de sus kits` : undefined}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                              padding: '0.26rem 0.72rem',
                              borderRadius: '9999px',
                              fontSize: '0.8rem',
                              fontWeight: '700',
                              whiteSpace: 'nowrap',
                              backgroundColor: categoriaTab === 'mobiliario' ? '#e0f2fe' : '#e0e7ff',
                              color: categoriaTab === 'mobiliario' ? '#0369a1' : '#4338ca'
                            }}
                          >
                            {categoriaTab === 'mobiliario' ? <FaCouch size={12} /> : <FaDesktop size={12} />}
                            {p.activos.length} {p.activos.length === 1 ? (categoriaTab === 'mobiliario' ? 'mueble' : 'equipo') : (categoriaTab === 'mobiliario' ? 'muebles' : 'equipos')}
                          </span>
                          {categoriaTab !== 'mobiliario' && p.perifericosVinculados > 0 && (
                            <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.2rem', paddingLeft: '0.25rem' }}>
                              +{p.perifericosVinculados} periférico{p.perifericosVinculados === 1 ? '' : 's'} en kit
                            </div>
                          )}
                        </div>
                      ) : (
                        <span style={{ fontSize: '0.83rem', color: '#94a3b8' }}>
                          {categoriaTab === 'mobiliario' ? 'Sin mobiliario' : 'Sin equipos'}
                        </span>
                      )}
                    </td>

                    <td style={{ padding: '0.95rem 1rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                      {tieneBienes ? (
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.25rem 0.72rem',
                          borderRadius: '9999px',
                          fontSize: '0.79rem',
                          fontWeight: '700',
                          whiteSpace: 'nowrap',
                          backgroundColor: todoFirmado ? '#dcfce7' : '#fef3c7',
                          color: todoFirmado ? '#166534' : '#92400e'
                        }}>
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', flexShrink: 0, backgroundColor: todoFirmado ? '#16a34a' : '#d97706' }} />
                          {p.firmados}/{p.activos.length} firmados
                        </span>
                      ) : (
                        <span style={{ color: '#cbd5e1', fontSize: '0.85rem' }}>—</span>
                      )}
                    </td>

                    <td style={{ padding: '0.95rem 1.25rem', textAlign: 'right', whiteSpace: 'nowrap' }} onClick={e => e.stopPropagation()}>
                      <div style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center', justifyContent: 'flex-end' }}>
                        {/* 1. Expediente */}
                        <button
                          type="button"
                          onClick={() => setPersonaExpedienteClave(p.clave)}
                          title="Abrir expediente de resguardos"
                          style={{
                            backgroundColor: '#e0e7ff',
                            border: 'none',
                            outline: 'none',
                            color: '#4338ca',
                            cursor: 'pointer',
                            padding: '0.5rem',
                            borderRadius: '6px',
                            transition: 'background-color 0.2s',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                          onMouseOver={e => { e.currentTarget.style.backgroundColor = '#c7d2fe'; }}
                          onMouseOut={e => { e.currentTarget.style.backgroundColor = '#e0e7ff'; }}
                        >
                          <FaFolderOpen size={16} />
                        </button>

                        {/* 2. PDF firmado (solo aparece cuando ya tiene al menos 1 resguardo firmado) */}
                        {p.firmados > 0 && (
                          <button
                            type="button"
                            onClick={() => abrirPdfDePersona(p)}
                            title="Ver o descargar resguardo firmado (PDF)"
                            style={{
                              backgroundColor: '#fee2e2',
                              border: 'none',
                              outline: 'none',
                              color: '#dc2626',
                              cursor: 'pointer',
                              padding: '0.5rem',
                              borderRadius: '6px',
                              transition: 'background-color 0.2s',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}
                            onMouseOver={e => { e.currentTarget.style.backgroundColor = '#fecaca'; }}
                            onMouseOut={e => { e.currentTarget.style.backgroundColor = '#fee2e2'; }}
                          >
                            <FaFilePdf size={16} />
                          </button>
                        )}

                        {/* 3. Subir resguardo ya firmado (PDF) — solo si tiene bienes activos */}
                        {tieneBienes && (
                          <button
                            type="button"
                            disabled={p.activos.some(r => subiendoId === r.id)}
                            onClick={() => elegirArchivoFirmadoPersona(p)}
                            title="Subir resguardo ya firmado (PDF)"
                            style={{
                              backgroundColor: '#fef3c7',
                              border: 'none',
                              outline: 'none',
                              color: '#d97706',
                              cursor: p.activos.some(r => subiendoId === r.id) ? 'wait' : 'pointer',
                              padding: '0.5rem',
                              borderRadius: '6px',
                              transition: 'background-color 0.2s',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}
                            onMouseOver={e => { e.currentTarget.style.backgroundColor = '#fde68a'; }}
                            onMouseOut={e => { e.currentTarget.style.backgroundColor = '#fef3c7'; }}
                          >
                            <FaUpload size={16} />
                          </button>
                        )}

                        {/* 4. Crear nuevo resguardo (+) */}
                        <button
                          type="button"
                          onClick={() => abrirNuevoResguardo(p)}
                          title={`Crear nuevo resguardo (${categoriaTab === 'mobiliario' ? 'Mobiliario' : 'Tecnológico'})`}
                          style={{
                            backgroundColor: '#dcfce7',
                            border: 'none',
                            outline: 'none',
                            color: '#16a34a',
                            cursor: 'pointer',
                            padding: '0.5rem',
                            borderRadius: '6px',
                            transition: 'background-color 0.2s',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                          onMouseOver={e => { e.currentTarget.style.backgroundColor = '#bbf7d0'; }}
                          onMouseOut={e => { e.currentTarget.style.backgroundColor = '#dcfce7'; }}
                        >
                          <FaPlus size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.25rem', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
          <span style={{ fontSize: '0.88rem', color: '#64748b', fontWeight: '500' }}>
            Mostrando {personalFiltrado.length} de {directorioPersonal.length}
          </span>
        </div>
      </div>

      {/* Modal Expediente por Persona (estilo tabla nativa del sistema) */}
      {personaExpediente && (
        <div
          onClick={() => setPersonaExpedienteClave(null)}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1.25rem' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ backgroundColor: 'white', borderRadius: '14px', width: '96%', maxWidth: '1040px', maxHeight: '88vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15)' }}
          >
            {/* Header limpio igual a los modales del sistema */}
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '700', color: '#1e293b' }}>
                  {personaExpediente.nombre}
                </h2>
                <div style={{ marginTop: '0.2rem', fontSize: '0.84rem', color: '#64748b' }}>
                  {[personaExpediente.cargo, personaExpediente.direccion].filter(v => v && v !== 'S/N').join(' — ') || 'Sin adscripción registrada'}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPersonaExpedienteClave(null)}
                style={{ background: '#f1f5f9', border: 'none', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b', outline: 'none' }}
                title="Cerrar"
              >
                <FaTimes size={13} />
              </button>
            </div>

            {/* Pestañas y acciones principales */}
            <div style={{ padding: '0.85rem 1.5rem', backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div style={{ display: 'inline-flex', backgroundColor: 'white', padding: '0.25rem', borderRadius: '8px', border: '1px solid #cbd5e1', gap: '0.2rem' }}>
                <button
                  type="button"
                  onClick={() => setCategoriaTab('tecnologico')}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
                    padding: '0.4rem 0.85rem', borderRadius: '6px', border: 'none',
                    fontSize: '0.82rem', fontWeight: '600', cursor: 'pointer', whiteSpace: 'nowrap', outline: 'none',
                    backgroundColor: categoriaTab === 'tecnologico' ? '#691B31' : 'transparent',
                    color: categoriaTab === 'tecnologico' ? 'white' : '#64748b'
                  }}
                >
                  <FaDesktop size={12} /> Tecnológicos ({personaExpediente.activosTec.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCategoriaTab('mobiliario')}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
                    padding: '0.4rem 0.85rem', borderRadius: '6px', border: 'none',
                    fontSize: '0.82rem', fontWeight: '600', cursor: 'pointer', whiteSpace: 'nowrap', outline: 'none',
                    backgroundColor: categoriaTab === 'mobiliario' ? '#691B31' : 'transparent',
                    color: categoriaTab === 'mobiliario' ? 'white' : '#64748b'
                  }}
                >
                  <FaCouch size={12} /> Mobiliario ({personaExpediente.activosMob.length})
                </button>
              </div>

              <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={personaExpediente.activos.length === 0}
                  onClick={() => exportarDocxConsolidado(personaExpediente, personaExpediente.activos)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.52rem 1rem',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: personaExpediente.activos.length > 0 ? '#691B31' : '#e2e8f0',
                    color: personaExpediente.activos.length > 0 ? 'white' : '#94a3b8',
                    fontSize: '0.84rem',
                    fontWeight: '600',
                    cursor: personaExpediente.activos.length > 0 ? 'pointer' : 'not-allowed',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <FaFileWord size={14} /> Word Consolidado ({personaExpediente.activos.length})
                </button>
                <button
                  type="button"
                  onClick={() => abrirNuevoResguardo(personaExpediente, categoriaTab)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.52rem 1rem',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#BC955B',
                    color: 'white',
                    fontSize: '0.84rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <FaPlus size={12} /> Asignar {categoriaTab === 'mobiliario' ? 'Mobiliario' : 'Equipo'}
                </button>
              </div>
            </div>

            {/* Tabla limpia de bienes del expediente */}
            <div style={{ padding: '1.25rem 1.5rem', overflowY: 'auto', flex: 1 }}>
              {personaExpediente.activos.length === 0 ? (
                <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#64748b', fontSize: '0.92rem' }}>
                  No hay {categoriaTab === 'mobiliario' ? 'mobiliario asignado' : 'equipos tecnológicos asignados'} a esta persona.
                </div>
              ) : (
                <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '720px' }}>
                    <thead style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: '0.78rem', textTransform: 'uppercase' }}>
                      <tr>
                        <th style={{ padding: '0.8rem 0.9rem', fontWeight: '600' }}>Folio</th>
                        <th style={{ padding: '0.8rem 0.9rem', fontWeight: '600' }}>Bien / Equipo</th>
                        <th style={{ padding: '0.8rem 0.9rem', fontWeight: '600' }}>Identificación</th>
                        <th style={{ padding: '0.8rem 0.9rem', fontWeight: '600' }}>Fecha</th>
                        <th style={{ padding: '0.8rem 0.9rem', fontWeight: '600', textAlign: 'center' }}>Firma</th>
                        <th style={{ padding: '0.8rem 0.9rem', fontWeight: '600', textAlign: 'center' }}>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...personaExpediente.activos]
                        .sort((a, b) => {
                          const t = busqueda.toLowerCase().trim();
                          if (!t) return 0;
                          const tc = t.replace(/[\s\-_]/g, '');
                          const ma = coincideBusquedaEnResguardo(a, t, tc) ? 1 : 0;
                          const mb = coincideBusquedaEnResguardo(b, t, tc) ? 1 : 0;
                          return mb - ma;
                        })
                        .map((r) => {
                        const t = busqueda.toLowerCase().trim();
                        const esCoincidencia = Boolean(t) && coincideBusquedaEnResguardo(r, t, t.replace(/[\s\-_]/g, ''));
                        const nombreItem = getNombreItem(r);
                        const invItem = r.mobiliario?.numeroInventario || r.equipoTecnologico?.numeroInventario || r.existencia?.numeroInventario || 'S/N';
                        const serieItem = r.numeroSeriePdf && r.numeroSeriePdf !== 'S/S'
                          ? r.numeroSeriePdf
                          : (r.mobiliario?.numeroSerie || r.equipoTecnologico?.numeroSerie || r.existencia?.numeroSerie || 'S/S');
                        const folio = String(r.id || 0).padStart(4, '0');

                        return (
                          <tr key={r.id} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: esCoincidencia ? '#fefce8' : 'transparent' }}>
                            <td style={{ padding: '0.85rem 0.9rem', fontWeight: '700', color: '#691B31', whiteSpace: 'nowrap' }}>
                              #{folio}
                            </td>
                            <td style={{ padding: '0.85rem 0.9rem' }}>
                              <div style={{ fontWeight: '600', color: '#1e293b', fontSize: '0.9rem' }}>{nombreItem}</div>
                              {r.tipoInventario === 'tecnologico' && r.equipoTecnologico?.componentes?.length > 0 && (
                                <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '0.18rem' }}>
                                  Kit: {r.equipoTecnologico.componentes.map(c => (c.tipo || 'Accesorio').replace(/_/g, ' ')).join(', ')}
                                </div>
                              )}
                            </td>
                            <td style={{ padding: '0.85rem 0.9rem', fontSize: '0.84rem', color: '#334155' }}>
                              <div>Inv: <strong>{invItem}</strong></div>
                              <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                                Serie: {serieItem.includes('\n') ? `${serieItem.split('\n')[0]} (+${serieItem.split('\n').length - 1})` : serieItem}
                              </div>
                            </td>
                            <td style={{ padding: '0.85rem 0.9rem', fontSize: '0.84rem', color: '#475569', whiteSpace: 'nowrap' }}>
                              {new Date(r.fechaPrestamo).toLocaleDateString('es-MX')}
                            </td>
                            <td style={{ padding: '0.85rem 0.9rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                              <span style={{
                                display: 'inline-block',
                                padding: '0.22rem 0.65rem',
                                borderRadius: '9999px',
                                fontSize: '0.78rem',
                                fontWeight: '600',
                                backgroundColor: r.archivoFirmado ? '#dcfce7' : '#fef3c7',
                                color: r.archivoFirmado ? '#166534' : '#92400e'
                              }}>
                                {r.archivoFirmado ? 'Firmado' : 'Sin firma'}
                              </span>
                            </td>
                            <td style={{ padding: '0.85rem 0.9rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                              <div style={{ display: 'inline-flex', gap: '0.4rem', alignItems: 'center', justifyContent: 'center' }}>
                                <button
                                  type="button"
                                  onClick={() => exportarDocx(r)}
                                  title="Generar Word individual (.docx)"
                                  style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', cursor: 'pointer', padding: '0.48rem', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', outline: 'none' }}
                                >
                                  <FaFileWord size={15} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => abrirEditarResguardo(r)}
                                  title="Editar resguardo"
                                  style={{ backgroundColor: '#fef9c3', border: '1px solid #fde68a', color: '#a16207', cursor: 'pointer', padding: '0.48rem', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', outline: 'none' }}
                                >
                                  <FaEdit size={15} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => elegirArchivoFirmado(r.id)}
                                  disabled={subiendoId === r.id}
                                  title={r.archivoFirmado ? 'Reemplazar PDF firmado' : 'Subir PDF firmado'}
                                  style={{ backgroundColor: '#fef3c7', border: 'none', color: '#d97706', cursor: subiendoId === r.id ? 'wait' : 'pointer', padding: '0.48rem', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', outline: 'none' }}
                                >
                                  <FaUpload size={15} />
                                </button>
                                {r.archivoFirmado && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => visualizarFirmado(r)}
                                      title="Vista previa del PDF firmado"
                                      style={{ backgroundColor: '#fee2e2', border: 'none', color: '#dc2626', cursor: 'pointer', padding: '0.48rem', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', outline: 'none' }}
                                    >
                                      <FaFilePdf size={15} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => eliminarFirmado(r)}
                                      title="Eliminar PDF firmado"
                                      style={{ backgroundColor: '#fee2e2', border: 'none', color: '#b91c1c', cursor: 'pointer', padding: '0.48rem', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', outline: 'none' }}
                                    >
                                      <FaTrashAlt size={14} />
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => marcarDevuelto(r.id, nombreItem)}
                                  title="Devolver a Stock"
                                  style={{ backgroundColor: '#dcfce7', border: 'none', color: '#16a34a', cursor: 'pointer', padding: '0.48rem', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', outline: 'none' }}
                                >
                                  <FaUndo size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {personaExpediente.devueltos.length > 0 && (
                <div style={{ marginTop: '1.25rem' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: '700', color: '#64748b', marginBottom: '0.5rem' }}>
                    Historial de devoluciones ({personaExpediente.devueltos.length})
                  </div>
                  <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                      <tbody>
                        {personaExpediente.devueltos.map((r) => (
                          <tr key={r.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '0.6rem 0.9rem', fontWeight: '600', color: '#64748b', width: '80px' }}>#{String(r.id).padStart(4, '0')}</td>
                            <td style={{ padding: '0.6rem 0.9rem', color: '#334155' }}>{getNombreItem(r)}</td>
                            <td style={{ padding: '0.6rem 0.9rem', textAlign: 'right', color: '#64748b', whiteSpace: 'nowrap' }}>
                              Devuelto {r.fechaDevolucion ? new Date(r.fechaDevolucion).toLocaleDateString('es-MX') : ''}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div style={{ padding: '0.9rem 1.5rem', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setPersonaExpedienteClave(null)}
                style={{ padding: '0.55rem 1.25rem', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: 'white', color: '#334155', fontWeight: '600', cursor: 'pointer', fontSize: '0.88rem' }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Editar Resguardo */}
      {resguardoEditando && (
        <div
          onClick={() => !guardandoEdicion && setResguardoEditando(null)}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2150, padding: '1.25rem' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ backgroundColor: 'white', borderRadius: '14px', width: '94%', maxWidth: '780px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 35px -8px rgba(0,0,0,0.28)', border: '1px solid #e2e8f0' }}
          >
            <div style={{ padding: '1.15rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc' }}>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ margin: 0, color: '#691B31', fontSize: '1.18rem', fontWeight: '800' }}>
                  Editar Resguardo #{String(resguardoEditando.id || 0).padStart(4, '0')}
                </h2>
                <div style={{ marginTop: '0.2rem', fontSize: '0.84rem', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {getNombreItem(resguardoEditando)}
                </div>
              </div>
              <button
                type="button"
                disabled={guardandoEdicion}
                onClick={() => setResguardoEditando(null)}
                style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'white', border: '1px solid #cbd5e1', fontSize: '1.25rem', color: '#64748b', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
              >
                &times;
              </button>
            </div>

            <form onSubmit={(e) => handleGuardarEdicion(e, false)} style={{ padding: '1.4rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              {resguardoEditando.archivoFirmado && (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.7rem', padding: '0.85rem 1rem', borderRadius: '10px', backgroundColor: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: '0.84rem', lineHeight: '1.45' }}>
                  <FaExclamationTriangle size={16} style={{ flexShrink: 0, marginTop: '2px', color: '#d97706' }} />
                  <div>
                    <strong>Este resguardo ya cuenta con un PDF firmado.</strong> Puedes editar los datos sin problema; recuerda generar el Word actualizado y reemplazar el PDF firmado si cambiaste información oficial.
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.95rem' }}>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'block', marginBottom: '0.35rem', fontWeight: '600', color: '#374151', fontSize: '0.85rem' }}>
                    Nombre del Resguardante <span style={{ color: '#EF4444' }}>*</span>
                  </label>
                  <PersonalAutocomplete
                    value={formEditar.nombreResguardante}
                    onChange={val => setFormEditar(prev => ({ ...prev, nombreResguardante: val }))}
                    onSelect={emp => {
                      setFormEditar(prev => ({
                        ...prev,
                        nombreResguardante: emp.nombre,
                        cargo: emp.cargo || prev.cargo,
                        direccion: emp.direccion || prev.direccion
                      }));
                    }}
                    placeholder="-- Seleccionar Resguardante --"
                  />
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.35rem', fontWeight: '600', color: '#374151', fontSize: '0.85rem' }}>
                    Cargo
                  </label>
                  <select
                    className="premium-select"
                    value={formEditar.cargo}
                    onChange={e => setFormEditar(prev => ({ ...prev, cargo: e.target.value }))}
                    style={{ border: '1.5px solid #D1D5DB', width: '100%' }}
                  >
                    <option value="">-- Seleccionar Cargo --</option>
                    {formEditar.cargo && !CARGOS_NORMALIZADOS.includes(formEditar.cargo) && (
                      <option value={formEditar.cargo}>{formEditar.cargo}</option>
                    )}
                    {CARGOS_NORMALIZADOS.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.35rem', fontWeight: '600', color: '#374151', fontSize: '0.85rem' }}>
                    Dirección / Área
                  </label>
                  <select
                    className="premium-select"
                    value={formEditar.direccion}
                    onChange={e => setFormEditar(prev => ({ ...prev, direccion: e.target.value }))}
                    style={{ border: '1.5px solid #D1D5DB', width: '100%' }}
                  >
                    <option value="">-- Seleccionar Dirección --</option>
                    {formEditar.direccion && !DIRECCIONES_SITMAH.includes(formEditar.direccion) && (
                      <option value={formEditar.direccion}>{formEditar.direccion}</option>
                    )}
                    {DIRECCIONES_SITMAH.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.35rem', fontWeight: '600', color: '#374151', fontSize: '0.85rem' }}>
                    Fecha de asignación
                  </label>
                  <input
                    type="date"
                    className="premium-input"
                    value={formEditar.fechaPrestamo}
                    onChange={e => setFormEditar(prev => ({ ...prev, fechaPrestamo: e.target.value }))}
                    style={{ border: '1.5px solid #D1D5DB', width: '100%', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.35rem', fontWeight: '600', color: '#374151', fontSize: '0.85rem' }}>
                    Número de Serie
                  </label>
                  <input
                    type="text"
                    className="premium-input"
                    value={formEditar.numeroSeriePdf}
                    onChange={e => setFormEditar(prev => ({ ...prev, numeroSeriePdf: e.target.value }))}
                    style={{ border: '1.5px solid #D1D5DB', width: '100%', boxSizing: 'border-box' }}
                    placeholder="S/S"
                  />
                </div>
              </div>

              <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                <h3 style={{ margin: 0, color: '#334155', fontSize: '0.9rem', fontWeight: '700' }}>
                  Contenido para el Documento Word
                </h3>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.35rem', fontWeight: '600', color: '#374151', fontSize: '0.84rem' }}>
                    Descripción (Detalle del Bien)
                  </label>
                  <textarea
                    className="premium-textarea"
                    value={formEditar.descripcionPdf}
                    onChange={e => setFormEditar(prev => ({ ...prev, descripcionPdf: e.target.value }))}
                    style={{ border: '1.5px solid #D1D5DB', minHeight: '118px', resize: 'vertical', width: '100%', boxSizing: 'border-box' }}
                  />
                </div>

                {(() => {
                  const chipsEditar = obtenerChipsAccesorios({
                    tipoInventario: resguardoEditando.tipoInventario,
                    tipoEquipo: resguardoEditando.equipoTecnologico?.tipo,
                    bien: resguardoEditando.mobiliario?.bien,
                    descripcion: formEditar.descripcionPdf
                  });
                  return (
                    <div>
                      <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151', fontSize: '0.84rem' }}>
                        {chipsEditar.length > 0 ? 'Accesorios incluidos y observaciones (opcional)' : 'Observaciones (opcional)'}
                      </label>
                      {chipsEditar.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.38rem', marginBottom: '0.5rem' }}>
                          {chipsEditar.map(acc => {
                            const yaAgregado = (formEditar.observaciones || '').toLowerCase().includes(acc.toLowerCase());
                            return (
                              <button
                                key={acc}
                                type="button"
                                onClick={() => {
                                  setFormEditar(prev => ({
                                    ...prev,
                                    observaciones: agregarChipATexto(prev.observaciones, acc)
                                  }));
                                }}
                                style={{
                                  padding: '0.26rem 0.65rem',
                                  fontSize: '0.76rem',
                                  fontWeight: '600',
                                  borderRadius: '6px',
                                  border: yaAgregado ? '1px solid #86efac' : '1px solid #cbd5e1',
                                  backgroundColor: yaAgregado ? '#f0fdf4' : 'white',
                                  color: yaAgregado ? '#166534' : '#334155',
                                  cursor: 'pointer'
                                }}
                              >
                                {yaAgregado ? '✓' : '+'} {acc}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <textarea
                        className="premium-textarea"
                        value={formEditar.observaciones}
                        onChange={e => setFormEditar(prev => ({ ...prev, observaciones: e.target.value }))}
                        style={{ border: '1.5px solid #D1D5DB', minHeight: '78px', resize: 'vertical', width: '100%', boxSizing: 'border-box' }}
                        placeholder={
                          chipsEditar.length > 0
                            ? 'Opcional. Agrega accesorios o notas relevantes para el resguardo...'
                            : 'Opcional. Alguna nota extraordinaria sobre el bien...'
                        }
                      />
                    </div>
                  );
                })()}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.7rem', flexWrap: 'wrap', borderTop: '1px solid #e2e8f0', paddingTop: '1rem' }}>
                <button
                  type="button"
                  disabled={guardandoEdicion}
                  onClick={() => setResguardoEditando(null)}
                  style={{ padding: '0.58rem 1.15rem', backgroundColor: 'white', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', fontSize: '0.88rem' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoEdicion}
                  style={{ padding: '0.58rem 1.3rem', backgroundColor: '#691B31', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '600', cursor: guardandoEdicion ? 'wait' : 'pointer', fontSize: '0.88rem' }}
                >
                  {guardandoEdicion ? 'Guardando...' : 'Guardar cambios'}
                </button>
                <button
                  type="button"
                  disabled={guardandoEdicion}
                  onClick={() => handleGuardarEdicion(null, true)}
                  style={{ padding: '0.58rem 1.25rem', backgroundColor: '#1d4ed8', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '600', cursor: guardandoEdicion ? 'wait' : 'pointer', fontSize: '0.88rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
                >
                  <FaFileWord size={14} /> Guardar y ver Word
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Nuevo Resguardo */}
      {modalAbierto && (
        <div
          onClick={() => setModalAbierto(false)}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2100, padding: '1.25rem' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ backgroundColor: 'white', borderRadius: '14px', width: '92%', maxWidth: '800px', maxHeight: '88vh', overflowY: 'auto', boxShadow: '0 20px 35px -8px rgba(0,0,0,0.25)', border: '1px solid #e2e8f0' }}
          >
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc' }}>
              <h2 style={{ margin: 0, color: '#691B31', fontSize: '1.2rem', fontWeight: '800' }}>Nuevo Resguardo</h2>
              <button
                type="button"
                onClick={() => setModalAbierto(false)}
                style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'white', border: '1px solid #cbd5e1', fontSize: '1.25rem', color: '#64748b', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleGuardar} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151', fontSize: '0.85rem' }}>
                    Categoría <span style={{ color: '#EF4444' }}>*</span>
                  </label>
                  <select required className="premium-select" value={form.tipoOpcion} onChange={handleOpcionChange} style={{ border: '1.5px solid #D1D5DB' }}>
                    <option value="ti">TI (Tecnologías y Existencias)</option>
                    <option value="mobiliario">Mobiliario</option>
                    <option value="semaforos">Semáforos</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151', fontSize: '0.85rem' }}>
                    {form.tipoOpcion === 'mobiliario'
                      ? 'Mueble / Bien'
                      : form.tipoOpcion === 'ti'
                        ? 'Equipo Tecnológico'
                        : 'Controlador Semafórico'} <span style={{ color: '#EF4444' }}>*</span>
                  </label>
                  <SelectorEquipoResguardo
                    items={itemsDisponibles}
                    selectedId={form.itemId}
                    tipoOpcion={form.tipoOpcion}
                    onSelect={(item) => {
                      setForm(prev => ({
                        ...prev,
                        itemId: item.id,
                        tipoInventario: item.__formTipo,
                        descripcionPdf: item.desc || '',
                        numeroSeriePdf: item.sn || 'S/S'
                      }));
                    }}
                    onClear={() => {
                      setForm(prev => ({
                        ...prev,
                        itemId: '',
                        tipoInventario: '',
                        descripcionPdf: '',
                        numeroSeriePdf: ''
                      }));
                    }}
                  />
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151', fontSize: '0.85rem' }}>
                    Nombre del Resguardante <span style={{ color: '#EF4444' }}>*</span>
                  </label>
                  <PersonalAutocomplete
                    value={form.nombreResguardante}
                    onChange={val => setForm(prev => ({ ...prev, nombreResguardante: val }))}
                    onSelect={emp => {
                      setForm(prev => ({
                        ...prev,
                        nombreResguardante: emp.nombre,
                        cargo: emp.cargo || prev.cargo,
                        direccion: emp.direccion || prev.direccion,
                        area: emp.direccion || prev.area
                      }));
                    }}
                    placeholder="-- Seleccionar Resguardante --"
                  />
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151', fontSize: '0.85rem' }}>
                    Cargo
                  </label>
                  <select
                    className="premium-select"
                    value={form.cargo}
                    onChange={e => setForm({ ...form, cargo: e.target.value })}
                    style={{ border: '1.5px solid #D1D5DB' }}
                  >
                    <option value="">-- Seleccionar Cargo --</option>
                    {CARGOS_NORMALIZADOS.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: '600', color: '#374151', fontSize: '0.85rem' }}>
                    Dirección
                  </label>
                  <select
                    className="premium-select"
                    value={form.direccion}
                    onChange={e => setForm({ ...form, direccion: e.target.value, area: e.target.value })}
                    style={{ border: '1.5px solid #D1D5DB' }}
                  >
                    <option value="">-- Seleccionar Dirección --</option>
                    {DIRECCIONES_SITMAH.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <h3 style={{ margin: 0, color: '#334155', fontSize: '0.92rem', fontWeight: '700' }}>Datos para el Documento Word (Editables)</h3>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.35rem', fontWeight: '600', color: '#374151', fontSize: '0.84rem' }}>Descripción (Detalle del Bien)</label>
                  <textarea className="premium-textarea" value={form.descripcionPdf} onChange={e => setForm({ ...form, descripcionPdf: e.target.value })} style={{ border: '1.5px solid #D1D5DB', minHeight: '80px', resize: 'vertical' }} />
                </div>

                {(() => {
                  const itemSel = itemsDisponibles.find(i => String(i.id) === String(form.itemId));
                  const chipsNuevo = obtenerChipsAccesorios({
                    tipoInventario: form.tipoInventario,
                    tipoEquipo: itemSel?.tipo,
                    bien: itemSel?.bien,
                    descripcion: form.descripcionPdf
                  });
                  if (chipsNuevo.length === 0) return null;
                  return (
                    <div>
                      <label style={{ display: 'block', marginBottom: '0.35rem', fontWeight: '600', color: '#475569', fontSize: '0.82rem' }}>
                        Accesorios rápidos para este equipo:
                      </label>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                        {chipsNuevo.map(acc => {
                          const yaAgregado = (form.observaciones || '').toLowerCase().includes(acc.toLowerCase());
                          return (
                            <button
                              key={acc}
                              type="button"
                              onClick={() => {
                                setForm(prev => ({
                                  ...prev,
                                  observaciones: agregarChipATexto(prev.observaciones, acc)
                                }));
                              }}
                              style={{
                                padding: '0.26rem 0.65rem',
                                fontSize: '0.76rem',
                                fontWeight: '600',
                                borderRadius: '6px',
                                border: yaAgregado ? '1px solid #86efac' : '1px solid #cbd5e1',
                                backgroundColor: yaAgregado ? '#f0fdf4' : 'white',
                                color: yaAgregado ? '#166534' : '#334155',
                                cursor: 'pointer'
                              }}
                            >
                              {yaAgregado ? '✓' : '+'} {acc}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.35rem', fontWeight: '600', color: '#374151', fontSize: '0.84rem' }}>Número de Serie</label>
                    <input type="text" className="premium-input" value={form.numeroSeriePdf} onChange={e => setForm({ ...form, numeroSeriePdf: e.target.value })} style={{ border: '1.5px solid #D1D5DB' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.35rem', fontWeight: '600', color: '#374151', fontSize: '0.84rem' }}>Observaciones del préstamo</label>
                    <input type="text" className="premium-input" value={form.observaciones} onChange={e => setForm({ ...form, observaciones: e.target.value })} style={{ border: '1.5px solid #D1D5DB' }} placeholder="Opcional. Ej. Pantalla intacta, incluye cargador..." />
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.85rem', borderTop: '1px solid #e2e8f0', paddingTop: '1rem' }}>
                <button type="button" onClick={() => setModalAbierto(false)} style={{ padding: '0.6rem 1.2rem', backgroundColor: 'white', color: '#475569', border: '1px solid #cbd5e1', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' }}>
                  Cancelar
                </button>
                <button type="submit" style={{ padding: '0.6rem 1.45rem', backgroundColor: '#691B31', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' }}>
                  Guardar Resguardo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal Subir PDF firmado (estilo sobrio nativo del sistema) */}
      {modalSubirPersona && (
        <div
          onClick={() => setModalSubirPersona(null)}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2050, padding: '1.25rem' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ backgroundColor: 'white', borderRadius: '14px', width: '94%', maxWidth: '560px', maxHeight: '85vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)' }}
          >
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '700', color: '#1e293b' }}>
                  Subir resguardo firmado (PDF)
                </h2>
                <div style={{ marginTop: '0.2rem', fontSize: '0.84rem', color: '#64748b' }}>
                  {modalSubirPersona.nombre}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalSubirPersona(null)}
                style={{ background: '#f1f5f9', border: 'none', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b', outline: 'none' }}
              >
                <FaTimes size={13} />
              </button>
            </div>

            <div style={{ padding: '1rem 1.5rem', overflowY: 'auto' }}>
              <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden' }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    padding: '0.85rem 1rem',
                    borderBottom: '1px solid #e2e8f0',
                    backgroundColor: destinoSubirPdf === '__ALL__' ? '#f8fafc' : 'white',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="radio"
                    name="destinoPdf"
                    checked={destinoSubirPdf === '__ALL__'}
                    onChange={() => setDestinoSubirPdf('__ALL__')}
                    style={{ accentColor: '#691B31', width: '16px', height: '16px', cursor: 'pointer' }}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: '600', color: '#1e293b', fontSize: '0.9rem' }}>
                      Todos los bienes activos ({modalSubirPersona.activos.length})
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                      Resguardo consolidado
                    </div>
                  </div>
                </label>

                {modalSubirPersona.activos.map((r, idx) => {
                  const folio = String(r.id || 0).padStart(4, '0');
                  const invItem = r.mobiliario?.numeroInventario || r.equipoTecnologico?.numeroInventario || r.existencia?.numeroInventario || 'S/N';
                  const seleccionado = destinoSubirPdf === String(r.id);
                  return (
                    <label
                      key={r.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        padding: '0.8rem 1rem',
                        borderBottom: idx === modalSubirPersona.activos.length - 1 ? 'none' : '1px solid #f1f5f9',
                        backgroundColor: seleccionado ? '#f8fafc' : 'white',
                        cursor: 'pointer'
                      }}
                    >
                      <input
                        type="radio"
                        name="destinoPdf"
                        checked={seleccionado}
                        onChange={() => setDestinoSubirPdf(String(r.id))}
                        style={{ accentColor: '#691B31', width: '16px', height: '16px', cursor: 'pointer' }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: '600', color: '#1e293b', fontSize: '0.88rem' }}>
                          <span style={{ color: '#691B31', marginRight: '0.4rem' }}>#{folio}</span>
                          {getNombreItem(r)}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Inv: {invItem}</div>
                      </div>
                      <span style={{
                        padding: '0.2rem 0.6rem',
                        borderRadius: '9999px',
                        fontSize: '0.75rem',
                        fontWeight: '600',
                        whiteSpace: 'nowrap',
                        backgroundColor: r.archivoFirmado ? '#dcfce7' : '#fef3c7',
                        color: r.archivoFirmado ? '#166534' : '#92400e'
                      }}>
                        {r.archivoFirmado ? 'Firmado' : 'Sin firma'}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div style={{ padding: '0.9rem 1.5rem', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
              <button
                type="button"
                onClick={() => setModalSubirPersona(null)}
                style={{ padding: '0.55rem 1.15rem', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: 'white', color: '#475569', fontWeight: '600', cursor: 'pointer', fontSize: '0.86rem' }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarSubirDesdeModal}
                style={{ padding: '0.55rem 1.25rem', borderRadius: '8px', border: 'none', backgroundColor: '#691B31', color: 'white', fontWeight: '600', cursor: 'pointer', fontSize: '0.86rem' }}
              >
                Seleccionar PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Visualizar o Descargar PDF(s) firmados (agrupados por documento PDF) */}
      {modalPdfPersonaActual && (
        <div
          onClick={() => setModalPdfPersona(null)}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2050, padding: '1rem' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ backgroundColor: 'white', borderRadius: '14px', width: '100%', maxWidth: '680px', maxHeight: '85vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)' }}
          >
            <div style={{ padding: '1.15rem 1.4rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ margin: 0, fontSize: '1.12rem', fontWeight: '700', color: '#1e293b' }}>
                  Resguardos firmados (PDF)
                </h2>
                <div style={{ marginTop: '0.2rem', fontSize: '0.84rem', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {modalPdfPersonaActual.nombre}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalPdfPersona(null)}
                style={{ background: '#f1f5f9', border: 'none', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b', outline: 'none', flexShrink: 0 }}
              >
                <FaTimes size={13} />
              </button>
            </div>

            <div style={{ padding: '1rem 1.4rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {gruposPdfModal.length === 0 ? (
                <div style={{ padding: '2rem 1rem', textAlign: 'center', color: '#64748b', fontSize: '0.9rem' }}>
                  No hay documentos PDF firmados activos para esta persona.
                </div>
              ) : (
                gruposPdfModal.map((grupo) => (
                  <div
                    key={grupo.key}
                    style={{
                      border: '1px solid #e2e8f0',
                      borderRadius: '10px',
                      padding: '0.95rem 1.05rem',
                      backgroundColor: '#ffffff',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.65rem'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.85rem', flexWrap: 'wrap' }}>
                      <div style={{ minWidth: 0, flex: '1 1 260px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          {grupo.esConsolidado ? (
                            <span style={{ backgroundColor: '#fdf2f4', color: '#691B31', border: '1px solid #f5cfd8', fontSize: '0.73rem', fontWeight: '700', padding: '0.16rem 0.5rem', borderRadius: '999px' }}>
                              Consolidado · {grupo.resguardos.length} bienes
                            </span>
                          ) : (
                            <span style={{ fontWeight: '700', color: '#691B31', fontSize: '0.85rem' }}>
                              #{String(grupo.representante.id || 0).padStart(4, '0')}
                            </span>
                          )}
                          <span style={{ fontWeight: '700', color: '#1e293b', fontSize: '0.92rem' }}>
                            {grupo.esConsolidado ? 'Resguardo consolidado firmado' : getNombreItem(grupo.representante)}
                          </span>
                        </div>
                        {grupo.fechaFirmado && (
                          <div style={{ marginTop: '0.25rem', fontSize: '0.77rem', color: '#64748b' }}>
                            Subido: {grupo.fechaFirmado.toLocaleDateString('es-MX')}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => visualizarFirmado(grupo.representante, grupo)}
                          title="Visualizar PDF"
                          style={{ backgroundColor: '#ede9fe', border: 'none', color: '#6d28d9', cursor: 'pointer', padding: '0.46rem 0.72rem', borderRadius: '7px', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', fontWeight: '600', outline: 'none' }}
                        >
                          <FaEye size={13} /> Ver
                        </button>
                        <button
                          type="button"
                          onClick={() => descargarFirmado(grupo.representante)}
                          title="Descargar PDF"
                          style={{ backgroundColor: '#fee2e2', border: 'none', color: '#dc2626', cursor: 'pointer', padding: '0.46rem 0.72rem', borderRadius: '7px', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', fontWeight: '600', outline: 'none' }}
                        >
                          <FaDownload size={13} /> Descargar
                        </button>
                        <button
                          type="button"
                          onClick={() => eliminarFirmadoGrupo(grupo)}
                          title={grupo.esConsolidado ? 'Eliminar PDF consolidado' : 'Eliminar PDF'}
                          style={{ backgroundColor: '#f1f5f9', border: 'none', color: '#475569', cursor: 'pointer', padding: '0.48rem 0.55rem', borderRadius: '7px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', outline: 'none' }}
                        >
                          <FaTrashAlt size={13} />
                        </button>
                      </div>
                    </div>

                    {grupo.esConsolidado && (
                      <div
                        style={{
                          backgroundColor: '#f8fafc',
                          border: '1px solid #f1f5f9',
                          borderRadius: '8px',
                          padding: '0.55rem 0.75rem',
                          maxHeight: '150px',
                          overflowY: 'auto',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.32rem'
                        }}
                      >
                        <div style={{ fontSize: '0.73rem', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em', marginBottom: '0.1rem' }}>
                          Bienes incluidos en este PDF:
                        </div>
                        {grupo.resguardos.map((r) => (
                          <div key={r.id} style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', fontSize: '0.82rem', color: '#334155' }}>
                            <span style={{ fontWeight: '700', color: '#691B31', whiteSpace: 'nowrap' }}>
                              #{String(r.id || 0).padStart(4, '0')}
                            </span>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {getNombreItem(r)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <div style={{ padding: '0.85rem 1.4rem', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setModalPdfPersona(null)}
                style={{ padding: '0.52rem 1.2rem', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: 'white', color: '#334155', fontWeight: '600', cursor: 'pointer', fontSize: '0.86rem' }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default Resguardos;
