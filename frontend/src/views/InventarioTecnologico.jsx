import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { API_BASE_URL } from '../config';
import { useAuth } from '../context/AuthContext';
import { mostrarAlertaError, verificarConexion } from '../utils/conexionUtils';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  FaLaptop, FaPlus, FaEdit, FaTrashAlt, FaLink, FaUnlink,
  FaChevronLeft, FaChevronRight, FaTimes, FaDesktop, FaMobileAlt, FaNetworkWired,
  FaServer, FaShieldAlt, FaWifi, FaVideo, FaHdd, FaBroadcastTower, FaPrint, FaTv, FaMemory,
  FaThLarge, FaGlobe, FaFan, FaPhone, FaMicrophone, FaFilePdf, FaFileExcel, FaFileWord, FaPlug, FaTabletAlt,
  FaCogs, FaBoxes, FaTools, FaWrench, FaCheckCircle, FaExclamationTriangle, FaExclamationCircle,
  FaMapMarkerAlt, FaSearch, FaCheck
} from 'react-icons/fa';
import { generarResguardoDocx } from '../utils/resguardoDocx';
import { registrarResguardo } from '../utils/registrarResguardo';
import { buscarPersonalSitmah, PERSONAL_SITMAH, CARGOS_NORMALIZADOS, DIRECCIONES_SITMAH } from '../data/personalSitmah';
import PersonalAutocomplete from '../components/PersonalAutocomplete';
import logoSitrachSrc from '../assets/logoSSS.png';
import escudoHidalgoSrc from '../assets/escudo_hidalgo.png';

const TIPOS_EQUIPO = [
  { value: 'escritorio', label: 'Escritorio', icon: FaDesktop, group: 'Computadoras' },
  { value: 'laptop', label: 'Laptop', icon: FaLaptop, group: 'Computadoras' },
  { value: 'tableta', label: 'Tableta', icon: FaTabletAlt, group: 'Computadoras' },
  { value: 'servidor', label: 'Servidor', icon: FaServer, group: 'Computadoras' },
  { value: 'teclado', label: 'Teclado', icon: FaCogs, group: 'Periféricos y Accesorios' },
  { value: 'mouse', label: 'Mouse', icon: FaCogs, group: 'Periféricos y Accesorios' },
  { value: 'adaptador', label: 'Adaptador / Hub USB', icon: FaPlug, group: 'Periféricos y Accesorios' },
  { value: 'antena_wifi', label: 'Antena / Adaptador WiFi', icon: FaWifi, group: 'Periféricos y Accesorios' },
  { value: 'cargador', label: 'Cargador / Eliminador', icon: FaPlug, group: 'Periféricos y Accesorios' },
  { value: 'cable', label: 'Cable (HDMI, Red, DisplayPort)', icon: FaWrench, group: 'Periféricos y Accesorios' },
  { value: 'router', label: 'Router', icon: FaNetworkWired, group: 'Redes y Conectividad' },
  { value: 'switch', label: 'Switch', icon: FaNetworkWired, group: 'Redes y Conectividad' },
  { value: 'firewall', label: 'Firewall', icon: FaShieldAlt, group: 'Redes y Conectividad' },
  { value: 'access_point', label: 'Access Point', icon: FaWifi, group: 'Redes y Conectividad' },
  { value: 'antena', label: 'Antena Microonda', icon: FaBroadcastTower, group: 'Redes y Conectividad' },
  { value: 'internet', label: 'Internet / Módem', icon: FaGlobe, group: 'Redes y Conectividad' },
  { value: 'camara', label: 'Cámara de Videovigilancia', icon: FaVideo, group: 'Videovigilancia' },
  { value: 'dvr', label: 'DVRs', icon: FaHdd, group: 'Videovigilancia' },
  { value: 'impresora', label: 'Impresora', icon: FaPrint, group: 'Impresión y Escaneo' },
  { value: 'plotter', label: 'Plotter', icon: FaPrint, group: 'Impresión y Escaneo' },
  { value: 'pantalla', label: 'Pantallas', icon: FaTv, group: 'Visualización' },
  { value: 'monitor', label: 'Monitor', icon: FaDesktop, group: 'Visualización' },
  { value: 'videowall', label: 'Controlador de Videowall', icon: FaThLarge, group: 'Visualización' },
  { value: 'celular', label: 'Celular', icon: FaMobileAlt, group: 'Comunicación' },
  { value: 'telefono', label: 'Teléfono', icon: FaPhone, group: 'Comunicación' },
  { value: 'radio', label: 'Radio', icon: FaMicrophone, group: 'Comunicación' },
  { value: 'aire', label: 'Aire Acondicionado', icon: FaFan, group: 'Infraestructura' },
  { value: 'no_break', label: 'No Break (UPS)', icon: FaPlug, group: 'Infraestructura' },
  { value: 'regulador', label: 'Regulador', icon: FaPlug, group: 'Infraestructura' },
  { value: 'lectora_tags', label: 'Lectora de Tags', icon: FaBroadcastTower, group: 'Peaje y Control' },
  { value: 'controladora', label: 'Controladora', icon: FaShieldAlt, group: 'Peaje y Control' },
  { value: 'terminal_multibiometrica', label: 'Terminal Multibiométrica', icon: FaShieldAlt, group: 'Peaje y Control' },
  { value: 'ram', label: 'Memoria RAM', icon: FaMemory, group: 'Componentes' },
  { value: 'almacenamiento', label: 'Disco Duro / SSD', icon: FaHdd, group: 'Componentes' },
  { value: 'cabezal', label: 'Cabezal de Impresión', icon: FaPrint, group: 'Componentes' },
  { value: 'otro', label: 'Otro', icon: FaBoxes, group: 'Otros' },
];

export default function InventarioTecnologico() {
  const { user } = useAuth() || {};
  const navigate = useNavigate();

  const [equipos, setEquipos] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [limite] = useState(10);
  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('');

  const [modalAbierto, setModalAbierto] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [equipoPrincipalInfo, setEquipoPrincipalInfo] = useState(null);
  const [form, setForm] = useState(getInitialForm());
  const [modalWordResguardo, setModalWordResguardo] = useState({
    abierto: false,
    item: null,
    tituloEquipo: '',
    resguardante: '',
    cargo: '',
    direccion: '',
    accesorios: '',
    observaciones: '',
    accesoriosSugeridos: []
  });
  const [generandoWord, setGenerandoWord] = useState(false);
  const [todosLosEquipos, setTodosLosEquipos] = useState([]);
  const [dashboardTipo, setDashboardTipo] = useState(null);
  const [dashboardArea, setDashboardArea] = useState(null);
  const [dashboardExpandido, setDashboardExpandido] = useState(false);
  const [sedesList, setSedesList] = useState([]);
  const [cargosList, setCargosList] = useState([]);
  const [areasList, setAreasList] = useState([]);
  const [estacionesList, setEstacionesList] = useState([]);

  const procesadoresUnicos = useMemo(() => {
    const todos = todosLosEquipos
      .map(eq => eq.detalles?.procesador)
      .filter(p => typeof p === 'string' && p.trim() !== '');
    return [...new Set(todos)].sort();
  }, [todosLosEquipos]);

  const graficasUnicas = useMemo(() => {
    const todos = todosLosEquipos
      .map(eq => eq.detalles?.tarjetaGrafica)
      .filter(p => typeof p === 'string' && p.trim() !== '');
    return [...new Set(todos)].sort();
  }, [todosLosEquipos]);

  const marcasUnicas = useMemo(() => {
    const todos = todosLosEquipos
      .map(eq => eq.marca)
      .filter(p => typeof p === 'string' && p.trim() !== '');
    return [...new Set(todos)].sort();
  }, [todosLosEquipos]);

  const modelosUnicos = useMemo(() => {
    const todos = todosLosEquipos
      .map(eq => eq.modelo)
      .filter(p => typeof p === 'string' && p.trim() !== '');
    return [...new Set(todos)].sort();
  }, [todosLosEquipos]);

  const seriesUnicas = useMemo(() => {
    const todos = todosLosEquipos
      .map(eq => eq.numeroSerie)
      .filter(p => typeof p === 'string' && p.trim() !== '');
    return [...new Set(todos)].sort();
  }, [todosLosEquipos]);

  const inventariosUnicos = useMemo(() => {
    const todos = todosLosEquipos
      .map(eq => eq.numeroInventario)
      .filter(p => typeof p === 'string' && p.trim() !== '');
    return [...new Set(todos)].sort();
  }, [todosLosEquipos]);

  // Autocompletado de Marcas y Modelos para Periféricos
  const marcasTecladoUnicas = useMemo(() => {
    const comunes = ['Logitech', 'Dell', 'HP', 'Lenovo', 'Microsoft', 'Genius', 'Acteck', 'Vorago', 'Steren', 'Redragon', 'Corsair', 'Razer'];
    const deEquipos = [];
    (todosLosEquipos || []).forEach(eq => {
      if ((eq.tipo || '').toLowerCase() === 'teclado' && eq.marca) deEquipos.push(eq.marca);
      if (eq.detalles?.marcaTeclado) deEquipos.push(eq.detalles.marcaTeclado);
      if (eq.marca) deEquipos.push(eq.marca);
    });
    return [...new Set([...comunes, ...deEquipos, ...marcasUnicas])]
      .filter(p => typeof p === 'string' && p.trim() !== '')
      .map(p => p.trim())
      .sort((a, b) => a.localeCompare(b));
  }, [todosLosEquipos, marcasUnicas]);

  const modelosTecladoUnicos = useMemo(() => {
    const comunes = ['MX Keys', 'K120', 'MK120', 'MK270', 'MK295', 'KB216', 'KM5221W', 'Craft', 'K380', 'G213'];
    const deEquipos = [];
    (todosLosEquipos || []).forEach(eq => {
      if ((eq.tipo || '').toLowerCase() === 'teclado' && eq.modelo) deEquipos.push(eq.modelo);
      if (eq.detalles?.modeloTeclado) deEquipos.push(eq.detalles.modeloTeclado);
    });
    return [...new Set([...comunes, ...deEquipos])]
      .filter(p => typeof p === 'string' && p.trim() !== '')
      .map(p => p.trim())
      .sort((a, b) => a.localeCompare(b));
  }, [todosLosEquipos]);

  const marcasMouseUnicas = useMemo(() => {
    const comunes = ['Logitech', 'Dell', 'HP', 'Lenovo', 'Microsoft', 'Genius', 'Acteck', 'Vorago', 'Steren', 'Redragon', 'Corsair', 'Razer'];
    const deEquipos = [];
    (todosLosEquipos || []).forEach(eq => {
      if ((eq.tipo || '').toLowerCase() === 'mouse' && eq.marca) deEquipos.push(eq.marca);
      if (eq.detalles?.marcaMouse) deEquipos.push(eq.detalles.marcaMouse);
      if (eq.marca) deEquipos.push(eq.marca);
    });
    return [...new Set([...comunes, ...deEquipos, ...marcasUnicas])]
      .filter(p => typeof p === 'string' && p.trim() !== '')
      .map(p => p.trim())
      .sort((a, b) => a.localeCompare(b));
  }, [todosLosEquipos, marcasUnicas]);

  const modelosMouseUnicos = useMemo(() => {
    const comunes = ['MX Master', 'MX Master 3S', 'MX Anywhere', 'M170', 'M185', 'M190', 'M317', 'M705', 'MS116', 'WM126', 'G305', 'G502'];
    const deEquipos = [];
    (todosLosEquipos || []).forEach(eq => {
      if ((eq.tipo || '').toLowerCase() === 'mouse' && eq.modelo) deEquipos.push(eq.modelo);
      if (eq.detalles?.modeloMouse) deEquipos.push(eq.detalles.modeloMouse);
    });
    return [...new Set([...comunes, ...deEquipos])]
      .filter(p => typeof p === 'string' && p.trim() !== '')
      .map(p => p.trim())
      .sort((a, b) => a.localeCompare(b));
  }, [todosLosEquipos]);

  const marcasMonitorUnicas = useMemo(() => {
    const comunes = ['Dell', 'HP', 'Samsung', 'LG', 'Lenovo', 'BenQ', 'Asus', 'Acer', 'ViewSonic', 'AOC', 'Steren'];
    const deEquipos = [];
    (todosLosEquipos || []).forEach(eq => {
      if ((eq.tipo || '').toLowerCase() === 'monitor' && eq.marca) deEquipos.push(eq.marca);
      if (eq.detalles?.marcaMonitores) deEquipos.push(eq.detalles.marcaMonitores);
      if (Array.isArray(eq.detalles?.monitores)) {
        eq.detalles.monitores.forEach(m => { if (m?.marca) deEquipos.push(m.marca); });
      }
      if (eq.marca) deEquipos.push(eq.marca);
    });
    return [...new Set([...comunes, ...deEquipos, ...marcasUnicas])]
      .filter(p => typeof p === 'string' && p.trim() !== '')
      .map(p => p.trim())
      .sort((a, b) => a.localeCompare(b));
  }, [todosLosEquipos, marcasUnicas]);

  const modelosMonitorUnicos = useMemo(() => {
    const comunes = ['P2419H', 'P2219H', 'P2422H', 'P2722H', 'E2220H', 'E2420H', 'SE2422H', 'UltraSharp U2415', '24MK430H'];
    const deEquipos = [];
    (todosLosEquipos || []).forEach(eq => {
      if ((eq.tipo || '').toLowerCase() === 'monitor' && eq.modelo) deEquipos.push(eq.modelo);
      if (eq.detalles?.modeloMonitores) deEquipos.push(eq.detalles.modeloMonitores);
      if (Array.isArray(eq.detalles?.monitores)) {
        eq.detalles.monitores.forEach(m => { if (m?.modelo) deEquipos.push(m.modelo); });
      }
    });
    return [...new Set([...comunes, ...deEquipos])]
      .filter(p => typeof p === 'string' && p.trim() !== '')
      .map(p => p.trim())
      .sort((a, b) => a.localeCompare(b));
  }, [todosLosEquipos]);

  const marcasCargadorUnicas = useMemo(() => {
    const comunes = ['Dell', 'HP', 'Lenovo', 'Apple', 'Asus', 'Acer', 'Samsung', 'Toshiba', 'Universal', 'Steren'];
    const deEquipos = [];
    (todosLosEquipos || []).forEach(eq => {
      if (['cargador', 'eliminador'].includes((eq.tipo || '').toLowerCase()) && eq.marca) deEquipos.push(eq.marca);
      if (eq.detalles?.marcaCargador) deEquipos.push(eq.detalles.marcaCargador);
      if (eq.marca) deEquipos.push(eq.marca);
    });
    return [...new Set([...comunes, ...deEquipos, ...marcasUnicas])]
      .filter(p => typeof p === 'string' && p.trim() !== '')
      .map(p => p.trim())
      .sort((a, b) => a.localeCompare(b));
  }, [todosLosEquipos, marcasUnicas]);

  const modelosCargadorUnicos = useMemo(() => {
    const comunes = ['45W Type-C', '65W AC', '65W Type-C', '90W AC', '130W AC', '130W Type-C'];
    const deEquipos = [];
    (todosLosEquipos || []).forEach(eq => {
      if (['cargador', 'eliminador'].includes((eq.tipo || '').toLowerCase()) && eq.modelo) deEquipos.push(eq.modelo);
      if (eq.detalles?.modeloCargador) deEquipos.push(eq.detalles.modeloCargador);
    });
    return [...new Set([...comunes, ...deEquipos])]
      .filter(p => typeof p === 'string' && p.trim() !== '')
      .map(p => p.trim())
      .sort((a, b) => a.localeCompare(b));
  }, [todosLosEquipos]);

  const marcasDiademaUnicas = useMemo(() => {
    const comunes = ['Jabra', 'Plantronics', 'Poly', 'Logitech', 'HyperX', 'Sennheiser', 'Sony', 'Steren', 'Redragon'];
    const deEquipos = [];
    (todosLosEquipos || []).forEach(eq => {
      if (['diadema', 'auricular'].includes((eq.tipo || '').toLowerCase()) && eq.marca) deEquipos.push(eq.marca);
      if (eq.detalles?.marcaDiadema) deEquipos.push(eq.detalles.marcaDiadema);
      if (eq.marca) deEquipos.push(eq.marca);
    });
    return [...new Set([...comunes, ...deEquipos, ...marcasUnicas])]
      .filter(p => typeof p === 'string' && p.trim() !== '')
      .map(p => p.trim())
      .sort((a, b) => a.localeCompare(b));
  }, [todosLosEquipos, marcasUnicas]);

  const modelosDiademaUnicos = useMemo(() => {
    const comunes = ['Evolve 20', 'Evolve 30 II', 'Evolve 40', 'Evolve 65', 'Blackwire 3220', 'Blackwire 3320', 'H390', 'H111'];
    const deEquipos = [];
    (todosLosEquipos || []).forEach(eq => {
      if (['diadema', 'auricular'].includes((eq.tipo || '').toLowerCase()) && eq.modelo) deEquipos.push(eq.modelo);
      if (eq.detalles?.modeloDiadema) deEquipos.push(eq.detalles.modeloDiadema);
    });
    return [...new Set([...comunes, ...deEquipos])]
      .filter(p => typeof p === 'string' && p.trim() !== '')
      .map(p => p.trim())
      .sort((a, b) => a.localeCompare(b));
  }, [todosLosEquipos]);

  // Refacciones y Piezas de Repuesto State
  const [modalRefaccionesAbierto, setModalRefaccionesAbierto] = useState(false);
  const [refacciones, setRefacciones] = useState([]);
  const [cargandoRefacciones, setCargandoRefacciones] = useState(false);
  const [busquedaRefaccion, setBusquedaRefaccion] = useState('');
  const [filtroEstadoRefaccion, setFiltroEstadoRefaccion] = useState('');
  const [filtroUbicacionRefaccion, setFiltroUbicacionRefaccion] = useState('');
  const [modalFormRefaccionAbierto, setModalFormRefaccionAbierto] = useState(false);
  const [editandoRefaccionId, setEditandoRefaccionId] = useState(null);
  const [refaccionOrigen, setRefaccionOrigen] = useState('equipo');
  const [formRefaccion, setFormRefaccion] = useState({
    nombre: '',
    categoria: 'Componente Interno',
    cantidad: 1,
    estadoFisico: 'Buen Estado',
    areaUbicacion: 'Almacén de Sistemas',
    marca: '',
    modelo: '',
    numeroSerie: '',
    numeroInventario: '',
    observaciones: ''
  });

  const cargarRefacciones = async () => {
    if (!user?.token) return;
    setCargandoRefacciones(true);
    try {
      const resEquipos = await fetch(`${API_BASE_URL}/api/inventario-tecnologico?limit=1000&tipo=refaccion`, {
        headers: { 'Authorization': `Bearer ${user.token}` }
      });
      let itemsEquipos = [];
      if (resEquipos.ok) {
        const jsonEquipos = await resEquipos.json();
        if (jsonEquipos.ok && Array.isArray(jsonEquipos.data)) {
          itemsEquipos = jsonEquipos.data.map(item => {
            let estFisico = item.estatus || item.detalles?.estadoFisico || 'Buen Estado';
            if (estFisico === 'Regular' || estFisico === 'En Reparación' || estFisico === 'Por Reparar') {
              estFisico = 'Por Reparar';
            } else if (estFisico === 'Dañada' || estFisico === 'Dañado' || estFisico === 'Baja') {
              estFisico = 'Dañada';
            } else {
              estFisico = 'Buen Estado';
            }

            return {
              id: item.id,
              origen: 'equipo',
              nombre: item.detalles?.nombre || `${item.marca || ''} ${item.modelo || ''}`.trim() || 'Refacción Tecnológica',
              categoria: item.detalles?.categoria || 'Componente Interno',
              cantidad: item.detalles?.cantidad !== undefined ? item.detalles.cantidad : 1,
              estadoFisico: estFisico,
              areaUbicacion: item.areaUbicacion || item.detalles?.areaUbicacion || 'Almacén de Sistemas',
              marca: item.marca || '',
              modelo: item.modelo || '',
              numeroSerie: item.numeroSerie || '',
              numeroInventario: item.numeroInventario || '',
              observaciones: item.detalles?.observaciones || ''
            };
          });
        }
      }

      const resExis = await fetch(`${API_BASE_URL}/api/inventario/existencias?tipoInventario=tecnologico`, {
        headers: { 'Authorization': `Bearer ${user.token}` }
      });
      let itemsExis = [];
      if (resExis.ok) {
        const jsonExis = await resExis.json();
        if (jsonExis.ok && Array.isArray(jsonExis.data)) {
          itemsExis = jsonExis.data.map(ex => {
            let estFisicoEx = ex.estadoFisico || (ex.cantidad > 0 ? 'Buen Estado' : 'Dañada');
            if (estFisicoEx === 'Regular' || estFisicoEx === 'En Reparación' || estFisicoEx === 'Por Reparar') {
              estFisicoEx = 'Por Reparar';
            } else if (estFisicoEx === 'Dañada' || estFisicoEx === 'Dañado' || estFisicoEx === 'Baja') {
              estFisicoEx = 'Dañada';
            } else {
              estFisicoEx = 'Buen Estado';
            }

            return {
              id: ex.id,
              origen: 'existencia',
              nombre: ex.nombre,
              categoria: ex.categoria || 'Accesorio / Componente',
              cantidad: ex.cantidad || 0,
              estadoFisico: estFisicoEx,
              areaUbicacion: ex.areaUbicacion || 'Almacén de Sistemas',
              marca: ex.marca || '',
              modelo: ex.modelo || '',
              numeroSerie: ex.numeroSerie || '',
              numeroInventario: ex.numeroInventario || '',
              observaciones: ex.observaciones || ''
            };
          });
        }
      }

      setRefacciones([...itemsEquipos, ...itemsExis]);
    } catch (err) {
      console.error('Error al cargar refacciones:', err);
    } finally {
      setCargandoRefacciones(false);
    }
  };

  const abrirFormRefaccion = (item = null) => {
    if (item) {
      setEditandoRefaccionId(item.id);
      setRefaccionOrigen(item.origen || 'equipo');
      setFormRefaccion({
        nombre: item.nombre || '',
        categoria: item.categoria || 'Componente Interno',
        cantidad: item.cantidad !== undefined ? item.cantidad : 1,
        estadoFisico: item.estadoFisico || 'Buen Estado',
        areaUbicacion: item.areaUbicacion || 'Almacén de Sistemas',
        marca: item.marca || '',
        modelo: item.modelo || '',
        numeroSerie: item.numeroSerie || '',
        numeroInventario: item.numeroInventario || '',
        observaciones: item.observaciones || ''
      });
    } else {
      setEditandoRefaccionId(null);
      setRefaccionOrigen('equipo');
      setFormRefaccion({
        nombre: '',
        categoria: 'Componente Interno',
        cantidad: 1,
        estadoFisico: 'Buen Estado',
        areaUbicacion: 'Almacén de Sistemas',
        marca: '',
        modelo: '',
        numeroSerie: '',
        numeroInventario: '',
        observaciones: ''
      });
    }
    setModalFormRefaccionAbierto(true);
  };

  const guardarRefaccion = async (e) => {
    e.preventDefault();
    if (!verificarConexion()) return;
    if (!formRefaccion.nombre.trim()) {
      Swal.fire({ icon: 'warning', title: 'Campo Requerido', text: 'El nombre de la refacción es obligatorio.' });
      return;
    }

    try {
      if (editandoRefaccionId && refaccionOrigen === 'existencia') {
        const res = await fetch(`${API_BASE_URL}/api/inventario/existencias/${editandoRefaccionId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${user.token}`
          },
          body: JSON.stringify({
            nombre: formRefaccion.nombre,
            categoria: formRefaccion.categoria,
            cantidad: Number(formRefaccion.cantidad),
            marca: formRefaccion.marca || undefined,
            modelo: formRefaccion.modelo || undefined,
            numeroSerie: formRefaccion.numeroSerie || undefined,
            numeroInventario: formRefaccion.numeroInventario || undefined,
            tipoInventario: 'tecnologico'
          })
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.ok) {
          Swal.fire({ icon: 'success', title: '¡Guardado!', text: 'Refacción actualizada exitosamente.' });
          setModalFormRefaccionAbierto(false);
          cargarRefacciones();
        } else {
          mostrarAlertaError(json.error || 'No se pudo actualizar la refacción.', 'Error', 'No se pudo actualizar la refacción.');
        }
      } else {
        const payload = {
          tipo: 'refaccion',
          marca: formRefaccion.marca || null,
          modelo: formRefaccion.modelo || null,
          numeroSerie: formRefaccion.numeroSerie || null,
          numeroInventario: formRefaccion.numeroInventario || null,
          areaUbicacion: formRefaccion.areaUbicacion || 'Almacén de Sistemas',
          estatus: formRefaccion.estadoFisico,
          responsable: 'Área Tecnológica (Refacciones)',
          detalles: {
            nombre: formRefaccion.nombre,
            categoria: formRefaccion.categoria,
            cantidad: Number(formRefaccion.cantidad),
            estadoFisico: formRefaccion.estadoFisico,
            areaUbicacion: formRefaccion.areaUbicacion,
            observaciones: formRefaccion.observaciones
          }
        };

        const url = editandoRefaccionId
          ? `${API_BASE_URL}/api/inventario-tecnologico/${editandoRefaccionId}`
          : `${API_BASE_URL}/api/inventario-tecnologico`;
        const method = editandoRefaccionId ? 'PUT' : 'POST';

        const res = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${user.token}`
          },
          body: JSON.stringify(payload)
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.ok) {
          Swal.fire({
            icon: 'success',
            title: '¡Guardado!',
            text: editandoRefaccionId ? 'Refacción actualizada con éxito.' : 'Refacción registrada con éxito.'
          });
          setModalFormRefaccionAbierto(false);
          cargarRefacciones();
        } else {
          mostrarAlertaError(json.error || 'No se pudo guardar la refacción.', 'Error', 'No se pudo guardar la refacción.');
        }
      }
    } catch (err) {
      console.error('Error al guardar refacción:', err);
      mostrarAlertaError(err, 'Error', 'Ocurrió un error al guardar la refacción.');
    }
  };

  const eliminarRefaccion = async (item) => {
    const result = await Swal.fire({
      title: '¿Eliminar refacción?',
      text: `¿Seguro que deseas eliminar "${item.nombre}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#e11d48',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    });

    if (result.isConfirmed) {
      try {
        const url = item.origen === 'existencia'
          ? `${API_BASE_URL}/api/inventario/existencias/${item.id}`
          : `${API_BASE_URL}/api/inventario-tecnologico/${item.id}`;
        const res = await fetch(url, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${user.token}` }
        });
        const json = await res.json();
        if (res.ok && json.ok) {
          Swal.fire({ icon: 'success', title: 'Eliminado', text: 'Refacción eliminada correctamente.' });
          cargarRefacciones();
        } else {
          Swal.fire({ icon: 'error', title: 'Error', text: json.error || 'No se pudo eliminar la refacción.' });
        }
      } catch (err) {
        console.error('Error al eliminar refacción:', err);
        Swal.fire({ icon: 'error', title: 'Error', text: 'Ocurrió un fallo al intentar eliminar.' });
      }
    }
  };

  const cargarTodosLosEquipos = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/inventario-tecnologico?limit=1000&tipo=tecnologico`, {
        headers: { 'Authorization': `Bearer ${user.token}` }
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setTodosLosEquipos(json.data);
      }
    } catch (err) {
      console.error('Error al cargar todos los equipos:', err);
    }
  };

  useEffect(() => {
    const cargarCatalogos = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/catalogos/sedes`);
        if (res.ok) {
          const json = await res.json();
          if (json.ok && json.data && json.data.length > 0) {
            setSedesList(json.data.map(s => s.nombre));
          }
        }
      } catch (err) {
        console.error('Error al cargar sedes:', err);
      }

      try {
        const res = await fetch(`${API_BASE_URL}/api/catalogos/cargos`);
        if (res.ok) {
          const json = await res.json();
          if (json.ok && json.data && json.data.length > 0) {
            setCargosList(json.data.map(c => c.nombre));
          }
        }
      } catch (err) {
        console.error('Error al cargar cargos:', err);
      }

      try {
        const res = await fetch(`${API_BASE_URL}/api/catalogos/areas`);
        if (res.ok) {
          const json = await res.json();
          if (json.ok && json.data && json.data.length > 0) {
            setAreasList(json.data.map(a => a.nombre));
          }
        }
      } catch (err) {
        console.error('Error al cargar areas:', err);
      }

      try {
        const res = await fetch(`${API_BASE_URL}/api/catalogos/estaciones`);
        if (res.ok) {
          const json = await res.json();
          if (json.ok && json.data && json.data.length > 0) {
            setEstacionesList(json.data);
          }
        }
      } catch (err) {
        console.error('Error al cargar estaciones:', err);
      }
    };
    cargarCatalogos();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargarTodosLosEquipos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function getInitialForm() {
    return {
      tipo: '',
      numeroInventario: '',
      numeroSerie: '',
      marca: '',
      modelo: '',
      responsable: '',
      cargoResponsable: '',
      direccion: '',
      areaUbicacion: '',
      procedencia: '',
      estatus: 'Activo',
      detalles: {},
      cantidad: 1,
      equipoPrincipalId: null
    };
  }

  const cargarEquipos = async () => {
    setCargando(true);
    try {
      const query = new URLSearchParams({
        page: pagina,
        limit: limite,
        search: busqueda,
        tipo: filtroTipo
      });
      const res = await fetch(`${API_BASE_URL}/api/inventario-tecnologico?${query}`, {
        headers: { 'Authorization': `Bearer ${user.token}` }
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setEquipos(json.data);
        setTotal(json.meta.total);
        cargarTodosLosEquipos();
      }
    } catch (err) {
      console.error('Error al cargar equipos:', err);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      cargarEquipos();
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina, busqueda, filtroTipo]);

  const exportarAExcel = async () => {
    // Exporta respetando los filtros activos (búsqueda y tipo de equipo)
    const query = new URLSearchParams({
      search: busqueda || '',
      tipo: filtroTipo || 'tecnologico',
      includeImages: 'false',
      order: 'asc'
    });
    try {
      Swal.fire({
        title: 'Generando Excel...',
        text: 'Por favor espere un momento.',
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
      });
      const res = await fetch(`${API_BASE_URL}/api/inventario/tecnologico/export?${query}`, {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      Swal.close();
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const sufijoTipo = filtroTipo ? `_${filtroTipo}` : '';
        const sufijoBusqueda = busqueda ? `_filtrado` : '';
        a.download = `inventario_tecnologico${sufijoTipo}${sufijoBusqueda}.xlsx`;
        a.click();
        window.URL.revokeObjectURL(url);
      } else {
        const json = await res.json();
        Swal.fire('Error', json.error || 'Error al exportar a Excel', 'error');
      }
    } catch (err) {
      console.error('Error exportando a Excel:', err);
      Swal.fire('Error', 'Error al exportar a Excel', 'error');
    }
  };

  const exportarFichaIndividualPdf = async (item, visualizar = false) => {
    try {
      Swal.fire({
        title: visualizar ? 'Visualizando Ficha...' : 'Generando Ficha Técnica...',
        text: 'Por favor espere un momento.',
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
      });

      const doc = new jsPDF('portrait');
      const pageWidth = doc.internal.pageSize.width;
      const pageHeight = doc.internal.pageSize.height;

      const loadImg = (src) => new Promise((resolve) => {
        if (!src) return resolve(null);
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = () => {
          console.warn('Error al cargar imagen para Ficha:', src);
          resolve(null);
        };
        img.src = src;
      });

      const [logoSitrach, logoHidalgo] = await Promise.all([
        loadImg(logoSitrachSrc),
        loadImg(escudoHidalgoSrc)
      ]);

      // Franja superior guinda
      doc.setFillColor(105, 27, 49); // #691B31
      doc.rect(0, 0, pageWidth, 6, 'F');

      // Franja dorada
      doc.setFillColor(188, 149, 91); // #BC955B
      doc.rect(0, 6, pageWidth, 1.5, 'F');

      // Logos
      if (logoSitrach) {
        doc.addImage(logoSitrach, 'PNG', 14, 8, 14.5, 15);
      }
      if (logoHidalgo) {
        doc.addImage(logoHidalgo, 'PNG', pageWidth - 26, 8, 12.5, 15);
      }

      // Título
      doc.setTextColor(105, 27, 49);
      doc.setFontSize(14);
      doc.setFont(undefined, 'bold');
      doc.text('FICHA TÉCNICA DE EQUIPO TECNOLÓGICO', pageWidth / 2, 16, { align: 'center' });

      doc.setTextColor(188, 149, 91);
      doc.setFontSize(9);
      doc.text('SITRAC-H - SISTEMA INTELIGENTE DE TRÁNSITO, RESGUARDO Y AUTOMATIZACIÓN DE CONTROL', pageWidth / 2, 21, { align: 'center' });

      doc.setFont(undefined, 'normal');
      doc.setTextColor(100);
      doc.setFontSize(7.5);
      doc.text(`Fecha de emisión: ${new Date().toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' })}`, pageWidth / 2, 25, { align: 'center' });

      const labelTipo = item.tipo === 'otro' ? ((item.detalles?.nombre || 'Otro').toUpperCase()) : (item.tipo === 'otro' ? ((item.detalles?.nombre || 'Otro').toUpperCase()) : (TIPOS_EQUIPO.find(t => t.value === item.tipo)?.label || (item.tipo ? item.tipo.toUpperCase() : 'EQUIPO')));

      // 1. Tabla: DATOS GENERALES Y ASIGNACIÓN
      const datosGenerales = [
        [
          { content: 'Tipo de Dispositivo:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], width: 45 } },
          { content: labelTipo, styles: { fontStyle: 'bold', textColor: [15, 23, 42] } },
          { content: 'Estatus:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105], width: 35 } },
          { content: (item.estatus || 'ACTIVO').toUpperCase(), styles: { fontStyle: 'bold', textColor: item.estatus === 'Stock' ? [180, 83, 9] : item.estatus === 'Baja' ? [100, 116, 139] : [22, 101, 52] } }
        ],
        [
          { content: 'No. de Inventario:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
          { content: item.numeroInventario || 'S/N' },
          { content: 'No. de Serie:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
          { content: item.numeroSerie || 'S/S' }
        ],
        [
          { content: 'Marca:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
          { content: item.marca || 'N/A' },
          { content: 'Modelo:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
          { content: item.modelo || 'N/A' }
        ],
        [
          { content: 'Procedencia:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
          { content: item.procedencia || 'N/A', colSpan: 3 }
        ],
        [
          { content: 'Responsable Asignado:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
          { content: item.responsable || 'SIN ASIGNAR', styles: { fontStyle: 'bold' } },
          { content: 'Cargo:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
          { content: item.cargoResponsable || 'N/A' }
        ],
        [
          { content: 'Dirección / Dependencia:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
          { content: item.direccion || 'N/A' },
          { content: 'Ubicación / Sede:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], textColor: [71, 85, 105] } },
          { content: item.areaUbicacion || 'N/A' }
        ]
      ];

      autoTable(doc, {
        startY: 30,
        head: [[{ content: '1. IDENTIFICACIÓN Y ASIGNACIÓN DEL EQUIPO', colSpan: 4, styles: { fillColor: [105, 27, 49], textColor: [255, 255, 255], fontStyle: 'bold', halign: 'left', fontSize: 8.5 } }]],
        body: datosGenerales,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 2.5, lineColor: [226, 232, 240], textColor: [30, 41, 59] },
        margin: { left: 14, right: 14 }
      });

      // 2. Tabla: ESPECIFICACIONES TÉCNICAS Y HARDWARE
      const detallesObj = item.detalles || {};
      const especificacionesRows = [];

      if (['escritorio', 'laptop', 'servidor', 'tableta', 'computadora'].includes(item.tipo)) {
        especificacionesRows.push(
          [
            { content: 'Procesador:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], width: 45 } },
            { content: detallesObj.procesador || 'N/A' },
            { content: 'Memoria RAM:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252], width: 35 } },
            { content: detallesObj.ram || 'N/A' }
          ],
          [
            { content: 'Almacenamiento:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
            { content: `${detallesObj.almacenamiento || 'N/A'}${detallesObj.tipoAlmacenamiento ? ` (${detallesObj.tipoAlmacenamiento})` : ''}` },
            { content: 'Tarjeta Gráfica:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
            { content: detallesObj.tarjetaGrafica || 'Integrada / N/A' }
          ],
          [
            { content: 'Sistema Operativo:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
            { content: detallesObj.sistemaOperativo || 'N/A' },
            { content: 'Dirección IP / MAC:', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
            { content: `${detallesObj.ip || detallesObj.ipPredeterminada || 'N/A'}${detallesObj.mac ? ` / ${detallesObj.mac}` : ''}` }
          ]
        );
      } else {
        const entries = Object.entries(detallesObj).filter(([k, v]) => v !== undefined && v !== null && v !== '' && typeof v !== 'object');
        if (entries.length > 0) {
          for (let i = 0; i < entries.length; i += 2) {
            const [k1, v1] = entries[i];
            const [k2, v2] = entries[i + 1] || [];
            especificacionesRows.push([
              { content: `${k1.charAt(0).toUpperCase() + k1.slice(1)}:`, styles: { fontStyle: 'bold', fillColor: [248, 250, 252], width: 45 } },
              { content: String(v1), colSpan: k2 ? 1 : 3 },
              ...(k2 ? [
                { content: `${k2.charAt(0).toUpperCase() + k2.slice(1)}:`, styles: { fontStyle: 'bold', fillColor: [248, 250, 252], width: 35 } },
                { content: String(v2) }
              ] : [])
            ]);
          }
        } else {
          especificacionesRows.push([
            { content: 'Sin especificaciones técnicas adicionales registradas.', colSpan: 4, styles: { halign: 'center', textColor: [148, 163, 184] } }
          ]);
        }
      }

      const prevY1 = doc.lastAutoTable.finalY + 4;
      autoTable(doc, {
        startY: prevY1,
        head: [[{ content: '2. ESPECIFICACIONES TÉCNICAS Y CARACTERÍSTICAS', colSpan: 4, styles: { fillColor: [105, 27, 49], textColor: [255, 255, 255], fontStyle: 'bold', halign: 'left', fontSize: 8.5 } }]],
        body: especificacionesRows,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 2.5, lineColor: [226, 232, 240], textColor: [30, 41, 59] },
        margin: { left: 14, right: 14 }
      });

      // 3. Tabla: COMPONENTES Y PERIFÉRICOS VINCULADOS
      const perifericosRows = [];
      if (detallesObj.monitores && Array.isArray(detallesObj.monitores) && detallesObj.monitores.length > 0) {
        detallesObj.monitores.forEach((m, idx) => {
          perifericosRows.push([
            `Monitor #${idx + 1}`,
            m.marca || 'N/A',
            m.modelo || 'N/A',
            m.serie || m.numeroSerie || 'S/S',
            m.numeroInventario || 'S/N'
          ]);
        });
      }
      if (detallesObj.teclado && (detallesObj.teclado.marca || detallesObj.teclado.serie || detallesObj.teclado.numeroInventario)) {
        perifericosRows.push(['Teclado', detallesObj.teclado.marca || 'N/A', detallesObj.teclado.modelo || 'N/A', detallesObj.teclado.serie || 'S/S', detallesObj.teclado.numeroInventario || 'S/N']);
      }
      if (detallesObj.mouse && (detallesObj.mouse.marca || detallesObj.mouse.serie || detallesObj.mouse.numeroInventario)) {
        perifericosRows.push(['Mouse', detallesObj.mouse.marca || 'N/A', detallesObj.mouse.modelo || 'N/A', detallesObj.mouse.serie || 'S/S', detallesObj.mouse.numeroInventario || 'S/N']);
      }
      if (detallesObj.regulador && (detallesObj.regulador.marca || detallesObj.regulador.serie || detallesObj.regulador.numeroInventario)) {
        perifericosRows.push(['Regulador / No Break', detallesObj.regulador.marca || 'N/A', detallesObj.regulador.modelo || 'N/A', detallesObj.regulador.serie || 'S/S', detallesObj.regulador.numeroInventario || 'S/N']);
      }

      if (perifericosRows.length > 0) {
        const prevY2 = doc.lastAutoTable.finalY + 4;
        autoTable(doc, {
          startY: prevY2,
          head: [
            [{ content: '3. ACCESORIOS Y PERIFÉRICOS ASOCIADOS', colSpan: 5, styles: { fillColor: [105, 27, 49], textColor: [255, 255, 255], fontStyle: 'bold', halign: 'left', fontSize: 8.5 } }],
            ['COMPONENTE', 'MARCA', 'MODELO', 'NO. DE SERIE', 'NO. INVENTARIO']
          ],
          body: perifericosRows,
          theme: 'grid',
          styles: { fontSize: 7.5, cellPadding: 2, lineColor: [226, 232, 240], textColor: [30, 41, 59], halign: 'center' },
          headStyles: { fillColor: [241, 245, 249], textColor: [71, 85, 105], fontStyle: 'bold' },
          margin: { left: 14, right: 14 }
        });
      }

      // 4. BLOQUE DE FIRMAS
      const prevY3 = doc.lastAutoTable.finalY + 8;
      const firmaY = Math.max(prevY3, pageHeight - 55);

      doc.setDrawColor(71, 85, 105);
      doc.setLineWidth(0.4);

      // Línea izquierda: Responsable
      const leftColX = 25;
      const colWidth = 70;
      doc.line(leftColX, firmaY + 15, leftColX + colWidth, firmaY + 15);
      doc.setFontSize(8);
      doc.setFont(undefined, 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(item.responsable ? item.responsable.toUpperCase() : 'NOMBRE Y FIRMA', leftColX + colWidth / 2, firmaY + 19, { align: 'center' });
      doc.setFont(undefined, 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100);
      doc.text(item.cargoResponsable ? item.cargoResponsable.toUpperCase() : 'RESPONSABLE ASIGNADO', leftColX + colWidth / 2, firmaY + 23, { align: 'center' });
      doc.text(item.direccion ? item.direccion.toUpperCase() : 'DIRECCIÓN / ÁREA', leftColX + colWidth / 2, firmaY + 26.5, { align: 'center' });

      // Línea derecha: Tecnologías de la Información
      const rightColX = pageWidth - 25 - colWidth;
      doc.line(rightColX, firmaY + 15, rightColX + colWidth, firmaY + 15);
      doc.setFontSize(8);
      doc.setFont(undefined, 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text('DEPARTAMENTO DE TI / SISTEMAS', rightColX + colWidth / 2, firmaY + 19, { align: 'center' });
      doc.setFont(undefined, 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100);
      doc.text('ENTREGA / SUPERVISIÓN DE EQUIPO', rightColX + colWidth / 2, firmaY + 23, { align: 'center' });
      doc.text('SITRAC-H - CONTROL Y RESGUARDO', rightColX + colWidth / 2, firmaY + 26.5, { align: 'center' });

      // Footer
      doc.setFillColor(105, 27, 49);
      doc.rect(0, pageHeight - 6, pageWidth, 6, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(7);
      doc.text('SITRAC-H - Ficha Oficial de Control Tecnológico', 14, pageHeight - 2);
      doc.text('Página 1 de 1', pageWidth - 14, pageHeight - 2, { align: 'right' });

      const numId = (item.numeroInventario || item.numeroSerie || item.id).toString().replace(/[^a-zA-Z0-9]/g, '_');
      if (visualizar) {
        const blobUrl = doc.output('bloburl');
        Swal.close();
        window.open(blobUrl, '_blank');
      } else {
        doc.save(`Ficha_Tecnica_${item.tipo || 'equipo'}_${numId}.pdf`);
        Swal.close();
      }
    } catch (err) {
      console.error('Error al generar ficha individual PDF:', err);
      Swal.fire('Error', 'No se pudo generar la ficha técnica en PDF', 'error');
    }
  };

  const exportarResguardoWord = (item) => {
    try {
      const resp = (item.responsable || '').trim();
      const cargoActual = item.cargoResponsable || '';
      const direccionActual = item.direccion || item.areaUbicacion || '';

      // Resolver nombre real del equipo (si es 'otro', tomar el nombre personalizado para no poner "OTRO")
      const nombrePersonalizado = (item.tipo === 'otro' || !item.tipo) ? obtenerNombreOtro(item) : '';
      const tipoMeta = TIPOS_EQUIPO.find(t => t.value === item.tipo);
      const tipoLabel = nombrePersonalizado || tipoMeta?.label || (item.tipo ? item.tipo.replace(/_/g, ' ') : 'EQUIPO TECNOLÓGICO');
      const tituloEquipo = `${tipoLabel} ${item.marca || ''} ${item.modelo || ''}`.replace(/\s+/g, ' ').trim();

      // Accesorios sugeridos rápidos según el tipo de equipo
      let accesoriosSugeridos = ['Cargador original', 'Cable de corriente / USB', 'Funda protectora'];
      const tipoLower = (item.tipo || '').toLowerCase();
      if (tipoLower.includes('tableta') || tipoLower.includes('tablet')) {
        accesoriosSugeridos = ['Cargador original y cable', 'Lápiz óptico / Stylus', 'Funda protectora', 'Teclado para tablet', 'Mica de cristal'];
      } else if (tipoLower.includes('laptop') || tipoLower.includes('escritorio')) {
        accesoriosSugeridos = ['Cargador / Eliminador', 'Mouse USB', 'Teclado USB', 'Mochila / Maletín', 'Cable de red'];
      } else if (tipoLower.includes('celular') || tipoLower.includes('movil')) {
        accesoriosSugeridos = ['Cargador y cable USB', 'Funda de uso rudo', 'Mica de pantalla', 'Llave bandeja SIM'];
      } else if (tipoLower.includes('radio')) {
        accesoriosSugeridos = ['Cargador de base', 'Batería recargable', 'Clip de cinturón', 'Antena', 'Manos libres'];
      }

      setModalWordResguardo({
        abierto: true,
        item,
        tituloEquipo,
        resguardante: resp && resp !== 'N/A' ? resp : '',
        cargo: cargoActual,
        direccion: direccionActual,
        accesorios: '',
        observaciones: '',
        accesoriosSugeridos
      });
    } catch (err) {
      console.error('Error al abrir modal de resguardo Word:', err);
      Swal.fire('Error', 'No se pudo abrir el generador de Word', 'error');
    }
  };

  const cerrarModalWord = () => {
    setModalWordResguardo({
      abierto: false,
      item: null,
      tituloEquipo: '',
      resguardante: '',
      cargo: '',
      direccion: '',
      accesorios: '',
      observaciones: '',
      accesoriosSugeridos: []
    });
  };

  const handleConfirmarWord = async (e) => {
    if (e) e.preventDefault();
    const { item, tituloEquipo, resguardante, cargo, direccion, accesorios, observaciones } = modalWordResguardo;

    if (!resguardante || !resguardante.trim()) {
      Swal.fire('Campo requerido', 'Debe ingresar el nombre de la persona que recibe el equipo en resguardo.', 'warning');
      return;
    }

    setGenerandoWord(true);
    try {
      const tituloBien = tituloEquipo.toUpperCase();

      const lineasDetalle = [];
      lineasDetalle.push(`MARCA ${item.marca || 'S/M'}, MODELO ${item.modelo || 'S/M'}`);
      if (item.numeroInventario) {
        lineasDetalle.push(`No. Inventario: ${item.numeroInventario}`);
      }
      if (direccion || item.areaUbicacion) {
        lineasDetalle.push(`Ubicación: ${direccion || item.areaUbicacion}`);
      }

      if (item.detalles && typeof item.detalles === 'object') {
        const specs = [];
        if (item.detalles.procesador) specs.push(`Procesador: ${item.detalles.procesador}`);
        if (item.detalles.ram) specs.push(`RAM: ${item.detalles.ram}`);
        if (item.detalles.almacenamiento) {
          specs.push(`Almacenamiento: ${item.detalles.almacenamiento}${item.detalles.tipoAlmacenamiento ? ` (${item.detalles.tipoAlmacenamiento})` : ''}`);
        }
        if (item.detalles.sistemaOperativo) specs.push(`SO: ${item.detalles.sistemaOperativo}`);
        if (specs.length > 0) lineasDetalle.push(specs.join(' | '));

        const perif = [];
        if (item.detalles.monitores && Array.isArray(item.detalles.monitores) && item.detalles.monitores.length > 0) {
          item.detalles.monitores.forEach((m, idx) => {
            perif.push(`Monitor #${idx + 1}: ${m.marca || ''} ${m.modelo || ''} (S/N: ${m.serie || m.numeroSerie || 'S/S'})`.trim());
          });
        }
        if (item.detalles.teclado && (item.detalles.teclado.marca || item.detalles.teclado.serie || item.detalles.teclado.numeroInventario)) {
          perif.push(`Teclado: ${item.detalles.teclado.marca || ''} ${item.detalles.teclado.modelo || ''} (S/N: ${item.detalles.teclado.serie || 'S/S'})`.trim());
        }
        if (item.detalles.mouse && (item.detalles.mouse.marca || item.detalles.mouse.serie || item.detalles.mouse.numeroInventario)) {
          perif.push(`Mouse: ${item.detalles.mouse.marca || ''} ${item.detalles.mouse.modelo || ''} (S/N: ${item.detalles.mouse.serie || 'S/S'})`.trim());
        }
        if (item.detalles.regulador && (item.detalles.regulador.marca || item.detalles.regulador.serie || item.detalles.regulador.numeroInventario)) {
          perif.push(`No Break / Regulador: ${item.detalles.regulador.marca || ''} ${item.detalles.regulador.modelo || ''} (S/N: ${item.detalles.regulador.serie || 'S/S'})`.trim());
        }
        if (perif.length > 0) {
          lineasDetalle.push(`Periféricos asociados:\n  • ${perif.join('\n  • ')}`);
        }
      }

      if (item.componentes && Array.isArray(item.componentes) && item.componentes.length > 0) {
        const compLineas = item.componentes.map(c => 
          `${c.tipo}: ${c.marca || ''} ${c.modelo || ''} (Inv: ${c.numeroInventario || 'S/N'}, Serie: ${c.numeroSerie || 'S/S'})`
        );
        lineasDetalle.push(`Componentes vinculados:\n  • ${compLineas.join('\n  • ')}`);
      }

      // Agregar accesorios seleccionados o escritos por el usuario
      if (accesorios && accesorios.trim()) {
        lineasDetalle.push(`\nAccesorios y equipamiento incluido:\n${accesorios.trim()}`);
      }

      if (observaciones && observaciones.trim()) {
        lineasDetalle.push(`\nObservaciones: ${observaciones.trim()}`);
      }

      const resguardoPayload = {
        ...item,
        nombreResguardante: resguardante.trim(),
        cargo: cargo || '',
        direccion: direccion || 'Dirección de Logística e Ingeniería',
        area: item.areaUbicacion || direccion || '',
        ubicacionFisica: item.areaUbicacion || direccion || '',
        numeroInventario: item.numeroInventario || 'S/N',
        tipoInventario: 'tecnologico',
        descripcionPdf: `${tituloBien}\n\n${lineasDetalle.join('\n')}`,
        numeroSeriePdf: item.numeroSerie || 'S/S',
        fechaPrestamo: new Date()
      };

      const resguardoCreado = await registrarResguardo(user?.token, { ...resguardoPayload, itemId: item.id });
      await generarResguardoDocx({
        ...resguardoPayload,
        numeroResguardo: resguardoCreado?.id ? String(resguardoCreado.id).padStart(4, '0') : '0000'
      });
      cerrarModalWord();
      Swal.fire({
        icon: 'success',
        title: 'Word generado y Resguardo registrado',
        text: 'El documento se descargó con sus accesorios y ya aparece en el módulo de Resguardos.',
        timer: 2500,
        showConfirmButton: false
      });
    } catch (err) {
      console.error('Error al generar Word de resguardo:', err);
      Swal.fire('Error Word', err.message || 'Error al exportar a Word', 'error');
    } finally {
      setGenerandoWord(false);
    }
  };

  const exportarAPdf = async () => {
    try {
      Swal.fire({
        title: 'Generando PDF...',
        text: 'Por favor espere un momento.',
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
      });

      const query = new URLSearchParams({
        limit: 10000,
        search: busqueda || '',
        tipo: filtroTipo || 'tecnologico'
      });
      const res = await fetch(`${API_BASE_URL}/api/inventario-tecnologico?${query}`, {
        headers: { 'Authorization': `Bearer ${user.token}` }
      });
      const json = await res.json();
      Swal.close();
      
      if (res.ok && json.ok) {
        const registros = json.data;
        if (registros.length === 0) {
          Swal.fire('Atención', 'No hay registros para exportar con los filtros actuales.', 'warning');
          return;
        }

        const doc = new jsPDF('landscape');
        const pageWidth = doc.internal.pageSize.width;
        const pageHeight = doc.internal.pageSize.height;
        
        // Cargar imágenes con opción a entintado (para convertir logos blancos a color vino)
        const loadImg = (src, tintColor) => new Promise((resolve) => {
          const img = new Image();
          img.src = src;
          img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            
            if (tintColor) {
              ctx.globalCompositeOperation = 'source-in';
              ctx.fillStyle = tintColor;
              ctx.fillRect(0, 0, canvas.width, canvas.height);
            }
            resolve(canvas.toDataURL('image/png'));
          };
          img.onerror = () => resolve(null);
        });

        // Convertir SVG a PNG Base64
        const loadSvg = (svgStr) => new Promise((resolve) => {
          const img = new Image();
          const svgData = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgStr);
          img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = 32;
            canvas.height = 32;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, 32, 32);
            resolve(canvas.toDataURL('image/png'));
          };
          img.onerror = () => resolve(null);
          img.src = svgData;
        });

        const [logoSitrach, logoHidalgo] = await Promise.all([
          loadImg(logoSitrachSrc),
          loadImg(escudoHidalgoSrc)
        ]);

        const iTot = await loadSvg('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>');
        const iOp = await loadSvg('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>');
        const iRef = await loadSvg('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>');
        const iUbi = await loadSvg('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>');

        const svgHeads = [
          '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>',
          '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>',
          '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>',
          '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5v14M8 5v14M12 5v14M17 5v14M21 5v14"></path></svg>',
          '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>',
          '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>',
          '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"></rect><path d="M9 22v-4h6v4"></path><path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M16 10h.01M8 10h.01M8 14h.01M12 14h.01M16 14h.01"></path></svg>',
          '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>',
          '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"></line><line x1="4" y1="10" x2="4" y2="3"></line><line x1="12" y1="21" x2="12" y2="12"></line><line x1="12" y1="8" x2="12" y2="3"></line><line x1="20" y1="21" x2="20" y2="16"></line><line x1="20" y1="12" x2="20" y2="3"></line><line x1="1" y1="14" x2="7" y2="14"></line><line x1="9" y1="8" x2="15" y2="8"></line><line x1="17" y1="16" x2="23" y2="16"></line></svg>'
        ];
        const hIcons = await Promise.all(svgHeads.map(s => loadSvg(s)));

        const drawHeaderFooter = (data) => {
          doc.setFillColor(105, 27, 49); // #691B31
          doc.rect(0, 0, pageWidth, 5, 'F');
          
          doc.setFillColor(105, 27, 49);
          doc.rect(0, pageHeight - 8, pageWidth, 8, 'F');
          doc.setTextColor(255, 255, 255);
          doc.setFontSize(8);
          doc.setFont(undefined, 'normal');
          doc.text(`Página ${data.pageNumber}`, pageWidth - 15, pageHeight - 3, { align: 'right' });
          doc.text('SISTEMA INTEGRAL DE CONTROL SITRAC-H - INVENTARIO TECNOLÓGICO', 14, pageHeight - 3);

          if (data.pageNumber === 1) {
            if (logoSitrach) doc.addImage(logoSitrach, 'PNG', 14, 7, 14.5, 15);
            if (logoHidalgo) doc.addImage(logoHidalgo, 'PNG', pageWidth - 26, 7, 12.5, 15);
            
            doc.setTextColor(105, 27, 49);
            doc.setFontSize(18);
            doc.setFont(undefined, 'bold');
            doc.text('INVENTARIO TECNOLÓGICO', pageWidth / 2, 16, { align: 'center' });
            
            doc.setTextColor(184, 134, 11);
            doc.setFontSize(10);
            doc.text('SITRAC-H - SISTEMA INTELIGENTE DE TRÁNSITO, RESGUARDO Y AUTOMATIZACIÓN DE CONTROL', pageWidth / 2, 21, { align: 'center' });

            if (filtroTipo || busqueda) {
              const labelFiltro = filtroTipo ? (TIPOS_EQUIPO.find(t => t.value === filtroTipo)?.label || filtroTipo) : 'Todos los tipos';
              const textoFiltro = `Filtro aplicado: ${labelFiltro}${busqueda ? ` | Búsqueda: "${busqueda}"` : ''} (${registros.length} registros)`;
              doc.setTextColor(105, 27, 49);
              doc.setFontSize(7.5);
              doc.setFont(undefined, 'bold');
              doc.text(textoFiltro, pageWidth / 2, 25, { align: 'center' });
            }

            doc.setTextColor(100);
            doc.setFontSize(7.5);
            doc.setFont(undefined, 'normal');
            doc.text(`Fecha de generación:\n${new Date().toLocaleString()}`, pageWidth - 31, 12, { align: 'right' });

            const totalCount = registros.length;
            const operando = registros.filter(r => r.estatus?.toLowerCase() === 'operando' || r.estatus?.toLowerCase() === 'activo').length;
            const refacciones = registros.filter(r => r.estatus?.toLowerCase().includes('refacciones')).length;
            const ubicaciones = new Set(registros.map(r => r.areaUbicacion)).size;

            const drawCard = (x, y, w, h, title, value, iconBase64) => {
              doc.setDrawColor(197, 145, 62); // Dorado
              doc.setLineWidth(0.3);
              doc.roundedRect(x, y, w, h, 2, 2, 'S');
              
              if (iconBase64) {
                 doc.setFillColor(197, 145, 62);
                 doc.circle(x + 10, y + h / 2, 6, 'F');
                 doc.addImage(iconBase64, 'PNG', x + 6, y + h / 2 - 4, 8, 8);
              }
              
              doc.setFontSize(7);
              doc.setTextColor(100);
              doc.text(title, x + w / 2 + 5, y + 6, { align: 'center' });
              doc.setFontSize(14);
              doc.setTextColor(105, 27, 49);
              doc.setFont(undefined, 'bold');
              doc.text(value.toString(), x + w / 2 + 5, y + 14, { align: 'center' });
              doc.setFont(undefined, 'normal');
            };

            const cardW = 50;
            const gap = 15;
            const startX = (pageWidth - (4 * cardW + 3 * gap)) / 2;
            
            drawCard(startX, 28, cardW, 18, 'TOTAL DE EQUIPOS', totalCount, iTot);
            drawCard(startX + cardW + gap, 28, cardW, 18, 'OPERANDO', operando, iOp);
            drawCard(startX + 2 * (cardW + gap), 28, cardW, 18, 'EN REFACCIONES', refacciones, iRef);
            drawCard(startX + 3 * (cardW + gap), 28, cardW, 18, 'UBICACIONES', ubicaciones, iUbi);
          } else {
            // Encabezado compacto para páginas 2 en adelante
            if (logoSitrach) doc.addImage(logoSitrach, 'PNG', 14, 6.5, 9, 9.3);
            if (logoHidalgo) doc.addImage(logoHidalgo, 'PNG', pageWidth - 22, 6.5, 7.8, 9.3);
            doc.setTextColor(105, 27, 49);
            doc.setFontSize(11);
            doc.setFont(undefined, 'bold');
            doc.text('INVENTARIO TECNOLÓGICO (Continuación)', pageWidth / 2, 11, { align: 'center' });
            doc.setTextColor(184, 134, 11);
            doc.setFontSize(8);
            doc.text('SITRAC-H - SISTEMA INTELIGENTE DE TRÁNSITO, RESGUARDO Y AUTOMATIZACIÓN DE CONTROL', pageWidth / 2, 15, { align: 'center' });
          }
          
// Nota inferior removida a solicitud
        };

        const tableColumn = ["TIPO", "RESPONSABLE", "NÚMERO DE\nINVENTARIO", "NÚMERO DE\nSERIE", "MARCA", "MODELO", "ÁREA", "UBICACIÓN", "ESTATUS"];
        const tableRows = [];

        registros.forEach(eq => {
          const tipoMeta = TIPOS_EQUIPO.find(t => t.value === eq.tipo);
          const tipoNombre = (eq.tipo === 'otro' && obtenerNombreOtro(eq))
            ? `${obtenerNombreOtro(eq)} (Otro)`
            : (tipoMeta?.label || (eq.tipo ? eq.tipo.charAt(0).toUpperCase() + eq.tipo.slice(1).replace(/_/g, ' ') : 'N/A'));
          tableRows.push([
            tipoNombre,
            eq.responsable ? `${eq.responsable}${eq.cargoResponsable ? `\n${eq.cargoResponsable}` : ''}` : 'N/A',
            eq.numeroInventario || 'N/A',
            eq.numeroSerie || 'N/A',
            eq.marca || 'N/A',
            eq.modelo || 'N/A',
            eq.direccion || 'N/A',
            eq.areaUbicacion || 'N/A',
            (eq.estatus || 'Activo').toUpperCase()
          ]);
        });

        autoTable(doc, {
          head: [tableColumn],
          body: tableRows,
          startY: 52,
          margin: {
            top: 18,
            bottom: 16,
            left: 14,
            right: 14
          },
          showHead: 'everyPage',
          pageBreak: 'auto',
          theme: 'grid',
          styles: { fontSize: 7, cellPadding: 2.5, halign: 'center', valign: 'middle', lineColor: [230, 230, 230], overflow: 'linebreak' },
          headStyles: { 
            fillColor: [105, 27, 49], 
            textColor: [255, 255, 255], 
            fontStyle: 'bold', 
            halign: 'left',
            valign: 'middle',
            cellPadding: { top: 3.5, right: 2, bottom: 3.5, left: 7.2 } 
          },
          alternateRowStyles: { fillColor: [255, 251, 240] },
          didDrawPage: drawHeaderFooter,
          willDrawCell: (data) => {
            if (data.section === 'body' && data.column.index === 8) {
              doc.setTextColor(255, 255, 255); // Ocultar texto 
            }
          },
          didDrawCell: (data) => {
            if (data.section === 'head') {
              const icon = hIcons[data.column.index];
              if (icon) {
                const iconW = 4.0;
                const iconH = 4.0;
                const iconX = data.cell.x + 1.8;
                const iconY = data.cell.y + (data.cell.height - iconH) / 2;
                doc.addImage(icon, 'PNG', iconX, iconY, iconW, iconH);
              }
            }
            if (data.section === 'body' && data.column.index === 8) { 
              const estatus = data.cell.raw;
              let bgColor = [229, 231, 235]; 
              let textColor = [55, 65, 81];
              
              if (estatus.includes('OPERANDO') || estatus.includes('ACTIVO')) {
                bgColor = [220, 252, 231]; 
                textColor = [22, 163, 74];
              } else if (estatus.includes('REFACCIONES')) {
                bgColor = [254, 249, 195]; 
                textColor = [202, 138, 4];
              } else if (estatus.includes('BAJA')) {
                bgColor = [254, 226, 226]; 
                textColor = [220, 38, 38];
              }
              
              const pillH = 5.2;
              const pillW = Math.min(data.cell.width - 4, 18.0);
              const x = data.cell.x + (data.cell.width - pillW) / 2;
              const y = data.cell.y + (data.cell.height - pillH) / 2;
              
              doc.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
              doc.roundedRect(x, y, pillW, pillH, 1.8, 1.8, 'F');
              
              doc.setFontSize(6);
              doc.setTextColor(textColor[0], textColor[1], textColor[2]);
              doc.setFont(undefined, 'bold');
              doc.text(estatus, data.cell.x + data.cell.width / 2, data.cell.y + data.cell.height / 2, { align: 'center', baseline: 'middle' });
            }
          }
        });

        const sufijoTipo = filtroTipo ? `_${filtroTipo}` : '';
        const sufijoBusqueda = busqueda ? `_filtrado` : '';
        doc.save(`inventario_tecnologico_SITRAC-H${sufijoTipo}${sufijoBusqueda}_${new Date().getTime()}.pdf`);
      } else {
        Swal.fire('Error', json.error || 'Error al obtener datos', 'error');
      }
    } catch (err) {
      console.error('Error exportando a PDF:', err);
      Swal.fire('Error', 'Error al exportar a PDF', 'error');
    }
  };

  useEffect(() => {
    if (modalAbierto) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [modalAbierto]);

  // Salir de modales y formularios con la tecla Escape (Esc)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' || e.keyCode === 27) {
        if (document.querySelector('.swal2-container')) return;
        if (modalFormRefaccionAbierto) {
          setModalFormRefaccionAbierto(false);
          return;
        }
        if (modalRefaccionesAbierto) {
          setModalRefaccionesAbierto(false);
          return;
        }
        if (modalWordResguardo?.abierto) {
          setModalWordResguardo(prev => ({ ...prev, abierto: false }));
          return;
        }
        if (modalAbierto) {
          setModalAbierto(false);
          resetForm();
          return;
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalAbierto, modalRefaccionesAbierto, modalFormRefaccionAbierto, modalWordResguardo]);

  const handleDetalleChange = (campo, valor) => {
    setForm(prev => ({
      ...prev,
      detalles: {
        ...prev.detalles,
        [campo]: valor
      }
    }));
  };

  const handleGuardar = async (e) => {
    e.preventDefault();
    if (!verificarConexion()) return;
    if (!form.tipo) {
      Swal.fire('Error', 'Seleccione un tipo de equipo', 'warning');
      return;
    }
    if (!form.areaUbicacion || !form.areaUbicacion.trim()) {
      Swal.fire('Error', 'El campo de Área / Ubicación es obligatorio', 'warning');
      return;
    }

    try {
      const url = editandoId
        ? `${API_BASE_URL}/api/inventario-tecnologico/${editandoId}`
        : `${API_BASE_URL}/api/inventario-tecnologico`;
      const method = editandoId ? 'PUT' : 'POST';

      const payload = {
        ...form,
        cantidad: Math.max(1, parseInt(form.cantidad, 10) || 1)
      };

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.token}`
        },
        body: JSON.stringify(payload)
      });
      const json = await res.json().catch(() => ({}));

      if (res.ok && json.ok) {
        Swal.fire('Éxito', json.message || (editandoId ? 'Equipo actualizado' : 'Equipo registrado'), 'success');
        setModalAbierto(false);
        resetForm();
        cargarEquipos();
      } else {
        mostrarAlertaError(json.error || 'Error al guardar el equipo', 'Error', 'Error al guardar el equipo');
      }
    } catch (err) {
      console.error('Error al guardar:', err);
      mostrarAlertaError(err, 'Error', 'No se pudo guardar el equipo.');
    }
  };

  const handleEditar = (item) => {
    setEditandoId(item.id);
    setEquipoPrincipalInfo(item.equipoPrincipal || (item.equipoPrincipalId ? { id: item.equipoPrincipalId } : null));

    // Cargar componentes vinculados (periféricos asignados)
    const comps = (item.componentes && item.componentes.length > 0)
      ? item.componentes
      : (todosLosEquipos || []).filter(e => e.equipoPrincipalId === item.id);

    const nuevosDetalles = { ...(item.detalles || {}) };

    if (['escritorio', 'laptop'].includes(item.tipo)) {
      // 1. Teclado
      const compTeclado = comps.find(c => (c.tipo || '').toLowerCase() === 'teclado');
      if (compTeclado) {
        nuevosDetalles.tieneTeclado = true;
        nuevosDetalles.numeroInventarioTeclado = compTeclado.numeroInventario || '';
        nuevosDetalles.marcaTeclado = compTeclado.marca || '';
        nuevosDetalles.modeloTeclado = compTeclado.modelo || '';
        nuevosDetalles.serieTeclado = compTeclado.numeroSerie || '';
      }

      // 2. Mouse
      const compMouse = comps.find(c => (c.tipo || '').toLowerCase() === 'mouse');
      if (compMouse) {
        nuevosDetalles.tieneMouse = true;
        nuevosDetalles.numeroInventarioMouse = compMouse.numeroInventario || '';
        nuevosDetalles.marcaMouse = compMouse.marca || '';
        nuevosDetalles.modeloMouse = compMouse.modelo || '';
        nuevosDetalles.serieMouse = compMouse.numeroSerie || '';
      }

      // 3. Monitores
      const compMonitores = comps.filter(c => (c.tipo || '').toLowerCase() === 'monitor');
      if (compMonitores.length > 0) {
        nuevosDetalles.tieneMonitores = true;
        nuevosDetalles.cantidadMonitores = compMonitores.length.toString();
        nuevosDetalles.monitores = compMonitores.map(m => ({
          id: m.id,
          numeroInventario: m.numeroInventario || '',
          marca: m.marca || '',
          modelo: m.modelo || '',
          serie: m.numeroSerie || ''
        }));
      }

      // 4. Cargador
      const compCargador = comps.find(c => (c.tipo || '').toLowerCase() === 'cargador');
      if (compCargador) {
        nuevosDetalles.tieneCargador = true;
        nuevosDetalles.numeroInventarioCargador = compCargador.numeroInventario || '';
        nuevosDetalles.marcaCargador = compCargador.marca || '';
        nuevosDetalles.modeloCargador = compCargador.modelo || '';
        nuevosDetalles.serieCargador = compCargador.numeroSerie || '';
      }

      // 5. Diadema
      const compDiadema = comps.find(c => (c.tipo || '').toLowerCase() === 'diadema');
      if (compDiadema) {
        nuevosDetalles.tieneDiadema = true;
        nuevosDetalles.numeroInventarioDiadema = compDiadema.numeroInventario || '';
        nuevosDetalles.marcaDiadema = compDiadema.marca || '';
        nuevosDetalles.modeloDiadema = compDiadema.modelo || '';
        nuevosDetalles.serieDiadema = compDiadema.numeroSerie || '';
      }
    }

    setForm({
      tipo: item.tipo || '',
      numeroInventario: item.numeroInventario || '',
      numeroSerie: item.numeroSerie || '',
      marca: item.marca || '',
      modelo: item.modelo || '',
      responsable: item.responsable || '',
      cargoResponsable: item.cargoResponsable || '',
      direccion: item.direccion || '',
      areaUbicacion: item.areaUbicacion || '',
      procedencia: item.procedencia || '',
      estatus: item.estatus || 'Activo',
      detalles: nuevosDetalles,
      equipoPrincipalId: item.equipoPrincipalId || null
    });
    setModalAbierto(true);
  };

  const handleDesvincular = async (item) => {
    const tieneComponentes = item.componentes && item.componentes.length > 0;
    
    const texto = tieneComponentes
      ? `¿Estás seguro que deseas desvincular este equipo y sus ${item.componentes.length} periféricos asociados? Pasarán a ser independientes.`
      : `¿Estás seguro que deseas desvincular este equipo del equipo principal?`;

    const result = await Swal.fire({
      title: '¿Desvincular equipo?',
      text: texto,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#4f46e5',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, desvincular',
      cancelButtonText: 'Cancelar'
    });

    if (result.isConfirmed) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/inventario-tecnologico/${item.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${user.token}` },
          body: JSON.stringify({ 
            ...item, 
            equipoPrincipalId: null,
            desvincularComponentes: true 
          })
        });

        if (res.ok) {
          Swal.fire('¡Desvinculado!', 'El equipo ahora es independiente.', 'success');
          cargarEquipos();
        } else {
          const data = await res.json();
          Swal.fire('Error', data.error || 'No se pudo desvincular el equipo', 'error');
        }
      } catch (error) {
        Swal.fire('Error', 'Ocurrió un error al intentar desvincular el equipo', 'error');
      }
    }
  };

  const handleDesvincularComponentes = async (item) => {
    const nombres = (item.componentes || []).map(c => `• ${c.tipo}: ${c.marca || ''} ${c.modelo || ''} (Inv: ${c.numeroInventario || c.numeroSerie || 'S/N'})`).join('<br/>');
    
    const result = await Swal.fire({
      title: '¿Desvincular periféricos?',
      html: `<p>¿Deseas desvincular todos los periféricos asociados a este <strong>${item.tipo}</strong>?</p>
             <div style="text-align: left; background: #f8fafc; padding: 0.75rem; border-radius: 8px; font-size: 0.85rem; margin-top: 0.5rem; color: #334155; max-height: 150px; overflow-y: auto;">
               ${nombres || 'Periféricos asociados'}
             </div>
             <p style="font-size: 0.8rem; color: #64748b; margin-top: 0.5rem;">Los periféricos pasarán a ser equipos independientes en el inventario.</p>`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#4f46e5',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, desvincular periféricos',
      cancelButtonText: 'Cancelar'
    });

    if (result.isConfirmed) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/inventario-tecnologico/${item.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${user.token}` },
          body: JSON.stringify({ ...item, desvincularComponentes: true })
        });

        if (res.ok) {
          Swal.fire('¡Periféricos Desvinculados!', 'Los periféricos ahora son independientes.', 'success');
          cargarEquipos();
        } else {
          const data = await res.json();
          Swal.fire('Error', data.error || 'No se pudieron desvincular los periféricos', 'error');
        }
      } catch (error) {
        Swal.fire('Error', 'Ocurrió un error al intentar desvincular los periféricos', 'error');
      }
    }
  };

  const handleVincular = async (item) => {
    const esPrincipal = ['escritorio', 'laptop', 'servidor'].includes((item.tipo || '').toLowerCase());
    
    const titulo = esPrincipal
      ? `Vincular Periférico a ${item.tipo || 'Equipo'}`
      : 'Vincular a Equipo Principal';
      
    const texto = esPrincipal
      ? `Ingresa el Número de Inventario o Serie del periférico (Monitor, Teclado, etc.) que deseas vincular a este ${item.tipo || 'equipo'} (${item.marca || ''} - Inv: ${item.numeroInventario || item.numeroSerie || 'S/N'}):`
      : 'Ingresa el Número de Inventario o Serie del equipo principal (PC, Laptop, etc.):';

    const { value: identificador } = await Swal.fire({
      title: titulo,
      text: texto,
      input: 'text',
      inputPlaceholder: 'Ej: INV-1234 o Número de Serie',
      showCancelButton: true,
      confirmButtonText: 'Buscar y Vincular',
      cancelButtonText: 'Cancelar',
      inputValidator: (value) => {
        if (!value || !value.trim()) return 'Debes ingresar un número de inventario o serie';
      }
    });

    if (identificador) {
      const termino = identificador.trim().toLowerCase();
      try {
        const resBusqueda = await fetch(`${API_BASE_URL}/api/inventario-tecnologico?search=${encodeURIComponent(identificador.trim())}&limit=50`, {
          headers: { 'Authorization': `Bearer ${user.token}` }
        });
        const dataBusqueda = await resBusqueda.json();
        const listaEquipos = Array.isArray(dataBusqueda.data) ? dataBusqueda.data : (dataBusqueda.items || []);
        
        let coincidencia = listaEquipos.find(i => 
          (i.numeroSerie || '').toLowerCase().trim() === termino ||
          (i.numeroInventario || '').toLowerCase().trim() === termino
        );
        
        if (!coincidencia && Array.isArray(todosLosEquipos)) {
          coincidencia = todosLosEquipos.find(i => 
            (i.numeroSerie || '').toLowerCase().trim() === termino ||
            (i.numeroInventario || '').toLowerCase().trim() === termino
          );
        }

        if (!coincidencia) {
          return Swal.fire('No encontrado', `No se encontró ningún equipo con el inventario o serie "${identificador}". Verifica los datos.`, 'error');
        }

        if (coincidencia.id === item.id) {
          return Swal.fire('Aviso', 'No puedes vincular un equipo a sí mismo.', 'warning');
        }

        const equipoHijo = esPrincipal ? coincidencia : item;
        const equipoPadre = esPrincipal ? item : coincidencia;

        const res = await fetch(`${API_BASE_URL}/api/inventario-tecnologico/${equipoHijo.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${user.token}` },
          body: JSON.stringify({ 
            ...equipoHijo, 
            equipoPrincipalId: equipoPadre.id,
            responsable: equipoPadre.responsable,
            cargoResponsable: equipoPadre.cargoResponsable,
            areaUbicacion: equipoPadre.areaUbicacion,
            direccion: equipoPadre.direccion,
            estatus: 'Activo'
          })
        });

        if (res.ok) {
          Swal.fire('¡Vinculado!', `El equipo "${equipoHijo.tipo || 'Equipo'} (${equipoHijo.numeroInventario || equipoHijo.numeroSerie || 'S/N'})" fue vinculado exitosamente a "${equipoPadre.tipo || 'Equipo'} (${equipoPadre.numeroInventario || equipoPadre.numeroSerie || 'S/N'})".`, 'success');
          cargarEquipos();
        } else {
          const data = await res.json();
          Swal.fire('Error', data.error || 'No se pudo vincular el equipo', 'error');
        }
      } catch (error) {
        Swal.fire('Error', 'Ocurrió un error al intentar vincular el equipo', 'error');
      }
    }
  };

  const handleEliminar = async (id) => {
    const confirmacion = await Swal.fire({
      title: '¿Está seguro?',
      text: 'Se eliminará este equipo del inventario.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#A02142',
      cancelButtonColor: '#6F7271',
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    });

    if (confirmacion.isConfirmed) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/inventario-tecnologico/${id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${user.token}` }
        });
        if (res.ok) {
          Swal.fire('Eliminado', 'El equipo ha sido eliminado.', 'success');
          cargarEquipos();
        }
      } catch (err) {
        console.error('Error al eliminar:', err);
      }
    }
  };

  const resetForm = () => {
    setEditandoId(null);
    setEquipoPrincipalInfo(null);
    setForm(getInitialForm());
  };

  const getIconForTipo = (tipo) => {
    const equipo = TIPOS_EQUIPO.find(t => t.value === tipo);
    const Icon = equipo ? equipo.icon : FaLaptop;
    return <Icon size={16} />;
  };

  const obtenerNombreOtro = (item) => {
    if (!item) return '';
    let det = item.detalles;
    if (typeof det === 'string') {
      try { det = JSON.parse(det); } catch { det = {}; }
    }
    return det?.nombre || det?.nombreEquipo || det?.especificarTipo || det?.otroTipo || '';
  };

  const obtenerResumenSpecs = (detalles) => {
    if (!detalles) return '';
    let det = detalles;
    if (typeof det === 'string') {
      try { det = JSON.parse(det); } catch { det = {}; }
    }
    if (!det || typeof det !== 'object') return '';
    const partes = [];
    if (det.procesador) partes.push(det.procesador);
    if (det.ram) partes.push(`RAM ${det.ram}`);
    if (det.almacenamiento) {
      const alm = det.tipoAlmacenamiento ? `${det.almacenamiento} ${det.tipoAlmacenamiento}` : det.almacenamiento;
      partes.push(alm);
    }
    if (det.sistemaOperativo) partes.push(det.sistemaOperativo);
    if (det.tarjetaGrafica) partes.push(det.tarjetaGrafica);
    if (det.red) partes.push(`Red: ${det.red}`);
    return partes.join(' • ');
  };


  // UI Helpers para agrupar campos
  const tieneMAC = ['switch', 'servidor', 'firewall', 'access_point', 'camara', 'dvr', 'antena', 'impresora', 'plotter', 'router'].includes(form.tipo);
  const tieneIP = ['switch', 'servidor', 'firewall', 'access_point', 'camara', 'dvr', 'antena', 'impresora', 'plotter', 'router'].includes(form.tipo);
  const tienePuertosRed = ['switch', 'firewall', 'router', 'dvr'].includes(form.tipo);
  const tieneAlmacenamiento = ['servidor', 'escritorio', 'laptop', 'celular', 'tableta'].includes(form.tipo);
  const tieneProcesador = ['servidor', 'escritorio', 'laptop'].includes(form.tipo);
  const sinInventario = ['internet', 'aire'].includes(form.tipo);
  const requiereResponsable = ['escritorio', 'laptop', 'radio', 'no_break', 'tableta'].includes(form.tipo);

  // Agrupando las opciones por grupo
  const gruposOpciones = TIPOS_EQUIPO.reduce((acc, curr) => {
    if (!acc[curr.group]) acc[curr.group] = [];
    acc[curr.group].push(curr);
    return acc;
  }, {});

  return (
    <main className="inventario-main">
      <style>{`
        .inventario-main {
          padding: 2.5rem;
          flex: 1;
          background-color: #f8fafc;
          overflow-y: auto;
          min-height: 800px;
          padding-bottom: 15rem;
        }
        .inventario-grid-2col {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.25rem;
          margin-bottom: 2rem;
        }
        .inventario-grid-spec {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.25rem;
        }
        .inventario-grid-periferico-4 {
          display: grid;
          grid-template-columns: 1.25fr 1fr 1fr 1fr;
          gap: 1rem;
          padding-left: 1.75rem;
        }
        .inventario-grid-periferico-5 {
          display: grid;
          grid-template-columns: 1.25fr 0.75fr 1fr 1fr 1fr;
          gap: 1rem;
          padding-left: 1.75rem;
        }
        .modal-container-custom {
          background-color: white;
          border-radius: 16px;
          padding: 2.5rem;
          width: 100%;
          max-width: 850px;
          max-height: 90vh;
          min-height: 620px;
          overflow-y: auto;
          position: relative;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
          display: flex;
          flex-direction: column;
        }
        .dropdown-select-container {
          display: flex;
          height: 320px;
        }
        .dropdown-left-pane {
          width: 45%;
          border-right: 1px solid #e2e8f0;
          overflow-y: auto;
          padding: 0.5rem;
          background-color: #ffffff;
        }
        .dropdown-right-pane {
          width: 55%;
          overflow-y: auto;
          padding: 0.5rem;
          background-color: #f8fafc;
        }
        .filter-dropdown-container {
          display: flex;
          height: 240px;
        }
        .filter-dropdown-left {
          width: 45%;
          border-right: 1px solid #e2e8f0;
          overflow-y: auto;
          padding: 0.5rem;
          background-color: #ffffff;
        }
        .filter-dropdown-right {
          width: 55%;
          overflow-y: auto;
          padding: 0.5rem;
          background-color: #f8fafc;
        }

        .filter-select-wrapper {
          position: relative;
          min-width: 220px;
        }
        .filter-dropdown-menu {
          position: absolute;
          top: 100%;
          right: 0;
          margin-top: 0.5rem;
          background-color: white;
          border-radius: 12px;
          box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1);
          z-index: 50;
          border: 1px solid #e2e8f0;
          overflow: hidden;
          width: 380px;
        }

        @media (max-width: 768px) {
          .inventario-main {
            padding: 1rem 1rem 12rem 1rem;
          }
          .inventario-grid-2col {
            grid-template-columns: 1fr;
            gap: 1rem;
            margin-bottom: 1.5rem;
          }
          .inventario-grid-spec {
            grid-template-columns: 1fr;
            gap: 1rem;
          }
          .inventario-grid-periferico-4 {
            grid-template-columns: 1fr;
            gap: 0.75rem;
            padding-left: 0.5rem;
          }
          .inventario-grid-periferico-5 {
            grid-template-columns: 1fr;
            gap: 0.75rem;
            padding-left: 0.5rem;
          }
          .modal-container-custom {
            padding: 1.25rem;
            min-height: auto;
          }
        }

        @media (max-width: 600px) {
          .dropdown-select-container {
            flex-direction: column;
            height: 350px;
          }
          .dropdown-left-pane {
            width: 100%;
            height: 150px;
            border-right: none;
            border-bottom: 1px solid #e2e8f0;
          }
          .dropdown-right-pane {
            width: 100%;
            height: 200px;
          }
          .filter-dropdown-container {
            flex-direction: column;
            height: 280px;
          }
          .filter-dropdown-left {
            width: 100%;
            height: 120px;
            border-right: none;
            border-bottom: 1px solid #e2e8f0;
          }
          .filter-dropdown-right {
            width: 100%;
            height: 160px;
          }
          .filter-select-wrapper {
            width: 100%;
            flex: 1;
          }
          .filter-dropdown-menu {
            width: 100%;
            min-width: 280px;
            left: 0;
            right: auto;
          }
        }
      `}</style>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: '#691B31', margin: 0, display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <FaLaptop /> Inventario Tecnológico
          </h1>
          <p style={{ color: '#6F7271', margin: '0.5rem 0 0', fontSize: '1rem' }}>
            Gestione el stock de todos los equipos tecnológicos e infraestructura.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => navigate('/inventario-existencias')}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#334155', color: 'white',
              border: 'none', padding: '0.75rem 1.5rem', borderRadius: '8px', fontWeight: '600', cursor: 'pointer',
              boxShadow: '0 4px 6px rgba(51,65,85,0.2)', transition: 'background-color 0.2s', fontSize: '1rem'
            }}
            onMouseOver={e => e.currentTarget.style.backgroundColor = '#1e293b'}
            onMouseOut={e => e.currentTarget.style.backgroundColor = '#334155'}
            title="Ir a Inventario de Existencias / Stock"
          >
            <FaBoxes /> Stock
          </button>
          <button
            onClick={exportarAExcel}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#10b981', color: 'white',
              border: 'none', padding: '0.75rem 1.5rem', borderRadius: '8px', fontWeight: '600', cursor: 'pointer',
              boxShadow: '0 4px 6px rgba(16,185,129,0.2)', transition: 'background-color 0.2s', fontSize: '1rem'
            }}
            onMouseOver={e => e.currentTarget.style.backgroundColor = '#059669'}
            onMouseOut={e => e.currentTarget.style.backgroundColor = '#10b981'}
            title={busqueda || filtroTipo ? `Exportar ${total} equipo(s) filtrado(s) a Excel` : 'Exportar todo el inventario a Excel'}
          >
            <FaFileExcel /> Exportar a Excel {(busqueda || filtroTipo) ? `(${total})` : ''}
          </button>
          <button
            onClick={exportarAPdf}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#e11d48', color: 'white',
              border: 'none', padding: '0.75rem 1.5rem', borderRadius: '8px', fontWeight: '600', cursor: 'pointer',
              boxShadow: '0 4px 6px rgba(225,29,72,0.2)', transition: 'background-color 0.2s', fontSize: '1rem'
            }}
            onMouseOver={e => e.currentTarget.style.backgroundColor = '#be123c'}
            onMouseOut={e => e.currentTarget.style.backgroundColor = '#e11d48'}
            title={busqueda || filtroTipo ? `Exportar ${total} equipo(s) filtrado(s) a PDF` : 'Exportar todo el inventario a PDF'}
          >
            <FaFilePdf /> Exportar a PDF {(busqueda || filtroTipo) ? `(${total})` : ''}
          </button>
          <button
            onClick={() => { resetForm(); setModalAbierto(true); }}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#691B31', color: 'white',
              border: 'none', padding: '0.75rem 1.5rem', borderRadius: '8px', fontWeight: '600', cursor: 'pointer',
              boxShadow: '0 4px 6px rgba(105,27,49,0.2)', transition: 'background-color 0.2s', fontSize: '1rem'
            }}
            onMouseOver={e => e.currentTarget.style.backgroundColor = '#8a2441'}
            onMouseOut={e => e.currentTarget.style.backgroundColor = '#691B31'}
          >
            <FaPlus /> Agregar Equipo
          </button>
        </div>
      </div>


      {/* ================= DASHBOARD INTERACTIVO DRILL-DOWN ================= */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '12px',
        padding: '1.25rem',
        border: '1px solid #E5E7EB',
        boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)',
        marginBottom: '2rem'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }} onClick={() => setDashboardExpandido(!dashboardExpandido)}>
          <h2 style={{ fontSize: '1.15rem', color: '#1E293B', fontWeight: '700', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ color: '#691B31' }}></span> Dashboard Rápido e Interactivo de Inventario
          </h2>
          <button style={{ background: 'none', border: 'none', color: '#691B31', fontWeight: '600', cursor: 'pointer', fontSize: '0.9rem' }}>
            {dashboardExpandido ? '▲ Ocultar' : '▼ Mostrar'}
          </button>
        </div>

        {dashboardExpandido && (
          <div style={{ marginTop: '1.25rem', borderTop: '1px solid #F1F5F9', paddingTop: '1.25rem' }}>
            {/* BREADCRUMBS Y BOTÓN VOLVER */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', color: '#64748B', fontWeight: '500' }}>
                <span style={{ cursor: 'pointer', color: '#691B31' }} onClick={() => { setDashboardTipo(null); setDashboardArea(null); }}>Inicio</span>
                {dashboardTipo && (
                  <>
                    <span>/</span>
                    <span
                      style={{ cursor: dashboardArea ? 'pointer' : 'default', color: dashboardArea ? '#691B31' : '#475569', fontWeight: !dashboardArea ? 'bold' : '500' }}
                      onClick={() => { setDashboardArea(null); }}
                    >
                      {TIPOS_EQUIPO.find(t => t.value === dashboardTipo)?.label || dashboardTipo}
                    </span>
                  </>
                )}
                {dashboardArea && (
                  <>
                    <span>/</span>
                    <span style={{ fontWeight: 'bold', color: '#475569' }}>{dashboardArea}</span>
                  </>
                )}
              </div>

              {(dashboardTipo || dashboardArea) && (
                <button
                  onClick={() => {
                    if (dashboardArea) {
                      setDashboardArea(null);
                    } else if (dashboardTipo) {
                      setDashboardTipo(null);
                    }
                  }}
                  style={{
                    backgroundColor: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: '6px',
                    padding: '0.35rem 0.75rem', fontSize: '0.825rem', fontWeight: '600', cursor: 'pointer',
                    color: '#475569', transition: 'all 0.15s'
                  }}
                  onMouseOver={e => e.currentTarget.style.backgroundColor = '#E2E8F0'}
                  onMouseOut={e => e.currentTarget.style.backgroundColor = '#F1F5F9'}
                >
                  Volver Atras
                </button>
              )}
            </div>

            {/* NIVEL 1: POR TIPO DE EQUIPO */}
            {!dashboardTipo && (
              <div>
                <p style={{ fontSize: '0.875rem', color: '#64748B', marginBottom: '1rem', marginTop: 0 }}>Selecciona un tipo de equipo para ver su distribución por área:</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem' }}>
                  {Object.entries(
                    todosLosEquipos.reduce((acc, curr) => {
                      const t = curr.tipo || 'otro';
                      acc[t] = (acc[t] || 0) + 1;
                      return acc;
                    }, {})
                  ).map(([tipo, count]) => {
                    const eqMeta = TIPOS_EQUIPO.find(t => t.value === tipo);
                    const label = eqMeta?.label || tipo;
                    const IconComp = eqMeta?.icon || FaLaptop;
                    return (
                      <div
                        key={tipo}
                        onClick={() => setDashboardTipo(tipo)}
                        style={{
                          backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px',
                          padding: '1rem', cursor: 'pointer', textAlign: 'center', transition: 'all 0.2s',
                          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem'
                        }}
                        onMouseOver={e => { e.currentTarget.style.borderColor = '#691B31'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                        onMouseOut={e => { e.currentTarget.style.borderColor = '#E2E8F0'; e.currentTarget.style.transform = 'none'; }}
                      >
                        <div style={{ color: '#691B31', fontSize: '1.5rem' }}><IconComp /></div>
                        <div style={{ fontSize: '0.9rem', fontWeight: '700', color: '#334155', textTransform: 'capitalize' }}>{label}</div>
                        <div style={{ fontSize: '1.25rem', fontWeight: '800', color: '#0F172A' }}>{count}</div>
                      </div>
                    );
                  })}
                  {todosLosEquipos.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '1.5rem', gridColumn: '1 / -1', color: '#64748b' }}>No hay equipos registrados en el inventario.</div>
                  )}
                </div>
              </div>
            )}

            {/* NIVEL 2: DESGLOSE POR ÁREA */}
            {dashboardTipo && !dashboardArea && (
              <div>
                <p style={{ fontSize: '0.875rem', color: '#64748B', marginBottom: '1rem', marginTop: 0 }}>
                  Distribución de <strong>{TIPOS_EQUIPO.find(t => t.value === dashboardTipo)?.label || dashboardTipo}s</strong> por área. Selecciona una para ver especificaciones de hardware:
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem' }}>
                  {Object.entries(
                    todosLosEquipos
                      .filter(eq => eq.tipo === dashboardTipo)
                      .reduce((acc, curr) => {
                        const area = curr.areaUbicacion || 'Sin Ubicación';
                        acc[area] = (acc[area] || 0) + 1;
                        return acc;
                      }, {})
                  ).map(([area, count]) => (
                    <div
                      key={area}
                      onClick={() => setDashboardArea(area)}
                      style={{
                        backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px',
                        padding: '1rem', cursor: 'pointer', textAlign: 'center', transition: 'all 0.2s',
                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyItems: 'center', gap: '0.25rem'
                      }}
                      onMouseOver={e => { e.currentTarget.style.borderColor = '#691B31'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                      onMouseOut={e => { e.currentTarget.style.borderColor = '#E2E8F0'; e.currentTarget.style.transform = 'none'; }}
                    >
                      <div style={{ fontSize: '0.95rem', fontWeight: '700', color: '#334155' }}>{area}</div>
                      <div style={{ fontSize: '1.35rem', fontWeight: '800', color: '#691B31' }}>{count}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748B' }}>Ver Equipos</div>
                    </div>
                  ))}
                  {todosLosEquipos.filter(eq => eq.tipo === dashboardTipo).length === 0 && (
                    <div style={{ textAlign: 'center', padding: '1.5rem', gridColumn: '1 / -1', color: '#64748b' }}>No hay equipos de este tipo.</div>
                  )}
                </div>
              </div>
            )}

            {/* NIVEL 3: ESPECIFICACIONES DETALLADAS */}
            {dashboardTipo && dashboardArea && (
              <div>
                <p style={{ fontSize: '0.875rem', color: '#64748B', marginBottom: '1.25rem', marginTop: 0 }}>
                  Listado y especificaciones de hardware para <strong>{TIPOS_EQUIPO.find(t => t.value === dashboardTipo)?.label || dashboardTipo}s</strong> en <strong>{dashboardArea}</strong>:
                </p>
                <div style={{ overflowX: 'auto', border: '1px solid #E2E8F0', borderRadius: '8px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                        <th style={{ padding: '0.75rem 1rem', color: '#475569', fontWeight: '600' }}>No. Inv / Serie</th>
                        <th style={{ padding: '0.75rem 1rem', color: '#475569', fontWeight: '600' }}>Marca / Modelo</th>
                        <th style={{ padding: '0.75rem 1rem', color: '#475569', fontWeight: '600' }}>Responsable</th>
                        {['escritorio', 'laptop', 'servidor', 'tableta'].includes(dashboardTipo) && (
                          <>
                            <th style={{ padding: '0.75rem 1rem', color: '#475569', fontWeight: '600' }}>Memoria RAM</th>
                            <th style={{ padding: '0.75rem 1rem', color: '#475569', fontWeight: '600' }}>Almacenamiento</th>
                            <th style={{ padding: '0.75rem 1rem', color: '#475569', fontWeight: '600' }}>Procesador / SO</th>
                          </>
                        )}
                        {!['escritorio', 'laptop', 'servidor', 'tableta'].includes(dashboardTipo) && (
                          <th style={{ padding: '0.75rem 1rem', color: '#475569', fontWeight: '600' }}>Detalles</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {todosLosEquipos
                        .filter(eq => eq.tipo === dashboardTipo && (eq.areaUbicacion || 'Sin Ubicación') === dashboardArea)
                        .map(eq => (
                          <tr key={eq.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                            <td style={{ padding: '0.75rem 1rem', fontWeight: '500', color: '#1E293B' }}>
                              <div>Inv: {eq.numeroInventario || '—'}</div>
                              <div style={{ fontSize: '0.75rem', color: '#64748B' }}>S/N: {eq.numeroSerie || '—'}</div>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', color: '#334155' }}>
                              {eq.marca || '—'} {eq.modelo || '—'}
                            </td>
                            <td style={{ padding: '0.75rem 1rem', color: '#334155' }}>
                              {eq.responsable ? eq.responsable.toUpperCase() : '—'}
                              {eq.cargoResponsable && <div style={{ fontSize: '0.75rem', color: '#64748B' }}>{eq.cargoResponsable}</div>}
                            </td>
                            {['escritorio', 'laptop', 'servidor', 'tableta'].includes(dashboardTipo) && (
                              <>
                                <td style={{ padding: '0.75rem 1rem', color: '#0F172A', fontWeight: '600' }}>{eq.detalles?.ram || '—'}</td>
                                <td style={{ padding: '0.75rem 1rem', color: '#334155' }}>
                                  {eq.detalles?.almacenamiento || '—'}
                                  {eq.detalles?.tipoAlmacenamiento && <span style={{ fontSize: '0.75rem', color: '#64748B', marginLeft: '0.25rem' }}>({eq.detalles.tipoAlmacenamiento})</span>}
                                </td>
                                <td style={{ padding: '0.75rem 1rem', color: '#334155' }}>{eq.detalles?.procesador || eq.detalles?.sistemaOperativo || '—'}</td>
                              </>
                            )}
                            {!['escritorio', 'laptop', 'servidor', 'tableta'].includes(dashboardTipo) && (
                              <td style={{ padding: '0.75rem 1rem', color: '#64748B', fontSize: '0.8rem' }}>
                                {Object.entries(eq.detalles || {}).map(([k, v]) => (
                                  <div key={k}><strong>{k}:</strong> {String(v)}</div>
                                ))}
                                {Object.keys(eq.detalles || {}).length === 0 && 'Sin especificaciones'}
                              </td>
                            )}
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Buscar por responsable, número de inventario, serie, marca, modelo..."
          value={busqueda}
          onChange={(e) => { setBusqueda(e.target.value); setPagina(1); }}
          style={{ padding: '0.75rem 1.25rem', border: '1px solid #CBD5E1', borderRadius: '8px', flex: 1, minWidth: '300px', fontSize: '1rem', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}
        />
        <CustomFilterSelect
          value={filtroTipo}
          onChange={(val) => { setFiltroTipo(val); setPagina(1); }}
          opciones={TIPOS_EQUIPO}
          gruposOpciones={gruposOpciones}
        />
      </div>

      {cargando ? (
        <div style={{ textAlign: 'center', padding: '4rem', color: '#64748b', fontSize: '1.1rem' }}>Cargando inventario...</div>
      ) : (
        <div style={{ backgroundColor: 'white', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -2px rgba(0,0,0,0.05)', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '850px' }}>
            <thead style={{ backgroundColor: '#f1f5f9', color: '#475569', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              <tr>
                <th style={{ padding: '1.25rem' }}>Tipo</th>
                <th style={{ padding: '1.25rem' }}>Responsable</th>
                <th style={{ padding: '1.25rem' }}>Identificación</th>
                <th style={{ padding: '1.25rem' }}>Marca / Modelo</th>
                <th style={{ padding: '1.25rem' }}>Área</th>
                <th style={{ padding: '1.25rem' }}>Ubicación</th>
                <th style={{ padding: '1.25rem' }}>Estatus</th>
                <th style={{ padding: '1.25rem', textAlign: 'center' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {equipos.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8', fontSize: '1.1rem' }}>
                    No se encontraron equipos registrados.
                  </td>
                </tr>
              ) : (
                equipos.map((item) => (
                  <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9', transition: 'background-color 0.2s' }} onMouseOver={e => e.currentTarget.style.backgroundColor = '#f8fafc'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                    <td style={{ padding: '1.25rem' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#e0e7ff', color: '#4338ca', padding: '0.35rem 0.75rem', borderRadius: '9999px', fontSize: '0.85rem', fontWeight: '600', width: 'fit-content' }}>
                        {getIconForTipo(item.tipo)} {TIPOS_EQUIPO.find(t => t.value === item.tipo)?.label || item.tipo}
                      </span>
                      {item.tipo === 'otro' && Boolean(obtenerNombreOtro(item)) && (
                        <div style={{ marginTop: '0.4rem', fontSize: '0.85rem', fontWeight: '600', color: '#1e293b', wordBreak: 'break-word', maxWidth: '180px' }}>
                          {obtenerNombreOtro(item)}
                        </div>
                      )}
                      {item.equipoPrincipalId && (
                        <div style={{ marginTop: '0.35rem', fontSize: '0.75rem', color: '#4338ca', display: 'flex', alignItems: 'center', gap: '0.25rem', fontWeight: '500' }}>
                          <FaLink size={10} />
                          {item.equipoPrincipal ? `Vinculado a ${item.equipoPrincipal.tipo || 'equipo'}` : 'Vinculado'}
                        </div>
                      )}
                      {item.componentes && item.componentes.length > 0 && (
                        <div style={{ marginTop: '0.35rem', fontSize: '0.75rem', color: '#047857', display: 'flex', alignItems: 'center', gap: '0.25rem', fontWeight: '600' }} title={item.componentes.map(c => `${c.tipo}: ${c.marca || ''} ${c.modelo || ''} (Inv: ${c.numeroInventario || c.numeroSerie || 'S/N'})`).join('\n')}>
                          <FaDesktop size={10} />
                          {item.componentes.length} periférico{item.componentes.length > 1 ? 's' : ''} vinculado{item.componentes.length > 1 ? 's' : ''}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '1.25rem' }}>
                      <div>
                        <div style={{ fontWeight: '600', color: '#1e293b' }}>{item.responsable ? item.responsable.toUpperCase() : 'N/A'}</div>
                        {item.cargoResponsable && (
                          <div style={{ fontSize: '0.9rem', color: '#64748b' }}>{item.cargoResponsable}</div>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '1.25rem' }}>
                      <div style={{ fontWeight: '600', color: '#1e293b' }}>Inv: {item.numeroInventario || 'N/A'}</div>
                      <div style={{ fontSize: '0.9rem', color: '#64748b' }}>Serie: {item.numeroSerie || 'N/A'}</div>
                    </td>
                    <td style={{ padding: '1.25rem' }}>
                      <div style={{ fontWeight: '600', color: '#1e293b' }}>{item.marca || 'N/A'}</div>
                      <div style={{ fontSize: '0.9rem', color: '#64748b' }}>{item.modelo || 'N/A'}</div>
                      {Boolean(obtenerResumenSpecs(item.detalles)) && (
                        <div style={{
                          marginTop: '0.35rem',
                          fontSize: '0.75rem',
                          color: '#0369a1',
                          backgroundColor: '#f0f9ff',
                          border: '1px solid #bae6fd',
                          borderRadius: '4px',
                          padding: '0.2rem 0.45rem',
                          lineHeight: '1.3',
                          maxWidth: '260px'
                        }}>
                          {obtenerResumenSpecs(item.detalles)}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '1.25rem' }}>
                      <div style={{ color: '#334155', fontWeight: '500' }}>{item.direccion || 'N/A'}</div>
                    </td>
                    <td style={{ padding: '1.25rem' }}>
                      <div style={{ fontWeight: '600', color: '#1e293b' }}>{item.areaUbicacion || 'N/A'}</div>
                    </td>
                    <td style={{ padding: '1.25rem' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '0.25rem 0.75rem',
                        borderRadius: '9999px',
                        fontSize: '0.85rem',
                        fontWeight: '600',
                        backgroundColor: item.estatus === 'Refacciones' ? '#fee2e2' : item.estatus === 'Stock' ? '#fef3c7' : item.estatus === 'Baja' ? '#f1f5f9' : item.estatus === 'Mantenimiento' ? '#e0f2fe' : '#dcfce7',
                        color: item.estatus === 'Refacciones' ? '#991b1b' : item.estatus === 'Stock' ? '#92400e' : item.estatus === 'Baja' ? '#475569' : item.estatus === 'Mantenimiento' ? '#0369a1' : '#166534'
                      }}>
                        {item.estatus || 'Activo'}
                      </span>
                    </td>
                    <td style={{ padding: '1.25rem', textAlign: 'center' }}>
                      <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem' }}>
                        {item.equipoPrincipalId ? (
                          <button onClick={() => handleDesvincular(item)} title="Desvincular de equipo principal" style={{ backgroundColor: '#e0e7ff', border: 'none', color: '#4338ca', cursor: 'pointer', padding: '0.5rem', borderRadius: '6px', transition: 'background-color 0.2s' }}>
                            <FaUnlink size={16} />
                          </button>
                        ) : item.componentes && item.componentes.length > 0 ? (
                          <>
                            <button onClick={() => handleVincular(item)} title="Vincular más periféricos a este equipo" style={{ backgroundColor: '#dcfce7', border: 'none', color: '#16a34a', cursor: 'pointer', padding: '0.5rem', borderRadius: '6px', transition: 'background-color 0.2s' }}>
                              <FaLink size={16} />
                            </button>
                            <button onClick={() => handleDesvincularComponentes(item)} title="Desvincular periféricos asociados" style={{ backgroundColor: '#fee2e2', border: 'none', color: '#b91c1c', cursor: 'pointer', padding: '0.5rem', borderRadius: '6px', transition: 'background-color 0.2s' }}>
                              <FaUnlink size={16} />
                            </button>
                          </>
                        ) : (
                          <button onClick={() => handleVincular(item)} title={['escritorio', 'laptop', 'servidor'].includes((item.tipo || '').toLowerCase()) ? "Vincular periféricos a este equipo" : "Vincular a equipo principal"} style={{ backgroundColor: '#dcfce7', border: 'none', color: '#16a34a', cursor: 'pointer', padding: '0.5rem', borderRadius: '6px', transition: 'background-color 0.2s' }}>
                            <FaLink size={16} />
                          </button>
                        )}
                        {item.estatus === 'Activo' && (
                          <button
                            onClick={() => exportarResguardoWord(item)}
                            title="Generar Word de Resguardo (.docx)"
                            style={{
                              backgroundColor: '#eff6ff',
                              border: '1px solid #bfdbfe',
                              color: '#1d4ed8',
                              cursor: 'pointer',
                              padding: '0.5rem',
                              borderRadius: '6px',
                              transition: 'all 0.2s',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}
                            onMouseOver={e => e.currentTarget.style.backgroundColor = '#dbeafe'}
                            onMouseOut={e => e.currentTarget.style.backgroundColor = '#eff6ff'}
                          >
                            <FaFileWord size={16} />
                          </button>
                        )}
                        <button onClick={() => handleEditar(item)} title="Editar" style={{ backgroundColor: '#fef3c7', border: 'none', color: '#d97706', cursor: 'pointer', padding: '0.5rem', borderRadius: '6px', transition: 'background-color 0.2s' }}>
                          <FaEdit size={16} />
                        </button>
                        <button onClick={() => handleEliminar(item.id)} title="Eliminar" style={{ backgroundColor: '#fee2e2', border: 'none', color: '#dc2626', cursor: 'pointer', padding: '0.5rem', borderRadius: '6px', transition: 'background-color 0.2s' }}>
                          <FaTrashAlt size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.25rem', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
            <span style={{ fontSize: '0.9rem', color: '#64748b', fontWeight: '500' }}>
              Mostrando {((pagina - 1) * limite) + 1} a {Math.min(pagina * limite, total)} de {total}
            </span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                disabled={pagina === 1}
                onClick={() => setPagina(p => Math.max(1, p - 1))}
                style={{ padding: '0.5rem 1rem', border: '1px solid #cbd5e1', backgroundColor: 'white', borderRadius: '8px', cursor: pagina === 1 ? 'not-allowed' : 'pointer', color: '#475569', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              ><FaChevronLeft size={12} /> Anterior</button>
              <button
                disabled={pagina * limite >= total}
                onClick={() => setPagina(p => p + 1)}
                style={{ padding: '0.5rem 1rem', border: '1px solid #cbd5e1', backgroundColor: 'white', borderRadius: '8px', cursor: pagina * limite >= total ? 'not-allowed' : 'pointer', color: '#475569', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              >Siguiente <FaChevronRight size={12} /></button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL GENERAR RESGUARDO WORD */}
      {modalWordResguardo.abierto && modalWordResguardo.item && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 2500,
          padding: '1.25rem'
        }}>
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '760px',
            maxHeight: '92vh',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            overflow: 'hidden',
            position: 'relative'
          }}>
            {/* Header del Modal */}
            <div style={{
              padding: '1.25rem 1.75rem',
              backgroundColor: '#f8fafc',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{
                  backgroundColor: '#691B31',
                  color: 'white',
                  padding: '0.75rem',
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 6px rgba(105, 27, 49, 0.2)'
                }}>
                  <FaFileWord size={22} />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1e293b', margin: 0 }}>
                    Generar Resguardo Oficial (.docx)
                  </h2>
                  <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
                    Configure los datos del resguardante y accesorios incluidos para el documento oficial.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={cerrarModalWord}
                style={{
                  background: '#f1f5f9',
                  border: 'none',
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#64748b',
                  transition: 'all 0.2s'
                }}
                onMouseOver={e => { e.currentTarget.style.backgroundColor = '#e2e8f0'; e.currentTarget.style.color = '#1e293b'; }}
                onMouseOut={e => { e.currentTarget.style.backgroundColor = '#f1f5f9'; e.currentTarget.style.color = '#64748b'; }}
              >
                <FaTimes size={16} />
              </button>
            </div>

            {/* Contenido / Formulario */}
            <form onSubmit={handleConfirmarWord} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
              <div style={{ padding: '1.5rem 1.75rem', overflowY: 'auto', flex: 1 }}>
                
                {/* Banner informativo del equipo */}
                <div style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '1rem 1.25rem',
                  marginBottom: '1.25rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '1rem'
                }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
                      <span style={{
                        backgroundColor: '#e0e7ff',
                        color: '#3730a3',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '0.2rem 0.55rem',
                        borderRadius: '6px',
                        textTransform: 'uppercase'
                      }}>
                        {modalWordResguardo.item.tipo || 'EQUIPO'}
                      </span>
                      <span style={{ fontWeight: 800, color: '#1e293b', fontSize: '1rem', wordBreak: 'break-word' }}>
                        {modalWordResguardo.tituloEquipo}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#64748b', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                      <span>Serie: <strong style={{ color: '#1e293b' }}>{modalWordResguardo.item.numeroSerie || 'S/S'}</strong></span>
                      <span>•</span>
                      <span>Inv: <strong style={{ color: '#1e293b' }}>{modalWordResguardo.item.numeroInventario || 'S/N'}</strong></span>
                      {modalWordResguardo.item.areaUbicacion && (
                        <>
                          <span>•</span>
                          <span>Ubicación: <strong style={{ color: '#1e293b' }}>{modalWordResguardo.item.areaUbicacion}</strong></span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* 1. Resguardante con Autocomplete oficial */}
                <div style={{ marginBottom: '1.25rem' }}>
                  <label style={labelStyle}>
                    1. Persona que recibe en resguardo *
                  </label>
                  <PersonalAutocomplete
                    value={modalWordResguardo.resguardante}
                    onChange={val => setModalWordResguardo(prev => ({ ...prev, resguardante: val }))}
                    onSelect={emp => {
                      setModalWordResguardo(prev => ({
                        ...prev,
                        resguardante: emp.nombre,
                        cargo: emp.cargo || prev.cargo,
                        direccion: emp.direccion || prev.direccion
                      }));
                    }}
                    placeholder="Buscar o escribir nombre del resguardante..."
                  />
                </div>

                {/* 2 y 3. Cargo y Dirección en 2 columnas */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
                  <div>
                    <label style={labelStyle}>2. Cargo</label>
                    <select
                      value={modalWordResguardo.cargo}
                      onChange={e => setModalWordResguardo(prev => ({ ...prev, cargo: e.target.value }))}
                      style={{ ...inputStyle, cursor: 'pointer' }}
                    >
                      <option value="">-- Seleccionar Cargo --</option>
                      {CARGOS_NORMALIZADOS.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                      {modalWordResguardo.cargo && !CARGOS_NORMALIZADOS.includes(modalWordResguardo.cargo) && (
                        <option value={modalWordResguardo.cargo}>{modalWordResguardo.cargo}</option>
                      )}
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>3. Dirección / Área</label>
                    <select
                      value={modalWordResguardo.direccion}
                      onChange={e => setModalWordResguardo(prev => ({ ...prev, direccion: e.target.value }))}
                      style={{ ...inputStyle, cursor: 'pointer' }}
                    >
                      <option value="">-- Seleccionar Dirección --</option>
                      {DIRECCIONES_SITMAH.map(d => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                      {modalWordResguardo.direccion && !DIRECCIONES_SITMAH.includes(modalWordResguardo.direccion) && (
                        <option value={modalWordResguardo.direccion}>{modalWordResguardo.direccion}</option>
                      )}
                    </select>
                  </div>
                </div>

                {/* 4. Accesorios y Equipamiento incluido con chips interactivos */}
                <div style={{ marginBottom: '1.25rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.4rem' }}>
                    <label style={{ ...labelStyle, marginBottom: 0 }}>
                      4. Accesorios y equipamiento incluido
                    </label>
                    <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                      (Haz clic en los botones para agregar rápido)
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.6rem' }}>
                    {modalWordResguardo.accesoriosSugeridos.map(acc => {
                      const yaAgregado = modalWordResguardo.accesorios.includes(`• ${acc}`);
                      return (
                        <button
                          key={acc}
                          type="button"
                          onClick={() => {
                            const line = `• ${acc}`;
                            setModalWordResguardo(prev => {
                              if (prev.accesorios.includes(line)) {
                                const nuevo = prev.accesorios
                                  .split('\n')
                                  .filter(l => l.trim() !== line)
                                  .join('\n')
                                  .trim();
                                return { ...prev, accesorios: nuevo };
                              } else {
                                return {
                                  ...prev,
                                  accesorios: prev.accesorios.trim() ? `${prev.accesorios.trim()}\n${line}` : line
                                };
                              }
                            });
                          }}
                          style={{
                            padding: '0.35rem 0.75rem',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            borderRadius: '6px',
                            border: yaAgregado ? '1.5px solid #691B31' : '1px solid #cbd5e1',
                            backgroundColor: yaAgregado ? '#fdf2f4' : '#f8fafc',
                            color: yaAgregado ? '#691B31' : '#334155',
                            cursor: 'pointer',
                            transition: 'all 0.15s',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem'
                          }}
                          onMouseOver={e => {
                            if (!yaAgregado) {
                              e.currentTarget.style.backgroundColor = '#f1f5f9';
                              e.currentTarget.style.borderColor = '#94a3b8';
                            }
                          }}
                          onMouseOut={e => {
                            if (!yaAgregado) {
                              e.currentTarget.style.backgroundColor = '#f8fafc';
                              e.currentTarget.style.borderColor = '#cbd5e1';
                            }
                          }}
                        >
                          {yaAgregado ? <FaCheck size={9} style={{ marginRight: '0.25rem' }} /> : <FaPlus size={9} style={{ marginRight: '0.25rem' }} />} {acc}
                        </button>
                      );
                    })}
                  </div>

                  <textarea
                    value={modalWordResguardo.accesorios}
                    onChange={e => setModalWordResguardo(prev => ({ ...prev, accesorios: e.target.value }))}
                    style={{
                      ...inputStyle,
                      minHeight: '85px',
                      resize: 'vertical',
                      fontFamily: 'inherit',
                      lineHeight: '1.5'
                    }}
                    placeholder="Ej.&#10;• Cargador original y cable USB&#10;• Lápiz óptico (Stylus)&#10;• Funda protectora"
                  />
                </div>

                {/* 5. Observaciones adicionales */}
                <div>
                  <label style={labelStyle}>5. Observaciones adicionales (Opcional)</label>
                  <textarea
                    value={modalWordResguardo.observaciones}
                    onChange={e => setModalWordResguardo(prev => ({ ...prev, observaciones: e.target.value }))}
                    style={{
                      ...inputStyle,
                      minHeight: '60px',
                      resize: 'vertical',
                      fontFamily: 'inherit',
                      lineHeight: '1.5'
                    }}
                    placeholder="Ej. Equipo en buen estado, pantalla sin rayaduras..."
                  />
                </div>

              </div>

              {/* Footer con botones oficiales del sistema */}
              <div style={{
                padding: '1.25rem 1.75rem',
                backgroundColor: '#f8fafc',
                borderTop: '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '1rem',
                alignItems: 'center'
              }}>
                <button
                  type="button"
                  onClick={cerrarModalWord}
                  style={{
                    padding: '0.75rem 1.75rem',
                    border: '1px solid #cbd5e1',
                    backgroundColor: 'white',
                    color: '#475569',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontWeight: '600',
                    fontSize: '0.95rem',
                    transition: 'all 0.2s'
                  }}
                  onMouseOver={e => e.currentTarget.style.backgroundColor = '#f1f5f9'}
                  onMouseOut={e => e.currentTarget.style.backgroundColor = 'white'}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={generandoWord}
                  style={{
                    padding: '0.75rem 2rem',
                    border: 'none',
                    backgroundColor: '#691B31',
                    color: 'white',
                    borderRadius: '8px',
                    cursor: generandoWord ? 'not-allowed' : 'pointer',
                    fontWeight: '600',
                    fontSize: '0.95rem',
                    boxShadow: '0 4px 6px rgba(105, 27, 49, 0.25)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.55rem',
                    transition: 'all 0.2s'
                  }}
                  onMouseOver={e => { if (!generandoWord) e.currentTarget.style.backgroundColor = '#8a2441'; }}
                  onMouseOut={e => { if (!generandoWord) e.currentTarget.style.backgroundColor = '#691B31'; }}
                >
                  <FaFileWord size={18} />
                  {generandoWord ? 'Generando Word...' : 'Generar y Descargar Word'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE REGISTRO */}
      {modalAbierto && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 2000, padding: '1rem' }}>
          <div className="modal-container-custom">
            <button type="button" onClick={() => { setModalAbierto(false); resetForm(); }} style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', border: 'none', background: '#f1f5f9', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', cursor: 'pointer', color: '#64748b', transition: 'background-color 0.2s' }} onMouseOver={e => e.currentTarget.style.backgroundColor = '#e2e8f0'} onMouseOut={e => e.currentTarget.style.backgroundColor = '#f1f5f9'}>
              <FaTimes size={16} />
            </button>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#1e293b', marginBottom: equipoPrincipalInfo ? '1rem' : '2rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {editandoId ? 'Actualizar Equipo' : 'Registrar Nuevo Equipo'}
            </h2>

            {equipoPrincipalInfo && (
              <div style={{
                backgroundColor: '#eef2ff',
                border: '1px solid #c7d2fe',
                borderRadius: '10px',
                padding: '0.85rem 1.15rem',
                marginBottom: '1.75rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                color: '#3730a3',
                fontSize: '0.9rem'
              }}>
                <div style={{
                  backgroundColor: '#4f46e5',
                  color: 'white',
                  borderRadius: '50%',
                  width: '28px',
                  height: '28px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <FaLink size={14} />
                </div>
                <div style={{ flex: 1, lineHeight: '1.4' }}>
                  <div style={{ fontWeight: 700, color: '#1e1b4b', marginBottom: '0.15rem' }}>
                    Equipo Vinculado
                  </div>
                  <div>
                    {equipoPrincipalInfo.tipo || equipoPrincipalInfo.marca || equipoPrincipalInfo.numeroInventario ? (
                      <>
                        Este equipo está vinculado a: <strong>{equipoPrincipalInfo.tipo || 'Equipo'} {equipoPrincipalInfo.marca || ''} {equipoPrincipalInfo.modelo || ''}</strong>
                        {equipoPrincipalInfo.numeroInventario ? ` (Inv: ${equipoPrincipalInfo.numeroInventario})` : ''}
                        {equipoPrincipalInfo.numeroSerie ? ` (S/N: ${equipoPrincipalInfo.numeroSerie})` : ''}.
                      </>
                    ) : (
                      <>Este equipo está vinculado a su equipo principal.</>
                    )}
                    {' '}Al guardar los cambios, <strong>seguirá vinculado</strong>. Solo se desvinculará si usas el botón específico de desvincular.
                  </div>
                </div>
              </div>
            )}
            <form onSubmit={handleGuardar} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              <div style={{ marginBottom: '2rem' }}>
                <label style={labelStyle}>Tipo de Equipo *</label>
                <CustomEquipmentSelect
                  value={form.tipo}
                  onChange={(nuevoTipo) => {
                    setForm(prev => ({ ...prev, tipo: nuevoTipo, detalles: {} }));
                  }}
                  opciones={TIPOS_EQUIPO}
                  gruposOpciones={gruposOpciones}
                />
                {form.tipo === 'otro' && (
                  <div style={{ marginTop: '1.25rem' }}>
                    <label style={labelStyle}>Especificar Tipo / Nombre de Equipo *</label>
                    <input
                      type="text"
                      value={form.detalles?.nombre || ''}
                      onChange={e => setForm({ ...form, detalles: { ...form.detalles, nombre: e.target.value } })}
                      style={inputStyle}
                      placeholder="Ej. Servidor NAS, Consola, Pantalla Interactiva, etc."
                      required
                    />
                  </div>
                )}
              </div>

              {form.tipo ? (
                <>
                  <div className="inventario-grid-2col">
                    {/* Campos Base */}
                    <div>
                      <label style={labelStyle}>Marca</label>
                      <input type="text" value={form.marca} onChange={e => setForm({ ...form, marca: e.target.value })} style={inputStyle} list="marcas-list" />
                      <datalist id="marcas-list">
                        {marcasUnicas.filter(m => m.toLowerCase().includes(form.marca?.toLowerCase() || '')).slice(0, 5).map(m => <option key={m} value={m} />)}
                      </datalist>
                    </div>
                    <div>
                      <label style={labelStyle}>Modelo</label>
                      <input type="text" value={form.modelo} onChange={e => setForm({ ...form, modelo: e.target.value })} style={inputStyle} list="modelos-list" />
                      <datalist id="modelos-list">
                        {modelosUnicos.filter(m => m.toLowerCase().includes(form.modelo?.toLowerCase() || '')).slice(0, 5).map(m => <option key={m} value={m} />)}
                      </datalist>
                    </div>

                    {!sinInventario && (
                      <div>
                        <label style={labelStyle}>No. Inventario</label>
                        <input type="text" value={form.numeroInventario} onChange={e => setForm({ ...form, numeroInventario: e.target.value })} style={inputStyle} list="inventarios-list" />
                        <datalist id="inventarios-list">
                          {inventariosUnicos.filter(i => i.toLowerCase().includes(form.numeroInventario?.toLowerCase() || '')).slice(0, 5).map(i => <option key={i} value={i} />)}
                        </datalist>
                      </div>
                    )}
                    <div>
                      <label style={labelStyle}>No. Serie</label>
                      <input type="text" value={form.numeroSerie} onChange={e => setForm({ ...form, numeroSerie: e.target.value })} style={inputStyle} list="series-list" />
                      <datalist id="series-list">
                        {seriesUnicas.filter(s => s.toLowerCase().includes(form.numeroSerie?.toLowerCase() || '')).slice(0, 5).map(s => <option key={s} value={s} />)}
                      </datalist>
                    </div>

                    {!editandoId && (
                      <div>
                        <label style={labelStyle}>
                          Cantidad de unidades *
                          <span style={{ fontSize: '11px', color: '#6b7280', fontWeight: 'normal', marginLeft: '6px' }}>
                            (Crea registros individuales independientes)
                          </span>
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="100"
                          value={form.cantidad !== undefined ? form.cantidad : 1}
                          onChange={e => {
                            const val = e.target.value;
                            if (val === '') {
                              setForm(prev => ({ ...prev, cantidad: '' }));
                            } else {
                              const num = parseInt(val, 10);
                              setForm(prev => ({ ...prev, cantidad: isNaN(num) ? '' : num }));
                            }
                          }}
                          onFocus={e => e.target.select()}
                          onBlur={() => {
                            if (!form.cantidad || Number(form.cantidad) < 1) {
                              setForm(prev => ({ ...prev, cantidad: 1 }));
                            } else if (Number(form.cantidad) > 100) {
                              setForm(prev => ({ ...prev, cantidad: 100 }));
                            }
                          }}
                          style={inputStyle}
                          required
                        />
                      </div>
                    )}

                    <div>
                      <label style={labelStyle}>Área *</label>
                      <select
                        value={form.direccion}
                        onChange={e => setForm({ ...form, direccion: e.target.value })}
                        style={{ ...inputStyle, cursor: 'pointer' }}
                        required
                      >
                        <option value="">-- Seleccionar Área --</option>
                        {DIRECCIONES_SITMAH.map(a => (
                          <option key={a} value={a}>{a}</option>
                        ))}
                        {form.direccion && !DIRECCIONES_SITMAH.includes(form.direccion) && (
                          <option value={form.direccion}>{form.direccion}</option>
                        )}
                      </select>
                    </div>

                    <div>
                      <label style={labelStyle}>Ubicación *</label>
                      <select
                        value={form.areaUbicacion}
                        onChange={e => setForm({ ...form, areaUbicacion: e.target.value })}
                        style={{ ...inputStyle, cursor: 'pointer' }}
                        required
                      >
                        <option value="">-- Seleccionar Ubicación --</option>
                        {['camara', 'terminal_multibiometrica'].includes(form.tipo) ? (
                          <>
                            <optgroup label="Sedes">
                              {sedesList.map(s => (
                                <option key={`sede-${s}`} value={s}>{s}</option>
                              ))}
                            </optgroup>
                            <optgroup label="Estaciones / Paraderos">
                              {estacionesList.map(e => {
                                const val = typeof e === 'string' ? e : e.nombre;
                                return <option key={`est-${val}`} value={val}>{val}</option>;
                              })}
                            </optgroup>
                          </>
                        ) : (
                          sedesList.map(s => (
                            <option key={`sede-${s}`} value={s}>{s}</option>
                          ))
                        )}
                      </select>
                    </div>

                    <div>
                      <label style={labelStyle}>Procedencia</label>
                      <select
                        value={form.procedencia}
                        onChange={e => setForm({ ...form, procedencia: e.target.value })}
                        style={{ ...inputStyle, cursor: 'pointer' }}
                      >
                        <option value="">-- Seleccionar Procedencia --</option>
                        <option value="Gobierno del Estado">Gobierno del Estado</option>
                        <option value="Donacion">Donación</option>
                        <option value="Fideicomiso">Fideicomiso</option>
                        <option value="Recurso Propio">Recurso Propio</option>
                        <option value="Rentado">Rentado</option>
                      </select>
                    </div>

                    <div>
                      <label style={labelStyle}>Estatus</label>
                      <select
                        value={form.estatus}
                        onChange={e => setForm({ ...form, estatus: e.target.value })}
                        style={{ ...inputStyle, cursor: 'pointer' }}
                      >
                        <option value="Activo">Activo</option>
                        <option value="Stock">Stock</option>
                        <option value="Refacciones">Refacciones</option>
                        <option value="Baja">Baja</option>
                        <option value="Mantenimiento">Mantenimiento</option>
                      </select>
                    </div>

                    {form.estatus === 'Refacciones' && (
                      <div>
                        <label style={labelStyle}>Motivo de baja</label>
                        <select
                          value={form.detalles?.motivoBaja || ''}
                          onChange={e => setForm({ ...form, detalles: { ...form.detalles, motivoBaja: e.target.value } })}
                          style={{ ...inputStyle, cursor: 'pointer' }}
                        >
                          <option value="">-- Seleccionar motivo --</option>
                          <option value="Robo">Robo</option>
                          <option value="Siniestro">Siniestro</option>
                          <option value="Vandalismo">Vandalismo</option>
                        </select>
                      </div>
                    )}

                    {form.estatus === 'Refacciones' && ['Siniestro', 'Robo', 'Vandalismo'].includes(form.detalles?.motivoBaja) && (
                      <>
                        {['Robo', 'Vandalismo'].includes(form.detalles?.motivoBaja) && (
                          <div>
                            <label style={labelStyle}>¿Carpeta de investigación?</label>
                            <select
                              value={form.detalles?.carpetaInvestigacion || ''}
                              onChange={e => setForm({ ...form, detalles: { ...form.detalles, carpetaInvestigacion: e.target.value } })}
                              style={{ ...inputStyle, cursor: 'pointer' }}
                            >
                              <option value="">-- Seleccionar --</option>
                              <option value="Si">Sí</option>
                              <option value="No">No</option>
                            </select>
                          </div>
                        )}
                        <div style={{ gridColumn: '1 / -1' }}>
                          <label style={labelStyle}>Observaciones</label>
                          <textarea
                            value={form.detalles?.observacionesBaja || ''}
                            onChange={e => setForm({ ...form, detalles: { ...form.detalles, observacionesBaja: e.target.value } })}
                            style={{ ...inputStyle, minHeight: '80px', resize: 'vertical' }}
                            placeholder={form.detalles?.motivoBaja === 'Siniestro' ? 'Especifica los detalles del siniestro aquí...' : 'Escribe las observaciones aquí...'}
                          />
                        </div>
                      </>
                    )}

                    {/* Campos Responsable (Para todos los equipos) */}
                    <div>
                      <label style={labelStyle}>Responsable del equipo</label>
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
                        style={inputStyle}
                        placeholder="Escribe o selecciona un responsable..."
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Cargo del responsable</label>
                      <select
                        value={form.cargoResponsable}
                        onChange={e => setForm({ ...form, cargoResponsable: e.target.value })}
                        style={{ ...inputStyle, cursor: 'pointer' }}
                      >
                        <option value="">-- Seleccionar Cargo --</option>
                        {CARGOS_NORMALIZADOS.map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Detalles Técnicos Dinámicos */}
                  <div style={{ padding: '1.75rem', backgroundColor: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '2rem' }}>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: '700', color: '#334155', marginBottom: '1.5rem', borderBottom: '1px solid #cbd5e1', paddingBottom: '0.5rem' }}>Especificaciones Técnicas</h3>

                    <div className="inventario-grid-spec">
                      {tieneMAC && (
                        <div><label style={labelStyle}>Dirección MAC</label><input type="text" value={form.detalles.mac || ''} onChange={e => handleDetalleChange('mac', e.target.value)} style={inputStyle} placeholder="00:00:00:00:00:00" /></div>
                      )}
                      {tieneIP && (
                        <div><label style={labelStyle}>IP Predeterminada</label><input type="text" value={form.detalles.ipPredeterminada || ''} onChange={e => handleDetalleChange('ipPredeterminada', e.target.value)} style={inputStyle} placeholder="192.168.1.1" /></div>
                      )}

                      {tienePuertosRed && (
                        <>
                          {['switch', 'firewall', 'router'].includes(form.tipo) && <div><label style={labelStyle}>Puertos WAN</label><input type="number" value={form.detalles.puertosWan || ''} onChange={e => handleDetalleChange('puertosWan', e.target.value)} style={inputStyle} /></div>}
                          <div><label style={labelStyle}>Puertos LAN</label><input type="number" value={form.detalles.puertosLan || ''} onChange={e => handleDetalleChange('puertosLan', e.target.value)} style={inputStyle} /></div>
                          {['switch', 'firewall', 'router'].includes(form.tipo) && (
                            <>
                              <div><label style={labelStyle}>Puertos USB</label><input type="number" value={form.detalles.puertosUsb || ''} onChange={e => handleDetalleChange('puertosUsb', e.target.value)} style={inputStyle} /></div>
                              <div><label style={labelStyle}>Puertos Consola</label><input type="number" value={form.detalles.puertosConsola || ''} onChange={e => handleDetalleChange('puertosConsola', e.target.value)} style={inputStyle} /></div>
                            </>
                          )}
                        </>
                      )}

                      {tieneAlmacenamiento && (
                        <>
                          <CustomSpecSelect
                            label="Almacenamiento (Capacidad)"
                            value={form.detalles.almacenamiento || ''}
                            options={['64GB', '128GB', '256GB', '512GB', '1TB', '2TB']}
                            onChange={val => handleDetalleChange('almacenamiento', val)}
                            placeholder="Ej: 500GB SSD"
                          />
                          <CustomSpecSelect
                            label="Memoria RAM"
                            value={form.detalles.ram || ''}
                            options={['4GB', '8GB', '16GB', '32GB', '64GB']}
                            onChange={val => handleDetalleChange('ram', val)}
                            placeholder="Ej: 12GB DDR4"
                          />
                          {['escritorio', 'laptop'].includes(form.tipo) && (
                            <CustomSpecSelect
                              label="Tipo de Almacenamiento"
                              value={form.detalles.tipoAlmacenamiento || ''}
                              options={['SSD', 'HDD', 'M.2 NVMe', 'M.2 SATA']}
                              onChange={val => handleDetalleChange('tipoAlmacenamiento', val)}
                              placeholder="Ej: SSD + HDD"
                            />
                          )}
                        </>
                      )}

                      {tieneProcesador && (
                        <div>
                          <label style={labelStyle}>Procesador</label>
                          <input 
                            type="text" 
                            value={form.detalles.procesador || ''} 
                            onChange={e => handleDetalleChange('procesador', e.target.value)} 
                            style={inputStyle} 
                            placeholder="Ej: Intel Core i7-13620H" 
                            list="procesadores-list"
                          />
                          <datalist id="procesadores-list">
                            {procesadoresUnicos.filter(p => p.toLowerCase().includes(form.detalles?.procesador?.toLowerCase() || '')).slice(0, 5).map(p => <option key={p} value={p} />)}
                          </datalist>
                        </div>
                      )}

                      {['escritorio', 'laptop', 'celular', 'tableta'].includes(form.tipo) && (
                        <CustomSpecSelect
                          label="Sistema Operativo"
                          value={form.detalles.sistemaOperativo || ''}
                          options={['Windows 10 Pro', 'Windows 11 Pro', 'Linux Ubuntu', 'Linux Debian', 'macOS', 'Android', 'iOS']}
                          onChange={val => handleDetalleChange('sistemaOperativo', val)}
                          placeholder="Ej: Windows Server 2022"
                        />
                      )}

                      {['escritorio', 'laptop'].includes(form.tipo) && (
                        <>
                          <div>
                            <label style={labelStyle}>Tarjeta Gráfica</label>
                            <input 
                              type="text" 
                              value={form.detalles.tarjetaGrafica || ''} 
                              onChange={e => handleDetalleChange('tarjetaGrafica', e.target.value)} 
                              style={inputStyle} 
                              placeholder="Ej: NVIDIA GeForce RTX 4060" 
                              list="graficas-list"
                            />
                            <datalist id="graficas-list">
                              {graficasUnicas.filter(g => g.toLowerCase().includes(form.detalles?.tarjetaGrafica?.toLowerCase() || '')).slice(0, 5).map(g => <option key={g} value={g} />)}
                            </datalist>
                          </div>
                          <div><label style={labelStyle}>Conectividad de Red</label>
                            <select value={form.detalles.red || ''} onChange={e => handleDetalleChange('red', e.target.value)} style={inputStyle}>
                              <option value="">-- Seleccionar --</option>
                              <option value="wifi">Solo Wi-Fi</option>
                              <option value="ethernet">Solo Ethernet</option>
                              <option value="ambos">Ambos</option>
                            </select>
                          </div>
                        </>
                      )}

                      {['camara', 'dvr'].includes(form.tipo) && (
                        <CustomSpecSelect
                          label="Megapíxeles (MP)"
                          value={form.detalles.megapixeles || ''}
                          options={['2MP', '4MP', '5MP', '8MP (4K)']}
                          onChange={val => handleDetalleChange('megapixeles', val)}
                          placeholder="Ej: 3MP"
                        />
                      )}



                      {form.tipo === 'dvr' && (
                        <CustomSpecSelect
                          label="Tipo (Análogo, IP)"
                          value={form.detalles.tipoDvr || ''}
                          options={['Análogo', 'IP', 'Híbrido']}
                          onChange={val => handleDetalleChange('tipoDvr', val)}
                          placeholder="Ej: NVR IP"
                        />
                      )}

                      {form.tipo === 'impresora' && (
                        <>
                          <CustomSpecSelect
                            label="Tipo (Monocromática o Color)"
                            value={form.detalles.tipoColor || ''}
                            options={['Monocromática', 'Color']}
                            onChange={val => handleDetalleChange('tipoColor', val)}
                            placeholder="Ej: Monocromática Láser"
                          />
                          <CustomSpecSelect
                            label="Propiedad (Rentada / SITRAC-H)"
                            value={form.detalles.propiedad || ''}
                            options={['Rentada', 'SITRAC-H']}
                            onChange={val => handleDetalleChange('propiedad', val)}
                            placeholder="Ej: En comodato"
                          />
                        </>
                      )}

                      {form.tipo === 'pantalla' && (
                        <CustomSpecSelect
                          label="Pulgadas"
                          value={form.detalles.pulgadas || ''}
                          options={['24"', '27"', '32"', '43"', '55"', '65"', '75"']}
                          onChange={val => handleDetalleChange('pulgadas', val)}
                          placeholder='Ej: 21.5"'
                        />
                      )}

                      {form.tipo === 'videowall' && (
                        <div><label style={labelStyle}>Pantallas Asignadas</label><input type="text" value={form.detalles.pantallasAsignadas || ''} onChange={e => handleDetalleChange('pantallasAsignadas', e.target.value)} style={inputStyle} /></div>
                      )}

                      {['internet', 'telefono'].includes(form.tipo) && (
                        <>
                          <CustomSpecSelect
                            label="Compañía Proveedora"
                            value={form.detalles.compania || ''}
                            options={['Telmex', 'Totalplay', 'Izzi', 'Megacable']}
                            onChange={val => handleDetalleChange('compania', val)}
                            placeholder="Ej: Telcel"
                          />
                          <div><label style={labelStyle}>Número de Teléfono</label><input type="text" value={form.detalles.numeroTelefono || ''} onChange={e => handleDetalleChange('numeroTelefono', e.target.value)} style={inputStyle} /></div>
                        </>
                      )}

                      {form.tipo === 'internet' && (
                        <>
                          <div><label style={labelStyle}>Módem Asignado</label><input type="text" value={form.detalles.modem || ''} onChange={e => handleDetalleChange('modem', e.target.value)} style={inputStyle} /></div>
                          <div><label style={labelStyle}>IP Fija</label><input type="text" value={form.detalles.ipFija || ''} onChange={e => handleDetalleChange('ipFija', e.target.value)} style={inputStyle} /></div>
                          <div><label style={labelStyle}>Megas de Velocidad</label><input type="text" value={form.detalles.megas || ''} onChange={e => handleDetalleChange('megas', e.target.value)} style={inputStyle} /></div>
                        </>
                      )}

                      {form.tipo === 'aire' && (
                        <div><label style={labelStyle}>Tonelaje</label><input type="text" value={form.detalles.tonelaje || ''} onChange={e => handleDetalleChange('tonelaje', e.target.value)} style={inputStyle} /></div>
                      )}

                      {form.tipo === 'ram' && (
                        <>
                          <div>
                            <label style={labelStyle}>Para equipo</label>
                            <input type="text" value={form.detalles.paraEquipo || ''} onChange={e => handleDetalleChange('paraEquipo', e.target.value)} style={inputStyle} list="para-equipo-list" placeholder="Ej: Escritorio, Laptop, Mac..." />
                            <datalist id="para-equipo-list">
                              <option value="Escritorio" />
                              <option value="Laptop" />
                              <option value="Mac" />
                            </datalist>
                          </div>
                          <div>
                            <label style={labelStyle}>Tipo de Memoria</label>
                            <input type="text" value={form.detalles.tipoDDR || ''} onChange={e => handleDetalleChange('tipoDDR', e.target.value)} style={inputStyle} list="tipo-ddr-list" placeholder="Ej: DDR4, DDR5..." />
                            <datalist id="tipo-ddr-list">
                              <option value="DDR3" />
                              <option value="DDR4" />
                              <option value="DDR5" />
                            </datalist>
                          </div>
                          <div>
                            <label style={labelStyle}>Capacidad</label>
                            <input type="text" value={form.detalles.capacidad || ''} onChange={e => handleDetalleChange('capacidad', e.target.value)} style={inputStyle} list="capacidad-ram-list" placeholder="Ej: 8 GB, 16 GB..." />
                            <datalist id="capacidad-ram-list">
                              <option value="1 GB" />
                              <option value="2 GB" />
                              <option value="4 GB" />
                              <option value="8 GB" />
                              <option value="16 GB" />
                              <option value="32 GB" />
                            </datalist>
                          </div>
                        </>
                      )}

                      {form.tipo === 'almacenamiento' && (
                        <>
                          <div>
                            <label style={labelStyle}>Tipo de Almacenamiento</label>
                            <input type="text" value={form.detalles.tipoDisco || ''} onChange={e => handleDetalleChange('tipoDisco', e.target.value)} style={inputStyle} list="tipo-disco-list" placeholder="Ej: SSD, HDD, M.2..." />
                            <datalist id="tipo-disco-list">
                              <option value="SSD" />
                              <option value="HDD" />
                              <option value="M.2" />
                              <option value="NVMe" />
                            </datalist>
                          </div>
                          <div>
                            <label style={labelStyle}>Para equipo</label>
                            <input type="text" value={form.detalles.paraEquipo || ''} onChange={e => handleDetalleChange('paraEquipo', e.target.value)} style={inputStyle} list="para-equipo-list" placeholder="Ej: Escritorio, Laptop, Mac..." />
                          </div>
                          <div>
                            <label style={labelStyle}>Capacidad</label>
                            <input type="text" value={form.detalles.capacidad || ''} onChange={e => handleDetalleChange('capacidad', e.target.value)} style={inputStyle} list="capacidad-almacenamiento-list" placeholder="Ej: 500 GB, 1 TB..." />
                            <datalist id="capacidad-almacenamiento-list">
                              <option value="256 GB" />
                              <option value="512 GB" />
                              <option value="1 TB" />
                              <option value="2 TB" />
                            </datalist>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '0.5rem' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                              <input type="checkbox" checked={form.detalles.esExterno || false} onChange={e => handleDetalleChange('esExterno', e.target.checked)} style={{ width: '1.2rem', height: '1.2rem', accentColor: '#0f766e' }} />
                              <span style={{ fontWeight: '500', color: '#334155' }}>¿Es un disco externo?</span>
                            </label>
                          </div>
                        </>
                      )}

                    </div>
                  </div>

                  {/* PERIFÉRICOS (ESCRITORIO Y LAPTOP) */}
                  {['escritorio', 'laptop'].includes(form.tipo) && (
                    <div style={{ padding: '1.75rem', backgroundColor: '#f0fdfa', borderRadius: '12px', border: '1px solid #ccfbf1', marginBottom: '2rem' }}>
                      <h3 style={{ fontSize: '1.1rem', fontWeight: '700', color: '#0f766e', marginBottom: '1.5rem', borderBottom: '1px solid #99f6e4', paddingBottom: '0.5rem' }}>Periféricos Asignados</h3>

                      <div style={{ marginBottom: '1.8rem' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontWeight: '600', color: '#115e59', cursor: 'pointer', marginBottom: '1rem' }}>
                          <input type="checkbox" checked={!!form.detalles.tieneTeclado} onChange={e => handleDetalleChange('tieneTeclado', e.target.checked)} style={{ transform: 'scale(1.2)' }} />
                          ¿Tiene Teclado Asignado?
                        </label>
                        {form.detalles.tieneTeclado && (
                          <div className="inventario-grid-periferico-4">
                            <div><label style={labelStyle}>No. Inventario</label><input type="text" placeholder="Inv. Teclado" value={form.detalles.numeroInventarioTeclado || ''} onChange={e => handleDetalleChange('numeroInventarioTeclado', e.target.value)} style={inputStyle} /></div>
                            <div><label style={labelStyle}>Marca</label><input type="text" placeholder="Ej: Logitech" value={form.detalles.marcaTeclado || ''} onChange={e => handleDetalleChange('marcaTeclado', e.target.value)} style={inputStyle} list="marcas-teclado-list" /></div>
                            <div><label style={labelStyle}>Modelo</label><input type="text" placeholder="Ej: MX Keys" value={form.detalles.modeloTeclado || ''} onChange={e => handleDetalleChange('modeloTeclado', e.target.value)} style={inputStyle} list="modelos-teclado-list" /></div>
                            <div><label style={labelStyle}>No. Serie</label><input type="text" placeholder="Ej: SN1234" value={form.detalles.serieTeclado || ''} onChange={e => handleDetalleChange('serieTeclado', e.target.value)} style={inputStyle} /></div>
                          </div>
                        )}
                      </div>

                      <div style={{ marginBottom: '1.8rem' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontWeight: '600', color: '#115e59', cursor: 'pointer', marginBottom: '1rem' }}>
                          <input type="checkbox" checked={!!form.detalles.tieneMouse} onChange={e => handleDetalleChange('tieneMouse', e.target.checked)} style={{ transform: 'scale(1.2)' }} />
                          ¿Tiene Mouse Asignado?
                        </label>
                        {form.detalles.tieneMouse && (
                          <div className="inventario-grid-periferico-4">
                            <div><label style={labelStyle}>No. Inventario</label><input type="text" placeholder="Inv. Mouse" value={form.detalles.numeroInventarioMouse || ''} onChange={e => handleDetalleChange('numeroInventarioMouse', e.target.value)} style={inputStyle} /></div>
                            <div><label style={labelStyle}>Marca</label><input type="text" placeholder="Ej: Logitech" value={form.detalles.marcaMouse || ''} onChange={e => handleDetalleChange('marcaMouse', e.target.value)} style={inputStyle} list="marcas-mouse-list" /></div>
                            <div><label style={labelStyle}>Modelo</label><input type="text" placeholder="Ej: MX Master" value={form.detalles.modeloMouse || ''} onChange={e => handleDetalleChange('modeloMouse', e.target.value)} style={inputStyle} list="modelos-mouse-list" /></div>
                            <div><label style={labelStyle}>No. Serie</label><input type="text" placeholder="Ej: SN5678" value={form.detalles.serieMouse || ''} onChange={e => handleDetalleChange('serieMouse', e.target.value)} style={inputStyle} /></div>
                          </div>
                        )}
                      </div>

                      <div>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontWeight: '600', color: '#115e59', cursor: 'pointer', marginBottom: '1rem' }}>
                          <input type="checkbox" checked={!!form.detalles.tieneMonitores} onChange={e => handleDetalleChange('tieneMonitores', e.target.checked)} style={{ transform: 'scale(1.2)' }} />
                          ¿Tiene Monitores Asignados?
                        </label>
                        {form.detalles.tieneMonitores && (() => {
                          const cantidadRaw = parseInt(form.detalles.cantidadMonitores) || 1;
                          const cantidad = Math.min(Math.max(cantidadRaw, 1), 3); // Limitar a un máximo de 3
                          const monitores = form.detalles.monitores || [];
                          
                          if (monitores.length === 0 && (form.detalles.numeroInventarioMonitores || form.detalles.marcaMonitores || form.detalles.modeloMonitores || form.detalles.serieMonitores)) {
                             monitores.push({
                               numeroInventario: form.detalles.numeroInventarioMonitores || '',
                               marca: form.detalles.marcaMonitores || '',
                               modelo: form.detalles.modeloMonitores || '',
                               serie: form.detalles.serieMonitores || ''
                             });
                          }

                          const displayMonitores = Array(cantidad).fill(0).map((_, i) => 
                            monitores[i] || { numeroInventario: '', marca: '', modelo: '', serie: '' }
                          );

                          return (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                              <div>
                                <label style={labelStyle}>Cantidad de Monitores</label>
                                <input 
                                  type="number" 
                                  min="1"
                                  max="3"
                                  placeholder="Ej: 1" 
                                  value={form.detalles.cantidadMonitores || ''} 
                                  onChange={e => {
                                    let val = parseInt(e.target.value);
                                    if (val > 3) val = 3;
                                    handleDetalleChange('cantidadMonitores', isNaN(val) ? '' : val.toString());
                                  }} 
                                  style={{...inputStyle, width: '150px'}} 
                                />
                              </div>
                              
                              {displayMonitores.map((monitor, index) => (
                                <div key={index} style={{ padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                  <h4 style={{ margin: '0 0 1rem 0', fontSize: '0.9rem', color: '#475569' }}>Monitor {index + 1}</h4>
                                  <div className="inventario-grid-periferico-4">
                                    <div><label style={labelStyle}>No. Inventario</label><input type="text" placeholder="Inv. Monitor" value={monitor.numeroInventario || ''} onChange={e => {
                                      const nuevos = [...displayMonitores];
                                      nuevos[index] = { ...nuevos[index], numeroInventario: e.target.value };
                                      handleDetalleChange('monitores', nuevos);
                                    }} style={inputStyle} /></div>
                                    <div><label style={labelStyle}>Marca</label><input type="text" placeholder="Ej: Dell" value={monitor.marca || ''} onChange={e => {
                                      const nuevos = [...displayMonitores];
                                      nuevos[index] = { ...nuevos[index], marca: e.target.value };
                                      handleDetalleChange('monitores', nuevos);
                                    }} style={inputStyle} list="marcas-monitor-list" /></div>
                                    <div><label style={labelStyle}>Modelo</label><input type="text" placeholder="Ej: P2419H" value={monitor.modelo || ''} onChange={e => {
                                      const nuevos = [...displayMonitores];
                                      nuevos[index] = { ...nuevos[index], modelo: e.target.value };
                                      handleDetalleChange('monitores', nuevos);
                                    }} style={inputStyle} list="modelos-monitor-list" /></div>
                                    <div><label style={labelStyle}>No. Serie</label><input type="text" placeholder="Ej: SN7890" value={monitor.serie || ''} onChange={e => {
                                      const nuevos = [...displayMonitores];
                                      nuevos[index] = { ...nuevos[index], serie: e.target.value };
                                      handleDetalleChange('monitores', nuevos);
                                    }} style={inputStyle} /></div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </div>

                      <div style={{ marginBottom: '1.8rem' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontWeight: '600', color: '#115e59', cursor: 'pointer', marginBottom: '1rem' }}>
                          <input type="checkbox" checked={!!form.detalles.tieneCargador} onChange={e => handleDetalleChange('tieneCargador', e.target.checked)} style={{ transform: 'scale(1.2)' }} />
                          ¿Tiene Cargador / Eliminador?
                        </label>
                        {form.detalles.tieneCargador && (
                          <div className="inventario-grid-periferico-4">
                            <div><label style={labelStyle}>No. Inventario</label><input type="text" placeholder="Inv. Cargador" value={form.detalles.numeroInventarioCargador || ''} onChange={e => handleDetalleChange('numeroInventarioCargador', e.target.value)} style={inputStyle} /></div>
                            <div><label style={labelStyle}>Marca</label><input type="text" placeholder="Ej: Dell" value={form.detalles.marcaCargador || ''} onChange={e => handleDetalleChange('marcaCargador', e.target.value)} style={inputStyle} list="marcas-cargador-list" /></div>
                            <div><label style={labelStyle}>Modelo</label><input type="text" placeholder="Ej: 65W AC" value={form.detalles.modeloCargador || ''} onChange={e => handleDetalleChange('modeloCargador', e.target.value)} style={inputStyle} list="modelos-cargador-list" /></div>
                            <div><label style={labelStyle}>No. Serie</label><input type="text" placeholder="Ej: SN000" value={form.detalles.serieCargador || ''} onChange={e => handleDetalleChange('serieCargador', e.target.value)} style={inputStyle} /></div>
                          </div>
                        )}
                      </div>

                      <div style={{ marginBottom: '1.8rem' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontWeight: '600', color: '#115e59', cursor: 'pointer', marginBottom: '1rem' }}>
                          <input type="checkbox" checked={!!form.detalles.tieneDiadema} onChange={e => handleDetalleChange('tieneDiadema', e.target.checked)} style={{ transform: 'scale(1.2)' }} />
                          ¿Tiene Diadema / Auricular?
                        </label>
                        {form.detalles.tieneDiadema && (
                          <div className="inventario-grid-periferico-4">
                            <div><label style={labelStyle}>No. Inventario</label><input type="text" placeholder="Inv. Diadema" value={form.detalles.numeroInventarioDiadema || ''} onChange={e => handleDetalleChange('numeroInventarioDiadema', e.target.value)} style={inputStyle} /></div>
                            <div><label style={labelStyle}>Marca</label><input type="text" placeholder="Ej: Jabra" value={form.detalles.marcaDiadema || ''} onChange={e => handleDetalleChange('marcaDiadema', e.target.value)} style={inputStyle} list="marcas-diadema-list" /></div>
                            <div><label style={labelStyle}>Modelo</label><input type="text" placeholder="Ej: Evolve 20" value={form.detalles.modeloDiadema || ''} onChange={e => handleDetalleChange('modeloDiadema', e.target.value)} style={inputStyle} list="modelos-diadema-list" /></div>
                            <div><label style={labelStyle}>No. Serie</label><input type="text" placeholder="Ej: SN111" value={form.detalles.serieDiadema || ''} onChange={e => handleDetalleChange('serieDiadema', e.target.value)} style={inputStyle} /></div>
                          </div>
                        )}
                      </div>

                      {/* Datalists para autocompletado en Periféricos */}
                      <datalist id="marcas-teclado-list">
                        {marcasTecladoUnicas.map(m => <option key={m} value={m} />)}
                      </datalist>
                      <datalist id="modelos-teclado-list">
                        {modelosTecladoUnicos.map(m => <option key={m} value={m} />)}
                      </datalist>

                      <datalist id="marcas-mouse-list">
                        {marcasMouseUnicas.map(m => <option key={m} value={m} />)}
                      </datalist>
                      <datalist id="modelos-mouse-list">
                        {modelosMouseUnicos.map(m => <option key={m} value={m} />)}
                      </datalist>

                      <datalist id="marcas-monitor-list">
                        {marcasMonitorUnicas.map(m => <option key={m} value={m} />)}
                      </datalist>
                      <datalist id="modelos-monitor-list">
                        {modelosMonitorUnicos.map(m => <option key={m} value={m} />)}
                      </datalist>

                      <datalist id="marcas-cargador-list">
                        {marcasCargadorUnicas.map(m => <option key={m} value={m} />)}
                      </datalist>
                      <datalist id="modelos-cargador-list">
                        {modelosCargadorUnicos.map(m => <option key={m} value={m} />)}
                      </datalist>

                      <datalist id="marcas-diadema-list">
                        {marcasDiademaUnicas.map(m => <option key={m} value={m} />)}
                      </datalist>
                      <datalist id="modelos-diadema-list">
                        {modelosDiademaUnicos.map(m => <option key={m} value={m} />)}
                      </datalist>

                    </div>
                  )}

                  <div style={{ marginTop: '1.25rem', marginBottom: '0.75rem' }}>
                    <label style={labelStyle}>Detalles / Descripción Adicional</label>
                    <textarea
                      value={form.detalles?.descripcionOtro || ''}
                      onChange={e => handleDetalleChange('descripcionOtro', e.target.value)}
                      style={{ ...inputStyle, minHeight: '80px', resize: 'vertical' }}
                      placeholder="Escribe detalles, notas o características adicionales del equipo..."
                    />
                  </div>

                </>
              ) : (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', color: '#cbd5e1', padding: '2rem', textAlign: 'center', gap: '1rem', marginTop: '1rem' }}>
                  <FaDesktop size={64} style={{ opacity: 0.4 }} />
                  <p style={{ fontSize: '1.1rem', fontWeight: '500', color: '#94a3b8' }}>Seleccione un tipo de equipo para continuar</p>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: 'auto', paddingTop: '2rem' }}>
                <button type="button" onClick={() => setModalAbierto(false)} style={{ padding: '0.75rem 2rem', border: 'none', backgroundColor: '#e2e8f0', color: '#475569', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '1rem', transition: 'background-color 0.2s' }} onMouseOver={e => e.currentTarget.style.backgroundColor = '#cbd5e1'} onMouseOut={e => e.currentTarget.style.backgroundColor = '#e2e8f0'}>Cancelar</button>
                <button type="submit" disabled={!form.tipo} style={{ padding: '0.75rem 2.5rem', border: 'none', backgroundColor: form.tipo ? '#691B31' : '#cbd5e1', color: 'white', borderRadius: '8px', cursor: form.tipo ? 'pointer' : 'not-allowed', fontWeight: '600', fontSize: '1rem', boxShadow: form.tipo ? '0 4px 6px rgba(105,27,49,0.2)' : 'none', transition: 'background-color 0.2s' }} onMouseOver={e => { if (form.tipo) e.currentTarget.style.backgroundColor = '#8a2441' }} onMouseOut={e => { if (form.tipo) e.currentTarget.style.backgroundColor = '#691B31' }}>Guardar Equipo</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL PRINCIPAL DE REFACCIONES ================= */}
      {modalRefaccionesAbierto && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '1.5rem'
        }}>
          <div style={{
            backgroundColor: 'white', borderRadius: '16px', width: '95%', maxWidth: '1250px',
            maxHeight: '92vh', display: 'flex', flexDirection: 'column',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', overflow: 'hidden'
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '1.25rem 1.75rem', backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{
                  backgroundColor: '#691B31', color: 'white', padding: '0.75rem',
                  borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 4px 6px rgba(105,27,49,0.2)'
                }}>
                  <FaCogs size={24} />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    Refacciones y Componentes Disponibles
                    <span style={{ fontSize: '0.8rem', backgroundColor: '#e2e8f0', color: '#475569', padding: '0.2rem 0.6rem', borderRadius: '12px', fontWeight: '600' }}>
                      Área Tecnológica
                    </span>
                  </h2>
                  <p style={{ margin: '0.2rem 0 0', fontSize: '0.9rem', color: '#64748b' }}>
                    Consulta de stock, estado físico (buen estado, por reparar o dañada) y ubicación de refacciones de esta área.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setModalRefaccionesAbierto(false)}
                style={{
                  background: '#f1f5f9', border: 'none', borderRadius: '50%', width: '38px', height: '38px',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                  color: '#64748b', transition: 'all 0.2s'
                }}
                onMouseOver={e => { e.currentTarget.style.backgroundColor = '#e2e8f0'; e.currentTarget.style.color = '#1e293b'; }}
                onMouseOut={e => { e.currentTarget.style.backgroundColor = '#f1f5f9'; e.currentTarget.style.color = '#64748b'; }}
                title="Cerrar"
              >
                <FaTimes size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.5rem 1.75rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              
              {/* KPI Summary Cards */}
              {(() => {
                const totalStock = refacciones.reduce((acc, curr) => acc + (Number(curr.cantidad) || 0), 0);
                const totalBuenEstado = refacciones.filter(r => r.estadoFisico === 'Buen Estado').reduce((acc, curr) => acc + (Number(curr.cantidad) || 0), 0);
                const totalPorReparar = refacciones.filter(r => r.estadoFisico === 'Por Reparar').reduce((acc, curr) => acc + (Number(curr.cantidad) || 0), 0);
                const totalDanadas = refacciones.filter(r => r.estadoFisico === 'Dañada').reduce((acc, curr) => acc + (Number(curr.cantidad) || 0), 0);
                const ubicacionesUnicas = Array.from(new Set(refacciones.map(r => r.areaUbicacion).filter(Boolean)));

                return (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                    <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div style={{ width: '44px', height: '44px', borderRadius: '10px', backgroundColor: '#e2e8f0', color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.25rem' }}>
                        <FaBoxes />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Total Refacciones</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#1e293b' }}>{totalStock} <span style={{ fontSize: '0.85rem', fontWeight: '500', color: '#64748b' }}>piezas</span></div>
                      </div>
                    </div>

                    <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '12px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div style={{ width: '44px', height: '44px', borderRadius: '10px', backgroundColor: '#dcfce7', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.25rem' }}>
                        <FaCheckCircle />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.8rem', color: '#166534', fontWeight: '600', textTransform: 'uppercase' }}>Buen Estado</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#15803d' }}>{totalBuenEstado} <span style={{ fontSize: '0.85rem', fontWeight: '500', color: '#166534' }}>piezas</span></div>
                      </div>
                    </div>

                    <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '12px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div style={{ width: '44px', height: '44px', borderRadius: '10px', backgroundColor: '#fef3c7', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.25rem' }}>
                        <FaTools />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.8rem', color: '#92400e', fontWeight: '600', textTransform: 'uppercase' }}>Por Reparar</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#b45309' }}>{totalPorReparar} <span style={{ fontSize: '0.85rem', fontWeight: '500', color: '#92400e' }}>piezas</span></div>
                      </div>
                    </div>

                    <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div style={{ width: '44px', height: '44px', borderRadius: '10px', backgroundColor: '#fee2e2', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.25rem' }}>
                        <FaExclamationTriangle />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.8rem', color: '#991b1b', fontWeight: '600', textTransform: 'uppercase' }}>Dañada</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#b91c1c' }}>{totalDanadas} <span style={{ fontSize: '0.85rem', fontWeight: '500', color: '#991b1b' }}>piezas</span></div>
                      </div>
                    </div>

                    <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div style={{ width: '44px', height: '44px', borderRadius: '10px', backgroundColor: '#dbeafe', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.25rem' }}>
                        <FaMapMarkerAlt />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.8rem', color: '#1e40af', fontWeight: '600', textTransform: 'uppercase' }}>Ubicaciones</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#1d4ed8' }}>{ubicacionesUnicas.length} <span style={{ fontSize: '0.85rem', fontWeight: '500', color: '#1e40af' }}>sitios</span></div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Toolbar: Search, Filters & Actions */}
              <div style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                gap: '1rem', flexWrap: 'wrap', backgroundColor: '#f8fafc', padding: '1rem',
                borderRadius: '12px', border: '1px solid #e2e8f0'
              }}>
                <div style={{ display: 'flex', gap: '0.75rem', flex: 1, minWidth: '300px', flexWrap: 'wrap' }}>
                  {/* Search bar */}
                  <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
                    <FaSearch style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                    <input
                      type="text"
                      placeholder="Buscar refacción, marca, modelo, ubicación o serie..."
                      value={busquedaRefaccion}
                      onChange={e => setBusquedaRefaccion(e.target.value)}
                      style={{
                        width: '100%', padding: '0.65rem 1rem 0.65rem 2.5rem', borderRadius: '8px',
                        border: '1px solid #cbd5e1', fontSize: '0.9rem', outline: 'none', backgroundColor: 'white'
                      }}
                    />
                  </div>

                  {/* Filter by condition */}
                  <select
                    value={filtroEstadoRefaccion}
                    onChange={e => setFiltroEstadoRefaccion(e.target.value)}
                    style={{
                      padding: '0.65rem 1rem', borderRadius: '8px', border: '1px solid #cbd5e1',
                      fontSize: '0.9rem', outline: 'none', backgroundColor: 'white', color: '#334155', fontWeight: '500'
                    }}
                  >
                    <option value="">-- Todos los estados --</option>
                    <option value="Buen Estado">● Buen Estado</option>
                    <option value="Por Reparar">● Por Reparar</option>
                    <option value="Dañada">● Dañada</option>
                  </select>

                  {/* Filter by location */}
                  <select
                    value={filtroUbicacionRefaccion}
                    onChange={e => setFiltroUbicacionRefaccion(e.target.value)}
                    style={{
                      padding: '0.65rem 1rem', borderRadius: '8px', border: '1px solid #cbd5e1',
                      fontSize: '0.9rem', outline: 'none', backgroundColor: 'white', color: '#334155', fontWeight: '500'
                    }}
                  >
                    <option value="">-- Todas las ubicaciones --</option>
                    {Array.from(new Set(refacciones.map(r => r.areaUbicacion).filter(Boolean))).map(ubic => (
                      <option key={ubic} value={ubic}>{ubic}</option>
                    ))}
                  </select>
                </div>

                {/* Add spare part button */}
                <button
                  onClick={() => abrirFormRefaccion()}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.5rem',
                    backgroundColor: '#691B31', color: 'white', border: 'none',
                    padding: '0.65rem 1.25rem', borderRadius: '8px', fontWeight: '600',
                    cursor: 'pointer', fontSize: '0.9rem', boxShadow: '0 2px 4px rgba(105,27,49,0.2)',
                    transition: 'background-color 0.2s', whiteSpace: 'nowrap'
                  }}
                  onMouseOver={e => e.currentTarget.style.backgroundColor = '#8a2441'}
                  onMouseOut={e => e.currentTarget.style.backgroundColor = '#691B31'}
                >
                  <FaPlus /> Registrar Refacción
                </button>
              </div>

              {/* Table of Refacciones */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                {cargandoRefacciones ? (
                  <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
                    <div style={{ display: 'inline-block', width: '32px', height: '32px', border: '3px solid #e2e8f0', borderTopColor: '#691B31', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                    <p style={{ marginTop: '0.75rem', fontWeight: '500' }}>Cargando refacciones disponibles...</p>
                  </div>
                ) : (() => {
                  const itemsFiltrados = refacciones.filter(item => {
                    let cumpleBusqueda = true;
                    if (busquedaRefaccion.trim()) {
                      const normalizar = (txt) => (txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
                      const rawNorm = normalizar(busquedaRefaccion);
                      const conectores = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'en', 'con', 'para', 'y', 'o', 'un', 'una']);
                      const tokens = rawNorm.split(/\s+/).filter(t => t.length > 0 && (rawNorm.split(/\s+/).length === 1 || !conectores.has(t)));
                      const pool = [
                        item.nombre,
                        item.categoria,
                        item.marca,
                        item.modelo,
                        item.areaUbicacion,
                        item.numeroSerie,
                        item.numeroInventario,
                        item.observaciones
                      ].filter(Boolean).map(normalizar).join(' ');
                      cumpleBusqueda = tokens.every(token => pool.includes(token));
                    }

                    const cumpleEstado = filtroEstadoRefaccion === '' ||
                      (filtroEstadoRefaccion === 'Dañada' ? (item.estadoFisico === 'Dañada' || item.estadoFisico === 'Dañado') : item.estadoFisico === filtroEstadoRefaccion);
                    const cumpleUbicacion = filtroUbicacionRefaccion === '' || item.areaUbicacion === filtroUbicacionRefaccion;

                    return cumpleBusqueda && cumpleEstado && cumpleUbicacion;
                  });

                  if (itemsFiltrados.length === 0) {
                    return (
                      <div style={{ padding: '3.5rem 1.5rem', textAlign: 'center', color: '#94a3b8' }}>
                        <FaCogs size={48} style={{ color: '#cbd5e1', marginBottom: '1rem' }} />
                        <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#475569', fontWeight: '600' }}>No se encontraron refacciones</h3>
                        <p style={{ margin: '0.5rem 0 1.25rem', fontSize: '0.9rem' }}>No hay refacciones registradas o no coinciden con los filtros aplicados.</p>
                        <button
                          onClick={() => abrirFormRefaccion()}
                          style={{
                            backgroundColor: '#691B31', color: 'white', border: 'none',
                            padding: '0.6rem 1.25rem', borderRadius: '8px', fontWeight: '600',
                            cursor: 'pointer', fontSize: '0.9rem'
                          }}
                        >
                          <FaPlus style={{ marginRight: '0.4rem' }} /> Registrar Primera Refacción
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#f1f5f9', borderBottom: '1px solid #cbd5e1', color: '#475569', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                            <th style={{ padding: '0.85rem 1.25rem', fontWeight: '700' }}>Refacción / Pieza</th>
                            <th style={{ padding: '0.85rem 1rem', fontWeight: '700' }}>Categoría</th>
                            <th style={{ padding: '0.85rem 1rem', fontWeight: '700' }}>Marca / Modelo</th>
                            <th style={{ padding: '0.85rem 1rem', fontWeight: '700', textAlign: 'center' }}>Estado Físico</th>
                            <th style={{ padding: '0.85rem 1rem', fontWeight: '700' }}>Ubicación</th>
                            <th style={{ padding: '0.85rem 1rem', fontWeight: '700', textAlign: 'center' }}>Stock</th>
                            <th style={{ padding: '0.85rem 1rem', fontWeight: '700' }}>Identificación</th>
                            <th style={{ padding: '0.85rem 1rem', fontWeight: '700' }}>Observaciones</th>
                            <th style={{ padding: '0.85rem 1.25rem', fontWeight: '700', textAlign: 'center' }}>Acciones</th>
                          </tr>
                        </thead>
                        <tbody>
                          {itemsFiltrados.map((item, idx) => {
                            const esBuenEstado = item.estadoFisico === 'Buen Estado';
                            const esPorReparar = item.estadoFisico === 'Por Reparar';
                            const esDanada = item.estadoFisico === 'Dañada';

                            return (
                              <tr
                                key={`${item.origen}-${item.id}-${idx}`}
                                style={{
                                  borderBottom: '1px solid #f1f5f9',
                                  backgroundColor: idx % 2 === 0 ? 'white' : '#fafafa',
                                  transition: 'background-color 0.15s'
                                }}
                                onMouseOver={e => e.currentTarget.style.backgroundColor = '#f8fafc'}
                                onMouseOut={e => e.currentTarget.style.backgroundColor = idx % 2 === 0 ? 'white' : '#fafafa'}
                              >
                                {/* Nombre */}
                                <td style={{ padding: '0.85rem 1.25rem', fontWeight: '600', color: '#1e293b' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: esBuenEstado ? '#10b981' : (esPorReparar ? '#f59e0b' : '#ef4444') }} />
                                    {item.nombre}
                                  </div>
                                </td>

                                {/* Categoría */}
                                <td style={{ padding: '0.85rem 1rem', color: '#475569' }}>
                                  <span style={{ backgroundColor: '#f1f5f9', padding: '0.25rem 0.6rem', borderRadius: '6px', fontSize: '0.8rem', fontWeight: '500', border: '1px solid #e2e8f0' }}>
                                    {item.categoria || 'General'}
                                  </span>
                                </td>

                                {/* Marca / Modelo */}
                                <td style={{ padding: '0.85rem 1rem', color: '#334155' }}>
                                  <div style={{ fontWeight: '500' }}>{item.marca || 'S/M'}</div>
                                  <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{item.modelo || 'S/M'}</div>
                                </td>

                                {/* Estado Físico */}
                                <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                                  {esBuenEstado && (
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', backgroundColor: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0', padding: '0.3rem 0.75rem', borderRadius: '20px', fontWeight: '700', fontSize: '0.8rem' }}>
                                      <FaCheckCircle color="#16a34a" /> Buen Estado
                                    </span>
                                  )}
                                  {esPorReparar && (
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', backgroundColor: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', padding: '0.3rem 0.75rem', borderRadius: '20px', fontWeight: '700', fontSize: '0.8rem' }}>
                                      <FaTools color="#d97706" /> Por Reparar
                                    </span>
                                  )}
                                  {esDanada && (
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', backgroundColor: '#fee2e2', color: '#991b1b', border: '1px solid #fecaca', padding: '0.3rem 0.75rem', borderRadius: '20px', fontWeight: '700', fontSize: '0.8rem' }}>
                                      <FaExclamationTriangle color="#dc2626" /> Dañada
                                    </span>
                                  )}
                                </td>

                                {/* Ubicación */}
                                <td style={{ padding: '0.85rem 1rem' }}>
                                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: '#1e293b', fontWeight: '600' }}>
                                    <FaMapMarkerAlt color="#691B31" />
                                    <span>{item.areaUbicacion || 'Almacén de Sistemas'}</span>
                                  </div>
                                </td>

                                {/* Stock / Cantidad */}
                                <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                                  <span style={{
                                    display: 'inline-block', minWidth: '36px', padding: '0.3rem 0.6rem',
                                    borderRadius: '8px', backgroundColor: Number(item.cantidad) > 0 ? '#f1f5f9' : '#fee2e2',
                                    color: Number(item.cantidad) > 0 ? '#1e293b' : '#991b1b', fontWeight: '700',
                                    border: '1px solid #cbd5e1'
                                  }}>
                                    {item.cantidad}
                                  </span>
                                </td>

                                {/* Identificación */}
                                <td style={{ padding: '0.85rem 1rem', fontSize: '0.8rem', color: '#64748b' }}>
                                  {item.numeroInventario && <div>Inv: <span style={{ color: '#1e293b', fontWeight: '600' }}>{item.numeroInventario}</span></div>}
                                  {item.numeroSerie && <div>S/N: <span style={{ color: '#1e293b', fontWeight: '500' }}>{item.numeroSerie}</span></div>}
                                  {!item.numeroInventario && !item.numeroSerie && <span style={{ color: '#94a3b8' }}>—</span>}
                                </td>

                                {/* Observaciones */}
                                <td style={{ padding: '0.85rem 1rem', color: '#64748b', fontSize: '0.85rem', maxWidth: '200px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={item.observaciones || ''}>
                                  {item.observaciones || <span style={{ color: '#cbd5e1' }}>Sin notas</span>}
                                </td>

                                {/* Acciones */}
                                <td style={{ padding: '0.85rem 1.25rem', textAlign: 'center' }}>
                                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                                    <button
                                      onClick={() => abrirFormRefaccion(item)}
                                      style={{
                                        backgroundColor: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe',
                                        borderRadius: '6px', padding: '0.4rem 0.6rem', cursor: 'pointer',
                                        display: 'flex', alignItems: 'center', transition: 'all 0.15s'
                                      }}
                                      onMouseOver={e => e.currentTarget.style.backgroundColor = '#dbeafe'}
                                      onMouseOut={e => e.currentTarget.style.backgroundColor = '#eff6ff'}
                                      title="Editar Refacción"
                                    >
                                      <FaEdit size={14} />
                                    </button>
                                    <button
                                      onClick={() => eliminarRefaccion(item)}
                                      style={{
                                        backgroundColor: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca',
                                        borderRadius: '6px', padding: '0.4rem 0.6rem', cursor: 'pointer',
                                        display: 'flex', alignItems: 'center', transition: 'all 0.15s'
                                      }}
                                      onMouseOver={e => e.currentTarget.style.backgroundColor = '#fee2e2'}
                                      onMouseOut={e => e.currentTarget.style.backgroundColor = '#fef2f2'}
                                      title="Eliminar Refacción"
                                    >
                                      <FaTrashAlt size={14} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </div>

            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '1rem 1.75rem', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0',
              display: 'flex', justifyContent: 'flex-end', gap: '0.75rem'
            }}>
              <button
                onClick={() => setModalRefaccionesAbierto(false)}
                style={{
                  padding: '0.65rem 1.5rem', backgroundColor: '#e2e8f0', color: '#334155',
                  border: 'none', borderRadius: '8px', fontWeight: '600', cursor: 'pointer',
                  fontSize: '0.95rem', transition: 'background-color 0.2s'
                }}
                onMouseOver={e => e.currentTarget.style.backgroundColor = '#cbd5e1'}
                onMouseOut={e => e.currentTarget.style.backgroundColor = '#e2e8f0'}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-MODAL REGISTRAR / EDITAR REFACCIÓN ================= */}
      {modalFormRefaccionAbierto && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(5px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1100, padding: '1.5rem'
        }}>
          <div style={{
            backgroundColor: 'white', borderRadius: '16px', width: '95%', maxWidth: '750px',
            maxHeight: '90vh', display: 'flex', flexDirection: 'column',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.3)', overflow: 'hidden'
          }}>
            {/* Submodal Header */}
            <div style={{
              padding: '1.25rem 1.5rem', backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{
                  backgroundColor: '#691B31', color: 'white', padding: '0.6rem',
                  borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <FaTools size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '700', color: '#1e293b' }}>
                    {editandoRefaccionId ? 'Editar Refacción / Componente' : 'Registrar Nueva Refacción'}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>
                    Área Tecnológica - Ingrese los detalles de la pieza y su estado físico.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalFormRefaccionAbierto(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', fontSize: '1.25rem' }}
              >
                <FaTimes />
              </button>
            </div>

            {/* Submodal Form */}
            <form onSubmit={guardarRefaccion} style={{ padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              
              {/* Nombre de la Refacción */}
              <div>
                <label style={labelStyle}>Nombre de la Refacción / Pieza *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Memoria RAM 16GB DDR4, Disco SSD 500GB, Fuente de Poder 500W..."
                  value={formRefaccion.nombre}
                  onChange={e => setFormRefaccion({ ...formRefaccion, nombre: e.target.value })}
                  style={inputStyle}
                />
              </div>

              {/* Categoría & Cantidad */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Categoría / Tipo de Pieza *</label>
                  <select
                    value={formRefaccion.categoria}
                    onChange={e => setFormRefaccion({ ...formRefaccion, categoria: e.target.value })}
                    style={inputStyle}
                  >
                    <option value="Componente Interno">Componente Interno (Placa, Procesador)</option>
                    <option value="Memoria RAM">Memoria RAM</option>
                    <option value="Almacenamiento">Almacenamiento (SSD / HDD / NVMe)</option>
                    <option value="Redes y Conectividad">Redes y Conectividad (Switch, Tarjeta, Patch cord)</option>
                    <option value="Fuente de Poder / Energía">Fuente de Poder / Energía / UPS</option>
                    <option value="Periférico">Periférico (Teclado, Mouse, Lector)</option>
                    <option value="Accesorio / Cableado">Accesorio / Cableado (HDMI, DP, Adaptador)</option>
                    <option value="Pantalla / Display">Pantalla / Display / Panel</option>
                    <option value="Herramienta Tecnológica">Herramienta Tecnológica</option>
                    <option value="Otro">Otro Componente</option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Cantidad Disponible (Stock) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formRefaccion.cantidad}
                    onChange={e => setFormRefaccion({ ...formRefaccion, cantidad: e.target.value })}
                    style={inputStyle}
                  />
                </div>
              </div>

              {/* Estado Físico & Ubicación */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Estado Físico / Condición *</label>
                  <select
                    value={formRefaccion.estadoFisico}
                    onChange={e => setFormRefaccion({ ...formRefaccion, estadoFisico: e.target.value })}
                    style={{
                      ...inputStyle,
                      fontWeight: '700',
                      color: formRefaccion.estadoFisico === 'Buen Estado' ? '#15803d' : (formRefaccion.estadoFisico === 'Por Reparar' ? '#b45309' : '#b91c1c')
                    }}
                  >
                    <option value="Buen Estado">● Buen Estado</option>
                    <option value="Por Reparar">● Por Reparar</option>
                    <option value="Dañada">● Dañada</option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Ubicación donde está resguardada *</label>
                  <input
                    type="text"
                    required
                    list="ubicaciones-sugeridas"
                    placeholder="Ej. Almacén de Sistemas - Estante A, Taller..."
                    value={formRefaccion.areaUbicacion}
                    onChange={e => setFormRefaccion({ ...formRefaccion, areaUbicacion: e.target.value })}
                    style={inputStyle}
                  />
                  <datalist id="ubicaciones-sugeridas">
                    <option value="Almacén de Sistemas - Estante 1" />
                    <option value="Almacén de Sistemas - Estante 2" />
                    <option value="Taller de Soporte Técnico" />
                    <option value="Site Central - Rack de Refacciones" />
                    <option value="Bodega General de Tecnologías" />
                    <option value="Estación Central - Caseta" />
                  </datalist>
                </div>
              </div>

              {/* Marca y Modelo */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>Marca</label>
                  <input
                    type="text"
                    placeholder="Ej. Kingston, Crucial, TP-Link, HP, Dell..."
                    value={formRefaccion.marca}
                    onChange={e => setFormRefaccion({ ...formRefaccion, marca: e.target.value })}
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Modelo</label>
                  <input
                    type="text"
                    placeholder="Ej. DDR4 3200MHz, BX500, LS1005G..."
                    value={formRefaccion.modelo}
                    onChange={e => setFormRefaccion({ ...formRefaccion, modelo: e.target.value })}
                    style={inputStyle}
                  />
                </div>
              </div>

              {/* No. Serie y No. Inventario */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>No. de Serie (Opcional)</label>
                  <input
                    type="text"
                    placeholder="Número de serie si cuenta con él"
                    value={formRefaccion.numeroSerie}
                    onChange={e => setFormRefaccion({ ...formRefaccion, numeroSerie: e.target.value })}
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label style={labelStyle}>No. de Inventario (Opcional)</label>
                  <input
                    type="text"
                    placeholder="Número de inventario o etiqueta"
                    value={formRefaccion.numeroInventario}
                    onChange={e => setFormRefaccion({ ...formRefaccion, numeroInventario: e.target.value })}
                    style={inputStyle}
                  />
                </div>
              </div>

              {/* Observaciones */}
              <div>
                <label style={labelStyle}>Observaciones / Detalle del Estado Físico</label>
                <textarea
                  rows="3"
                  placeholder="Detalles del daño, procedencia de equipo anterior, pruebas realizadas, etc."
                  value={formRefaccion.observaciones}
                  onChange={e => setFormRefaccion({ ...formRefaccion, observaciones: e.target.value })}
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </div>

              {/* Action buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '0.5rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0' }}>
                <button
                  type="button"
                  onClick={() => setModalFormRefaccionAbierto(false)}
                  style={{
                    padding: '0.75rem 1.5rem', border: 'none', backgroundColor: '#e2e8f0',
                    color: '#475569', borderRadius: '8px', cursor: 'pointer', fontWeight: '600'
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{
                    padding: '0.75rem 2rem', border: 'none', backgroundColor: '#691B31',
                    color: 'white', borderRadius: '8px', cursor: 'pointer', fontWeight: '600',
                    boxShadow: '0 4px 6px rgba(105,27,49,0.2)'
                  }}
                  onMouseOver={e => e.currentTarget.style.backgroundColor = '#8a2441'}
                  onMouseOut={e => e.currentTarget.style.backgroundColor = '#691B31'}
                >
                  {editandoRefaccionId ? 'Guardar Cambios' : 'Registrar Refacción'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}
    </main>
  );
}

const labelStyle = { display: 'block', fontSize: '0.85rem', fontWeight: '600', color: '#475569', marginBottom: '0.4rem' };
const inputStyle = { width: '100%', padding: '0.65rem 1rem', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '0.95rem', outline: 'none', transition: 'border-color 0.2s', backgroundColor: '#fff', boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.02)' };

const CustomEquipmentSelect = ({ value, onChange, opciones, gruposOpciones }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [hoveredCategory, setHoveredCategory] = useState(null);

  const selectedOption = opciones.find(o => o.value === value);

  const filteredOptions = opciones.filter(o =>
    o.label.toLowerCase().includes(search.toLowerCase()) ||
    o.group.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <div
        onClick={() => setIsOpen(!isOpen)}
        style={{ ...inputStyle, padding: '0.75rem 1rem', fontSize: '1rem', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
      >
        <span>
          {selectedOption ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#1e293b', fontWeight: '600' }}>
              <selectedOption.icon color="#691B31" size={18} /> {selectedOption.label}
            </span>
          ) : (
            <span style={{ color: '#94a3b8' }}>-- Seleccionar el tipo de equipo --</span>
          )}
        </span>
        <FaChevronRight size={14} style={{ transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)', transition: '0.2s', color: '#64748b' }} />
      </div>

      {isOpen && (
        <>
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 40 }} onClick={() => setIsOpen(false)} />
          <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, marginTop: '0.5rem', backgroundColor: 'white', borderRadius: '12px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)', zIndex: 50, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
            <div style={{ padding: '0.75rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
              <input
                type="text"
                placeholder="Buscar equipo (ej. Servidor, DVR...)"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
                style={{ width: '100%', padding: '0.65rem 1rem', borderRadius: '8px', border: '1px solid #cbd5e1', outline: 'none', fontSize: '0.95rem' }}
                onClick={(e) => e.stopPropagation()}
              />
            </div>

            <div className="dropdown-select-container">
              {search ? (
                // Search Results
                <div style={{ flex: 1, padding: '0.5rem', overflowY: 'auto' }}>
                  {filteredOptions.length > 0 ? filteredOptions.map(opcion => (
                    <div
                      key={opcion.value}
                      onClick={() => { onChange(opcion.value); setIsOpen(false); setSearch(''); }}
                      style={{ padding: '0.75rem 1rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.75rem', borderRadius: '8px', transition: 'background-color 0.15s' }}
                      onMouseOver={e => e.currentTarget.style.backgroundColor = '#f1f5f9'}
                      onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}
                    >
                      <opcion.icon color="#691B31" size={18} />
                      <span style={{ fontWeight: '500', color: '#334155' }}>{opcion.label}</span>
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8', marginLeft: 'auto', backgroundColor: '#e2e8f0', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: '600' }}>{opcion.group}</span>
                    </div>
                  )) : (
                    <div style={{ padding: '2rem', color: '#64748b', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                      <span>No se encontraron equipos para "{search}"</span>
                    </div>
                  )}
                </div>
              ) : (
                // Category Hover View
                <>
                  <div className="dropdown-left-pane">
                    {Object.keys(gruposOpciones).map((group) => (
                      <div
                        key={group}
                        onMouseEnter={() => setHoveredCategory(group)}
                        style={{
                          padding: '0.85rem 1rem',
                          cursor: 'pointer',
                          borderRadius: '8px',
                          fontWeight: '600',
                          fontSize: '0.9rem',
                          color: hoveredCategory === group ? '#691B31' : '#475569',
                          backgroundColor: hoveredCategory === group ? '#fdf2f8' : 'transparent',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: '0.25rem',
                          transition: 'background-color 0.2s, color 0.2s'
                        }}
                      >
                        {group} <FaChevronRight size={10} style={{ opacity: hoveredCategory === group ? 1 : 0.3 }} />
                      </div>
                    ))}
                  </div>
                  <div className="dropdown-right-pane">
                    {hoveredCategory ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <div style={{ padding: '0.5rem 0.75rem', fontSize: '0.75rem', fontWeight: 'bold', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          Equipos en {hoveredCategory}
                        </div>
                        {gruposOpciones[hoveredCategory].map(opcion => (
                          <div
                            key={opcion.value}
                            onClick={() => { onChange(opcion.value); setIsOpen(false); }}
                            style={{ padding: '0.75rem 1rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.75rem', borderRadius: '8px', transition: 'background-color 0.15s, color 0.15s' }}
                            onMouseOver={e => { e.currentTarget.style.backgroundColor = '#e2e8f0'; e.currentTarget.style.color = '#0f172a'; }}
                            onMouseOut={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#475569'; }}
                          >
                            <opcion.icon color="#64748b" size={16} /> <span style={{ fontSize: '0.95rem', fontWeight: '500' }}>{opcion.label}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div style={{ padding: '3rem 1rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.9rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                        <FaLaptop size={32} color="#cbd5e1" />
                        Pasa el cursor sobre una categoría a la izquierda para ver los equipos disponibles
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

const CustomFilterSelect = ({ value, onChange, opciones, gruposOpciones }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [hoveredCategory, setHoveredCategory] = useState(null);

  const selectedOption = opciones.find(o => o.value === value);

  const filteredOptions = opciones.filter(o =>
    o.label.toLowerCase().includes(search.toLowerCase()) ||
    o.group.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="filter-select-wrapper">
      <div
        onClick={() => setIsOpen(!isOpen)}
        style={{
          padding: '0.75rem 1.25rem', border: '1px solid #CBD5E1', borderRadius: '8px',
          fontSize: '1rem', backgroundColor: 'white', boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
          cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem'
        }}
      >
        <span>
          {selectedOption ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#1e293b', fontWeight: '600' }}>
              <selectedOption.icon color="#691B31" size={16} /> {selectedOption.label}
            </span>
          ) : (
            <span style={{ color: '#475569', fontWeight: '500' }}>Todos los tipos</span>
          )}
        </span>
        <FaChevronRight size={12} style={{ transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)', transition: '0.2s', color: '#64748b' }} />
      </div>

      {isOpen && (
        <>
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 40 }} onClick={() => { setIsOpen(false); setSearch(''); }} />
          <div className="filter-dropdown-menu">
            <div style={{ padding: '0.75rem', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
              <input
                type="text"
                placeholder="Buscar tipo de equipo..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
                style={{ width: '100%', padding: '0.6rem 1rem', borderRadius: '8px', border: '1px solid #cbd5e1', outline: 'none', fontSize: '0.9rem' }}
                onClick={(e) => e.stopPropagation()}
              />
            </div>

            {/* Opción "Todos los tipos" siempre visible */}
            <div
              onClick={() => { onChange(''); setIsOpen(false); setSearch(''); }}
              style={{ padding: '0.75rem 1rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.75rem', borderBottom: '1px solid #f1f5f9', backgroundColor: !value ? '#f0f9ff' : 'transparent', transition: 'background-color 0.15s' }}
              onMouseOver={e => e.currentTarget.style.backgroundColor = '#f0f9ff'}
              onMouseOut={e => e.currentTarget.style.backgroundColor = !value ? '#f0f9ff' : 'transparent'}
            >
              <FaLaptop color="#64748b" size={16} />
              <span style={{ fontWeight: '600', color: !value ? '#0369a1' : '#475569' }}>Todos los tipos</span>
              {!value && <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', color: '#0ea5e9' }}><FaCheck size={11} /></span>}
            </div>

            <div className="filter-dropdown-container">
              {search ? (
                <div style={{ flex: 1, padding: '0.5rem', overflowY: 'auto' }}>
                  {filteredOptions.length > 0 ? filteredOptions.map(opcion => (
                    <div
                      key={opcion.value}
                      onClick={() => { onChange(opcion.value); setIsOpen(false); setSearch(''); }}
                      style={{ padding: '0.7rem 1rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.75rem', borderRadius: '8px', transition: 'background-color 0.15s', backgroundColor: value === opcion.value ? '#fdf2f8' : 'transparent' }}
                      onMouseOver={e => e.currentTarget.style.backgroundColor = '#f1f5f9'}
                      onMouseOut={e => e.currentTarget.style.backgroundColor = value === opcion.value ? '#fdf2f8' : 'transparent'}
                    >
                      <opcion.icon color="#691B31" size={16} />
                      <span style={{ fontWeight: '500', color: '#334155' }}>{opcion.label}</span>
                      <span style={{ fontSize: '0.7rem', color: '#94a3b8', marginLeft: 'auto', backgroundColor: '#e2e8f0', padding: '0.15rem 0.4rem', borderRadius: '4px', fontWeight: '600' }}>{opcion.group}</span>
                    </div>
                  )) : (
                    <div style={{ padding: '2rem', color: '#64748b', textAlign: 'center' }}>
                      No se encontraron equipos para "{search}"
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="filter-dropdown-left">
                    {Object.keys(gruposOpciones).map((group) => (
                      <div
                        key={group}
                        onMouseEnter={() => setHoveredCategory(group)}
                        style={{
                          padding: '0.75rem 0.85rem',
                          cursor: 'pointer',
                          borderRadius: '8px',
                          fontWeight: '600',
                          fontSize: '0.85rem',
                          color: hoveredCategory === group ? '#691B31' : '#475569',
                          backgroundColor: hoveredCategory === group ? '#fdf2f8' : 'transparent',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: '0.2rem',
                          transition: 'background-color 0.2s, color 0.2s'
                        }}
                      >
                        {group} <FaChevronRight size={9} style={{ opacity: hoveredCategory === group ? 1 : 0.3 }} />
                      </div>
                    ))}
                  </div>
                  <div className="filter-dropdown-right">
                    {hoveredCategory ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                        <div style={{ padding: '0.4rem 0.75rem', fontSize: '0.7rem', fontWeight: 'bold', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          {hoveredCategory}
                        </div>
                        {gruposOpciones[hoveredCategory].map(opcion => (
                          <div
                            key={opcion.value}
                            onClick={() => { onChange(opcion.value); setIsOpen(false); setSearch(''); }}
                            style={{ padding: '0.65rem 0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.65rem', borderRadius: '8px', transition: 'background-color 0.15s', backgroundColor: value === opcion.value ? '#fdf2f8' : 'transparent' }}
                            onMouseOver={e => { e.currentTarget.style.backgroundColor = '#e2e8f0'; }}
                            onMouseOut={e => { e.currentTarget.style.backgroundColor = value === opcion.value ? '#fdf2f8' : 'transparent'; }}
                          >
                            <opcion.icon color={value === opcion.value ? '#691B31' : '#64748b'} size={15} />
                            <span style={{ fontSize: '0.9rem', fontWeight: '500', color: value === opcion.value ? '#691B31' : '#475569' }}>{opcion.label}</span>
                            {value === opcion.value && <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', color: '#691B31' }}><FaCheck size={11} /></span>}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                        <FaLaptop size={28} color="#cbd5e1" />
                        Pasa el cursor sobre una categoría
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

const CustomSpecSelect = ({ label, value, options, onChange, placeholder }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [esOtro, setEsOtro] = useState(false);
  const [customVal, setCustomVal] = useState('');

  useEffect(() => {
    if (value) {
      // Solo regresar al modo de selección si coinciden las opciones y no estábamos ya escribiendo otra cosa
      if (options.includes(value) && !esOtro) {
        setEsOtro(false);
        setCustomVal('');
      } else if (!options.includes(value)) {
        setEsOtro(true);
        setCustomVal(value);
      }
    } else {
      if (!esOtro) {
        setCustomVal('');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, options]);

  const handleSelectOption = (opt) => {
    setEsOtro(false);
    setIsOpen(false);
    onChange(opt);
  };

  const handleSelectOtro = () => {
    setEsOtro(true);
    setIsOpen(false);
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setCustomVal(val);
    onChange(val);
  };

  const displayVal = esOtro ? `Otro: ${value || '(Escriba abajo)'}` : (value || '-- Seleccionar --');

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <label style={labelStyle}>{label}</label>

      <div
        onClick={() => setIsOpen(!isOpen)}
        style={{
          ...inputStyle,
          cursor: 'pointer',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: '#fff',
          fontWeight: value ? '600' : 'normal',
          color: value ? '#1e293b' : '#94a3b8',
          marginBottom: esOtro ? '0.5rem' : '0'
        }}
      >
        <span>{displayVal}</span>
        <FaChevronRight size={12} style={{ transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)', transition: '0.2s', color: '#64748b' }} />
      </div>

      {isOpen && (
        <>
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 90 }} onClick={() => setIsOpen(false)} />
          <div style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            marginTop: '0.25rem',
            backgroundColor: 'white',
            borderRadius: '8px',
            boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -2px rgba(0,0,0,0.05)',
            zIndex: 100,
            border: '1px solid #e2e8f0',
            maxHeight: '200px',
            overflowY: 'auto'
          }}>
            {options.map(opt => (
              <div
                key={opt}
                onClick={() => handleSelectOption(opt)}
                style={{
                  padding: '0.6rem 1rem',
                  cursor: 'pointer',
                  fontSize: '0.9rem',
                  color: value === opt ? '#691B31' : '#475569',
                  backgroundColor: value === opt ? '#fdf2f8' : 'transparent',
                  fontWeight: value === opt ? '600' : 'normal',
                  transition: 'background-color 0.15s'
                }}
                onMouseOver={e => e.currentTarget.style.backgroundColor = '#f1f5f9'}
                onMouseOut={e => e.currentTarget.style.backgroundColor = value === opt ? '#fdf2f8' : 'transparent'}
              >
                {opt}
              </div>
            ))}

            <div
              onClick={handleSelectOtro}
              style={{
                padding: '0.6rem 1rem',
                cursor: 'pointer',
                fontSize: '0.9rem',
                color: esOtro ? '#691B31' : '#475569',
                backgroundColor: esOtro ? '#fdf2f8' : 'transparent',
                fontWeight: esOtro ? '600' : 'normal',
                borderTop: '1px dashed #cbd5e1',
                transition: 'background-color 0.15s'
              }}
              onMouseOver={e => e.currentTarget.style.backgroundColor = '#f1f5f9'}
              onMouseOut={e => e.currentTarget.style.backgroundColor = esOtro ? '#fdf2f8' : 'transparent'}
            >
              Otro (Especificar)
            </div>
          </div>
        </>
      )}

      {esOtro && (
        <input
          type="text"
          value={customVal}
          onChange={handleInputChange}
          placeholder={placeholder || `Escriba ${label.toLowerCase()}`}
          style={inputStyle}
          required
        />
      )}
    </div>
  );
};

