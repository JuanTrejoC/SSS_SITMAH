// src/views/DashboardSemaforos.jsx
import { useState, useEffect, useRef, useMemo } from 'react'
import { FaEye, FaTrashAlt, FaChevronRight, FaCogs, FaFileExcel, FaFilePdf, FaTimes, FaEdit, FaWrench, FaExclamationTriangle, FaSyncAlt } from 'react-icons/fa'
import Swal from 'sweetalert2'
import { useAuth } from '../context/AuthContext'
import { formatFolio } from '../utils/formatFolio'
import { useNavigate, useLocation } from 'react-router-dom'
import { API_BASE_URL } from '../config'
import AtencionReporte from '../components/AtencionReporte'
import VisorFotoModal from '../components/VisorFotoModal'
import { marcarNotificacionLeida, notificarCambioReporte } from '../utils/notificacionesLeidas'
import { obtenerRangoSemanaTexto } from '../utils/dateUtils'
import { generarReporteEjecutivoSemaforoPDF } from '../utils/reporteEjecutivoPdf'

export default function DashboardSemaforos() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [reportes, setReportes] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState('Pendiente')
  const [tipoFiltroFecha, setTipoFiltroFecha] = useState('todos')
  const [diaFiltro, setDiaFiltro] = useState('')
  const [semanaFiltro, setSemanaFiltro] = useState('')
  const [mesFiltro, setMesFiltro] = useState('')
  const [anioFiltro, setAnioFiltro] = useState('')
  const weekInputRef = useRef(null)

  const cambiarTipoFiltroFecha = (nuevoTipo) => {
    setTipoFiltroFecha(nuevoTipo)
    setDiaFiltro('')
    setSemanaFiltro('')
    setMesFiltro('')
    setAnioFiltro('')
  }
  const [verDetalle, setVerDetalle] = useState(null)
  const [cargando, setCargando] = useState(false)
  const [incluirImagenes, setIncluirImagenes] = useState(false)
  const [ordenAscendente, setOrdenAscendente] = useState(false)
  const [confirmResuelto, setConfirmResuelto] = useState({ visible: false, id: null })
  const [fotoAmpliada, setFotoAmpliada] = useState(null)

  const [inventario, setInventario] = useState([])
  const [mostrarInventario, setMostrarInventario] = useState(false)
  const [componenteSeleccionado, setComponenteSeleccionado] = useState('')
  const [cantidadAsignar, setCantidadAsignar] = useState(1)
  const [estadoPiezaReemplazada, setEstadoPiezaReemplazada] = useState('reparacion')

  useEffect(() => {
    if (verDetalle || confirmResuelto.visible) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [verDetalle, confirmResuelto.visible])

  // Salir de modales y formularios con la tecla Escape (Esc)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' || e.keyCode === 27) {
        if (document.querySelector('.swal2-container')) return
        if (confirmResuelto.visible) {
          setConfirmResuelto({ visible: false, reporteId: null, comentario: '' })
          return
        }
        if (mostrarInventario) {
          setMostrarInventario(false)
          return
        }
        if (verDetalle) {
          cerrarDetalle()
          return
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [verDetalle, confirmResuelto.visible, mostrarInventario])

  const detalleActivoRef = useRef(null)

  const abrirDetalle = (reporte) => {
    if (!reporte) return
    detalleActivoRef.current = reporte.id
    setVerDetalle(reporte)
    if (reporte?.id) {
      marcarNotificacionLeida(`semaforo-${reporte.id}`)
      marcarNotificacionLeida(String(reporte.id))
    }
  }

  const cerrarDetalle = () => {
    detalleActivoRef.current = null
    if (verDetalle?.id) {
      marcarNotificacionLeida(`semaforo-${verDetalle.id}`)
      marcarNotificacionLeida(String(verDetalle.id))
    }
    setVerDetalle(null)
    setMostrarInventario(false)
    setComponenteSeleccionado('')
    urlProcesadaRef.current.clear()
    const params = new URLSearchParams(location.search)
    if (params.has('id') || params.has('folio')) {
      params.delete('id')
      params.delete('folio')
      const search = params.toString() ? `?${params.toString()}` : ''
      navigate(`${location.pathname}${search}`, { replace: true })
    }
  }

  // Al abrir cualquier reporte, se descuenta de la campana de notificaciones
  useEffect(() => {
    if (verDetalle?.id) {
      marcarNotificacionLeida(`semaforo-${verDetalle.id}`)
      marcarNotificacionLeida(String(verDetalle.id))
    }
  }, [verDetalle?.id])

  // Abrir reporte automáticamente si se accede desde el centro de notificaciones (?id=...)
  // Se procesa de forma segura evitando loops y limpiando la URL
  const urlProcesadaRef = useRef(new Set())
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const reportId = params.get('id')
    const folioParam = params.get('folio')
    if (!reportId && !folioParam) return

    const clave = reportId ? `id:${reportId}` : `folio:${folioParam}`
    if (urlProcesadaRef.current.has(clave)) return
    urlProcesadaRef.current.add(clave)

    const limpiarUrl = () => {
      const p = new URLSearchParams(location.search)
      p.delete('id')
      p.delete('folio')
      const search = p.toString() ? `?${p.toString()}` : ''
      navigate(`${location.pathname}${search}`, { replace: true })
      setTimeout(() => {
        urlProcesadaRef.current.clear()
      }, 350)
    }

    if (reportes.length > 0) {
      const encontrado = reportes.find(r =>
        (reportId && String(r.id) === String(reportId)) ||
        (folioParam && String(r.folio).toLowerCase() === folioParam.toLowerCase())
      )
      if (encontrado) {
        abrirDetalle(encontrado)
        setEstadoFiltro('Todos')
        limpiarUrl()
        return
      }
    }

    // Si aún no está en la lista actual, consultar directamente al backend
    if (reportId && user?.token) {
      fetch(`${API_BASE_URL}/api/admin/reportes/semaforo/${reportId}`, {
        headers: { 'Authorization': `Bearer ${user.token}` }
      })
        .then(res => res.json())
        .then(json => {
          if (json.ok && json.data) {
            abrirDetalle(json.data)
            setEstadoFiltro('Todos')
          }
        })
        .catch(err => console.error('Error al cargar reporte de semáforo por URL:', err))
        .finally(() => limpiarUrl())
    }
  }, [location.search, reportes, user?.token])

  // Escuchar evento directo desde el centro de notificaciones para abrir al instante
  useEffect(() => {
    const handleAbrirReporte = (e) => {
      const { id, tipo } = e.detail || {}
      if (tipo && tipo !== 'semaforo') return
      urlProcesadaRef.current.clear()
      if (id) {
        const encontrado = reportes.find(r => String(r.id) === String(id))
        if (encontrado) {
          abrirDetalle(encontrado)
          setEstadoFiltro('Todos')
          return
        }
        if (user?.token) {
          fetch(`${API_BASE_URL}/api/admin/reportes/semaforo/${id}`, {
            headers: { 'Authorization': `Bearer ${user.token}` }
          })
            .then(res => res.json())
            .then(json => {
              if (json.ok && json.data) {
                abrirDetalle(json.data)
                setEstadoFiltro('Todos')
              }
            })
            .catch(err => console.error('Error al abrir reporte por evento:', err))
        }
      }
    }

    window.addEventListener('sitmah:abrir-reporte', handleAbrirReporte)
    return () => window.removeEventListener('sitmah:abrir-reporte', handleAbrirReporte)
  }, [reportes, user?.token])

  // CARGAR DATOS DESDE EL BACKEND
  const cargarReportes = async () => {
    if (!user?.token) return
    setCargando(true)
    try {
      let url = `${API_BASE_URL}/api/admin/reportes/semaforo?limit=100`
      if (tipoFiltroFecha === 'dia' && diaFiltro) {
        url += `&dia=${diaFiltro}`
      } else if (tipoFiltroFecha === 'semana' && semanaFiltro) {
        url += `&semana=${semanaFiltro}`
      } else if (tipoFiltroFecha === 'mes') {
        if (mesFiltro) url += `&mes=${mesFiltro}`
        if (anioFiltro) url += `&anio=${anioFiltro}`
      }
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${user.token}`
        }
      })
      const json = await response.json()
      if (response.ok && json.ok) {
        const lista = json.data?.items || json.data?.reportes || (Array.isArray(json.data) ? json.data : [])
        setReportes(lista)
      } else {
        console.error('Error al obtener reportes de semáforos:', json.error)
      }
    } catch (err) {
      console.error('Error de red al obtener reportes de semáforos:', err)
    } finally {
      setCargando(false)
    }
  }

  const cargarInventario = async () => {
    if (!user?.token) return
    try {
      const response = await fetch(`${API_BASE_URL}/api/inventario/existencias?tipoInventario=semaforos&soloBuenEstado=true&limit=1000`, {
        headers: { 'Authorization': `Bearer ${user.token}` }
      })
      const json = await response.json()
      if (response.ok && json.ok) {
        const soloDisponibles = (json.data || []).filter(item => {
          const estado = item.estadoFisico || 'Buen Estado';
          const esBuenEstado = estado === 'Buen Estado' || (!item.estadoFisico && !item.nombre?.includes('Reemplazada'));
          return esBuenEstado && Number(item.cantidad) > 0 && !item.nombre?.includes('Reemplazada') && !item.nombre?.includes('Retirada');
        });
        setInventario(soloDisponibles)
      }
    } catch (err) {
      console.error('Error al cargar inventario', err)
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargarReportes()
    cargarInventario()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, tipoFiltroFecha, diaFiltro, semanaFiltro, mesFiltro, anioFiltro])

  const asignarPieza = async () => {
    if (!componenteSeleccionado) {
      Swal.fire('Atención', 'Seleccione un componente o refacción', 'warning');
      return;
    }

    // Validar que no se asigne la misma pieza 2 veces al mismo reporte
    const yaAsignada = verDetalle?.piezasAsignadas?.some(
      p => p.componenteId === Number(componenteSeleccionado) || p.componente?.id === Number(componenteSeleccionado)
    );
    if (yaAsignada) {
      Swal.fire('Pieza duplicada', 'Esta refacción ya fue asignada a este reporte. Solo se puede asignar 1 pieza por solicitud y no se permiten duplicados.', 'warning');
      return;
    }

    const estadoTexto = estadoPiezaReemplazada === 'reparacion' ? 'En Reparación' : 'Dañada / Para baja';
    const result = await Swal.fire({
      title: '¿Confirmar asignación?',
      html: `Se asignará 1 unidad de esta refacción nueva para el reemplazo.<br><br><strong>Destino de la pieza reemplazada:</strong> <span style="color: ${estadoPiezaReemplazada === 'reparacion' ? '#2563EB' : '#DC2626'}">${estadoTexto}</span>`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, asignar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#691B31'
    });
    if (!result.isConfirmed) return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/reportes/semaforo/${verDetalle.id}/piezas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.token}`
        },
        body: JSON.stringify({
          componente_id: Number(componenteSeleccionado),
          cantidad: 1,
          estado_pieza_reemplazada: estadoPiezaReemplazada
        })
      });
      const json = await response.json();
      if (response.ok && json.ok) {
        const nuevaPieza = json.data;
        setVerDetalle({
          ...verDetalle,
          piezasAsignadas: [...(verDetalle.piezasAsignadas || []), nuevaPieza]
        });
        setReportes(prevReportes =>
          prevReportes.map(rep =>
            rep.id === verDetalle.id
              ? { ...rep, piezasAsignadas: [...(rep.piezasAsignadas || []), nuevaPieza] }
              : rep
          )
        );
        setComponenteSeleccionado('');
        setCantidadAsignar(1);
        setEstadoPiezaReemplazada('reparacion');
        cargarInventario();
        Swal.fire('Asignada', 'Refacción asignada correctamente al reporte.', 'success');
      } else {
        Swal.fire('Error', json.error || 'Desconocido', 'error');
      }
    } catch {
      Swal.fire('Error', 'Error de red al asignar pieza', 'error');
    }
  };

  const cambiarEstadoPiezaReemplazada = async (piezaId, nuevoEstado) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/reportes/semaforo/${verDetalle.id}/piezas/${piezaId}/estado-reemplazo`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.token}`
        },
        body: JSON.stringify({
          estado_pieza_reemplazada: nuevoEstado
        })
      });
      const json = await response.json();
      if (response.ok && json.ok) {
        setVerDetalle(prev => ({
          ...prev,
          piezasAsignadas: (prev.piezasAsignadas || []).map(p => p.id === piezaId ? { ...p, estadoPiezaReemplazada: nuevoEstado } : p)
        }));
        setReportes(prevReportes =>
          prevReportes.map(rep =>
            rep.id === verDetalle.id
              ? { ...rep, piezasAsignadas: (rep.piezasAsignadas || []).map(p => p.id === piezaId ? { ...p, estadoPiezaReemplazada: nuevoEstado } : p) }
              : rep
          )
        );
      } else {
        Swal.fire('Error', json.error || 'No se pudo actualizar el estado', 'error');
      }
    } catch {
      Swal.fire('Error', 'Error de red al actualizar estado de la refacción', 'error');
    }
  };

  const desasignarPieza = async (piezaId, nombrePieza) => {
    const result = await Swal.fire({
      title: '¿Desasignar pieza?',
      text: `¿Deseas remover "${nombrePieza || 'la pieza'}" de este reporte? La pieza será devuelta al stock disponible.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#EF4444',
      cancelButtonColor: '#6B7280',
      confirmButtonText: 'Sí, desasignar',
      cancelButtonText: 'Cancelar'
    });
    if (!result.isConfirmed) return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/reportes/semaforo/${verDetalle.id}/piezas/${piezaId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${user.token}` }
      });
      const json = await response.json();
      if (response.ok && json.ok) {
        setVerDetalle({
          ...verDetalle,
          piezasAsignadas: (verDetalle.piezasAsignadas || []).filter(p => p.id !== piezaId)
        });
        setReportes(prevReportes =>
          prevReportes.map(rep =>
            rep.id === verDetalle.id
              ? { ...rep, piezasAsignadas: (rep.piezasAsignadas || []).filter(p => p.id !== piezaId) }
              : rep
          )
        );
        cargarInventario();
        Swal.fire('Removida', 'Pieza desasignada y stock devuelto exitosamente.', 'success');
      } else {
        Swal.fire('Error', json.error || 'No se pudo desasignar la pieza', 'error');
      }
    } catch {
      Swal.fire('Error', 'Error de red al desasignar pieza', 'error');
    }
  };

  const cambiarEstado = async (id, nuevoEstado) => {
    if (!user?.token) return
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/reportes/semaforo/${id}/estado`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.token}`
        },
        body: JSON.stringify({
          estado: nuevoEstado,
          comentario: 'Actualizado desde el panel de semáforos'
        })
      })
      const json = await response.json()
      if (response.ok && json.ok) {
        cargarReportes()
        notificarCambioReporte()
      } else {
        Swal.fire('Error', 'Error al cambiar el estado: ' + (json.error || 'Desconocido'), 'error');
      }
    } catch (err) {
      console.error('Error al actualizar estado:', err)
      Swal.fire('Error', 'Error de red al actualizar estado', 'error');
    }
  }

  const eliminarReporte = async (id) => {
    if (!user?.token) return
    const result = await Swal.fire({
      title: '¿Eliminar reporte?',
      text: "Esta acción no se puede deshacer.",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Sí, eliminar'
    });

    if (result.isConfirmed) {
      try {
        const response = await fetch(`${API_BASE_URL}/api/admin/reportes/semaforo/${id}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${user.token}`
          }
        })
        const json = await response.json()
        if (response.ok && json.ok) {
          Swal.fire('Eliminado', 'Reporte eliminado correctamente', 'success');
          cargarReportes()
          notificarCambioReporte()
        } else {
          Swal.fire('Error', 'Error al eliminar reporte: ' + (json.error || 'Desconocido'), 'error');
        }
      } catch (err) {
        console.error('Error al eliminar:', err)
        Swal.fire('Error', 'Error de red al eliminar reporte', 'error');
      }
    }
  }

  const descargarExcel = async () => {
    if (!user?.token) return
    try {
      let url = `${API_BASE_URL}/api/admin/reportes/semaforo/export?`
      if (tipoFiltroFecha === 'dia' && diaFiltro) {
        url += `dia=${diaFiltro}&`
      } else if (tipoFiltroFecha === 'semana' && semanaFiltro) {
        url += `semana=${semanaFiltro}&`
      } else if (tipoFiltroFecha === 'mes') {
        if (mesFiltro) url += `mes=${mesFiltro}&`
        if (anioFiltro) url += `anio=${anioFiltro}&`
      }
      if (estadoFiltro !== 'Todos') {
        const mapEstado = { 'Pendiente': 'abierto', 'En Proceso': 'en_proceso', 'Resuelto': 'resuelto', 'Sin Firma': 'resuelto' }
        if (mapEstado[estadoFiltro]) url += `estado=${mapEstado[estadoFiltro]}&`
      }
      if (busqueda) url += `keyword=${encodeURIComponent(busqueda)}&`
      if (incluirImagenes) url += `incluirImagenes=true&`
      if (ordenAscendente) url += `orden=asc&`
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${user.token}`
        }
      })
      if (!response.ok) throw new Error('Error al descargar archivo')
      const blob = await response.blob()
      const urlObj = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = urlObj
      a.download = `reportes_semaforos_${new Date().toLocaleDateString().replace(/\//g, '-')}.xlsx`
      a.click()
      URL.revokeObjectURL(urlObj)
    } catch (error) {
      Swal.fire('Error', 'Error al generar el reporte Excel: ' + error.message, 'error');
    }
  }

  // ✅ GENERAR Y DESCARGAR REPORTE EJECUTIVO PDF CON LOGOS OFICIALES
  const descargarPDF = async () => {
    try {
      Swal.fire({
        title: 'Generando Reporte PDF',
        text: 'Estructurando formato ejecutivo con logos oficiales...',
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading() }
      });
      await generarReporteEjecutivoSemaforoPDF(reportesFiltrados, {
        tipoFiltro: tipoFiltroFecha,
        diaFiltro,
        semanaFiltro,
        mesFiltro,
        anioFiltro,
      });
      Swal.close();
    } catch (err) {
      console.error('Error al generar PDF:', err);
      Swal.fire('Error', 'No se pudo generar el reporte PDF: ' + err.message, 'error');
    }
  }

  const reportesFiltrados = reportes.filter(r => {
    const coincideBusqueda =
      (r.jefeTurno || r.jefe_turno || '')?.toLowerCase().includes(busqueda.toLowerCase()) ||
      r.folio?.toLowerCase().includes(busqueda.toLowerCase()) ||
      r.crucero?.nombre?.toLowerCase().includes(busqueda.toLowerCase()) ||
      r.tipoFalla?.nombre?.toLowerCase().includes(busqueda.toLowerCase()) ||
      r.origen?.toLowerCase().includes(busqueda.toLowerCase())

    const coincideEstado = estadoFiltro === 'Todos' ||
      (estadoFiltro === 'Pendiente' && r.estado === 'abierto') ||
      (estadoFiltro === 'En Proceso' && r.estado === 'en_proceso') ||
      (estadoFiltro === 'Resuelto' && r.estado === 'resuelto') ||
      (estadoFiltro === 'Sin Firma' && r.estado === 'resuelto' && !r.firmaSatisfaccion)

    return coincideBusqueda && coincideEstado
  })

  const obtenerNombreEstado = (estado) => {
    switch (estado) {
      case 'abierto': return 'Pendiente'
      case 'en_proceso': return 'En Proceso'
      case 'resuelto': return 'Resuelto'
      default: return estado
    }
  }

  const obtenerTextoFalla = (rep) => {
    if (!rep) return '—'
    const nombre = rep.tipoFalla?.nombre
    if (!nombre) return '—'
    if (nombre.toLowerCase().startsWith('otro')) {
      const match = (rep.descripcion || '').match(/TIPO DE FALLA:\s*([^.]+)/i)
      if (match && match[1]) {
        return `Otro (${match[1].trim()})`
      }
      return 'Otro'
    }
    return nombre
  }

  return (
    <div className="main-content-padding" style={{ backgroundColor: '#f8fafc', minHeight: '100vh', paddingBottom: '3rem' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

        {/* ENCABEZADO CON SWITCHER DE MODULOS */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ color: '#BC955B', fontSize: 'clamp(1.3rem, 3vw, 1.85rem)', fontWeight: '800', margin: 0, display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <i className="fa-solid fa-traffic-light"></i> Panel de Reportes Semafóricos
            </h1>
            <p style={{ color: '#6B7280', margin: '0.25rem 0 0 0', fontSize: '0.9rem' }}>
              Control de averías en intersecciones viales, mantenimiento de controladores y asignación de piezas.
            </p>
          </div>

          {/* Switcher Tabs */}
          <div style={{ display: 'flex', gap: '0.35rem', backgroundColor: '#E2E8F0', padding: '0.35rem', borderRadius: '12px', flexWrap: 'wrap' }}>
            <button
              onClick={() => navigate('/dashboard-oficinas')}
              style={{
                padding: '0.55rem 1.15rem',
                borderRadius: '9px',
                border: 'none',
                backgroundColor: 'transparent',
                color: '#4B5563',
                fontWeight: '600',
                fontSize: '0.85rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                transition: 'all 0.2s ease'
              }}
              onMouseOver={e => { e.currentTarget.style.backgroundColor = 'white'; e.currentTarget.style.color = '#691B31' }}
              onMouseOut={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#4B5563' }}
            >
              <i className="fa-solid fa-building"></i> Tecnológicos
            </button>

            <button
              style={{
                padding: '0.55rem 1.15rem',
                borderRadius: '9px',
                border: 'none',
                backgroundColor: '#BC955B',
                color: 'white',
                fontWeight: '700',
                fontSize: '0.85rem',
                cursor: 'default',
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                boxShadow: '0 2px 6px rgba(188, 149, 91, 0.3)'
              }}
            >
              <i className="fa-solid fa-traffic-light"></i> Semafóricos
            </button>
          </div>
        </div>

        {/* BARRA DE FILTROS Y BÚSQUEDA */}
        <div style={{ backgroundColor: 'white', padding: '1.35rem', borderRadius: '16px', border: '1px solid #E5E7EB', boxShadow: '0 4px 15px -3px rgba(0,0,0,0.05)', display: 'flex', flexDirection: 'column', gap: '1rem' }}>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                <label style={{ fontSize: '0.825rem', fontWeight: '600', color: '#4B5563', margin: 0, display: 'flex', alignItems: 'center' }}>
                  <i className="fa-solid fa-calendar-days" style={{ marginRight: '0.35rem', color: '#BC955B' }}></i>
                  {tipoFiltroFecha === 'todos' ? 'Todos los reportes' : tipoFiltroFecha === 'dia' ? 'Por Día' : tipoFiltroFecha === 'semana' ? 'Por Semana' : 'Mes y Año'}
                  {((tipoFiltroFecha === 'dia' && diaFiltro) ||
                    (tipoFiltroFecha === 'semana' && semanaFiltro) ||
                    (tipoFiltroFecha === 'mes' && (mesFiltro || anioFiltro))) && (
                      <span
                        onClick={() => {
                          setDiaFiltro('')
                          setSemanaFiltro('')
                          setMesFiltro('')
                          setAnioFiltro('')
                        }}
                        title="Quitar filtro de fecha"
                        style={{ marginLeft: '0.5rem', cursor: 'pointer', color: '#DC2626', fontSize: '0.75rem', fontWeight: 'normal', textDecoration: 'underline' }}
                      >
                        Limpiar
                      </span>
                    )}
                </label>
                <div style={{ display: 'inline-flex', background: '#F3F4F6', borderRadius: '6px', padding: '2px', gap: '2px' }}>
                  <button
                    type="button"
                    onClick={() => cambiarTipoFiltroFecha('dia')}
                    style={{
                      border: 'none',
                      padding: '2px 8px',
                      fontSize: '0.725rem',
                      fontWeight: tipoFiltroFecha === 'dia' ? '600' : '500',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      backgroundColor: tipoFiltroFecha === 'dia' ? '#691B31' : 'transparent',
                      color: tipoFiltroFecha === 'dia' ? '#FFFFFF' : '#6B7280',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    Día
                  </button>
                  <button
                    type="button"
                    onClick={() => cambiarTipoFiltroFecha('semana')}
                    style={{
                      border: 'none',
                      padding: '2px 8px',
                      fontSize: '0.725rem',
                      fontWeight: tipoFiltroFecha === 'semana' ? '600' : '500',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      backgroundColor: tipoFiltroFecha === 'semana' ? '#691B31' : 'transparent',
                      color: tipoFiltroFecha === 'semana' ? '#FFFFFF' : '#6B7280',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    Semana
                  </button>
                  <button
                    type="button"
                    onClick={() => cambiarTipoFiltroFecha('mes')}
                    style={{
                      border: 'none',
                      padding: '2px 8px',
                      fontSize: '0.725rem',
                      fontWeight: tipoFiltroFecha === 'mes' ? '600' : '500',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      backgroundColor: tipoFiltroFecha === 'mes' ? '#691B31' : 'transparent',
                      color: tipoFiltroFecha === 'mes' ? '#FFFFFF' : '#6B7280',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    Mes
                  </button>
                  <button
                    type="button"
                    onClick={() => cambiarTipoFiltroFecha('todos')}
                    style={{
                      border: 'none',
                      padding: '2px 8px',
                      fontSize: '0.725rem',
                      fontWeight: tipoFiltroFecha === 'todos' ? '600' : '500',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      backgroundColor: tipoFiltroFecha === 'todos' ? '#691B31' : 'transparent',
                      color: tipoFiltroFecha === 'todos' ? '#FFFFFF' : '#6B7280',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    Todos
                  </button>
                </div>
              </div>

              {tipoFiltroFecha === 'todos' && (
                <div
                  style={{
                    width: '100%',
                    padding: '0.6rem 0.8rem',
                    border: '1px solid #D1D5DB',
                    borderRadius: '10px',
                    backgroundColor: '#F8FAFC',
                    fontSize: '0.875rem',
                    color: '#4B5563',
                    fontWeight: '500',
                    boxSizing: 'border-box'
                  }}
                >
                  Mostrando todos los reportes (sin filtro de fecha)
                </div>
              )}
              {tipoFiltroFecha === 'dia' && (
                <input
                  type="date"
                  id="dayFilter"
                  value={diaFiltro}
                  onChange={(e) => setDiaFiltro(e.target.value)}
                  style={{ width: '100%', padding: '0.6rem 0.8rem', border: '1px solid #D1D5DB', borderRadius: '10px', backgroundColor: 'white', fontSize: '0.875rem', outline: 'none' }}
                />
              )}
              {tipoFiltroFecha === 'semana' && (
                <div style={{ position: 'relative', width: '100%' }}>
                  <input
                    type="text"
                    readOnly
                    id="weekFilterText"
                    value={semanaFiltro ? obtenerRangoSemanaTexto(semanaFiltro) : ''}
                    placeholder="Seleccionar semana (ej. del 23 al 29 de noviembre)..."
                    onClick={() => {
                      if (weekInputRef.current) {
                        try {
                          weekInputRef.current.showPicker()
                        } catch (err) {
                          weekInputRef.current.focus()
                        }
                      }
                    }}
                    style={{
                      width: '100%',
                      padding: '0.6rem 2.4rem 0.6rem 0.8rem',
                      border: '1px solid #D1D5DB',
                      borderRadius: '10px',
                      backgroundColor: 'white',
                      fontSize: '0.875rem',
                      cursor: 'pointer',
                      outline: 'none',
                      color: semanaFiltro ? '#111827' : '#9CA3AF',
                      fontWeight: semanaFiltro ? '500' : 'normal',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden'
                    }}
                  />
                  <span
                    onClick={() => {
                      if (weekInputRef.current) {
                        try {
                          weekInputRef.current.showPicker()
                        } catch (err) {
                          weekInputRef.current.focus()
                        }
                      }
                    }}
                    style={{
                      position: 'absolute',
                      right: '0.8rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      cursor: 'pointer',
                      color: '#BC955B',
                      fontSize: '1rem',
                      display: 'flex',
                      alignItems: 'center'
                    }}
                    title="Abrir calendario de semanas"
                  >
                    <i className="fa-solid fa-calendar-week"></i>
                  </span>
                  <input
                    ref={weekInputRef}
                    type="week"
                    id="weekFilter"
                    value={semanaFiltro}
                    onChange={(e) => setSemanaFiltro(e.target.value)}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      opacity: 0,
                      pointerEvents: 'none',
                      zIndex: -1
                    }}
                    tabIndex={-1}
                  />
                </div>
              )}
              {tipoFiltroFecha === 'mes' && (
                <input
                  type="month"
                  id="monthFilter"
                  value={(anioFiltro && mesFiltro) ? `${anioFiltro}-${mesFiltro.padStart(2, '0')}` : ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val) {
                      const [y, m] = val.split('-');
                      setAnioFiltro(y);
                      setMesFiltro(parseInt(m, 10).toString());
                    } else {
                      setAnioFiltro('');
                      setMesFiltro('');
                    }
                  }}
                  style={{ width: '100%', padding: '0.6rem 0.8rem', border: '1px solid #D1D5DB', borderRadius: '10px', backgroundColor: 'white', fontSize: '0.875rem', outline: 'none' }}
                />
              )}
            </div>

            <div>
              <label style={{ fontSize: '0.825rem', fontWeight: '600', color: '#4B5563', display: 'block', marginBottom: '0.35rem' }}>
                Estado del Reporte
              </label>
              <select
                value={estadoFiltro}
                onChange={(e) => setEstadoFiltro(e.target.value)}
                style={{ width: '100%', padding: '0.6rem 0.8rem', border: '1px solid #D1D5DB', borderRadius: '10px', backgroundColor: 'white', fontSize: '0.875rem', outline: 'none' }}
              >
                <option value="Todos">Todos los Estados</option>
                <option value="Pendiente">Pendientes</option>
                <option value="En Proceso">En Proceso</option>
                <option value="Resuelto">Resueltos</option>
                <option value="Sin Firma">Resueltos sin firma</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', alignItems: 'flex-end' }}>
            <div>
              <label style={{ fontSize: '0.825rem', fontWeight: '600', color: '#4B5563', display: 'block', marginBottom: '0.35rem' }}>
                Buscar por Término
              </label>
              <div style={{ position: 'relative' }}>
                <i className="fa-solid fa-magnifying-glass" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF', fontSize: '0.85rem' }}></i>
                <input
                  type="text"
                  placeholder="Nombre de quien reporta, folio, crucero o falla..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  style={{ width: '100%', padding: '0.6rem 0.85rem 0.6rem 2.3rem', border: '1px solid #D1D5DB', borderRadius: '10px', fontSize: '0.875rem', outline: 'none' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
                <label style={{ fontSize: '0.8rem', color: '#4B5563', fontWeight: '500', display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={incluirImagenes}
                    onChange={(e) => setIncluirImagenes(e.target.checked)}
                    style={{ accentColor: '#BC955B' }}
                  />
                  Incluir imágenes en Excel
                </label>
              </div>

              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                <button
                  onClick={descargarExcel}
                  style={{
                    backgroundColor: '#BC955B',
                    color: 'white',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '0.6rem 1.15rem',
                    fontWeight: '600',
                    fontSize: '0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    cursor: 'pointer',
                    boxShadow: '0 2px 4px rgba(188, 149, 91, 0.2)',
                    transition: 'all 0.15s ease'
                  }}
                  title="Exportar a Excel institucional con logos oficiales"
                >
                  <FaFileExcel /> Exportar a Excel
                </button>

                <button
                  onClick={descargarPDF}
                  style={{
                    backgroundColor: '#691B31',
                    color: 'white',
                    border: 'none',
                    borderRadius: '10px',
                    padding: '0.6rem 1.15rem',
                    fontWeight: '600',
                    fontSize: '0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    cursor: 'pointer',
                    boxShadow: '0 2px 4px rgba(105, 27, 49, 0.25)',
                    transition: 'all 0.15s ease'
                  }}
                  title="Generar y descargar reporte ejecutivo en PDF con logos oficiales"
                >
                  <FaFilePdf /> Exportar a PDF
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* TABLA DE SEMÁFOROS (RESPONSIVA) */}
        <div style={{ backgroundColor: 'white', borderRadius: '16px', border: '1px solid #E5E7EB', boxShadow: '0 4px 15px -3px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '900px', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1.5px solid #E5E7EB' }}>
                  <th style={{ padding: '0.9rem 1rem', textAlign: 'left', fontWeight: '700', color: '#374151' }}>Folio</th>
                  <th style={{ padding: '0.9rem 1rem', textAlign: 'left', fontWeight: '700', color: '#374151' }}>Fecha</th>
                  <th style={{ padding: '0.9rem 1rem', textAlign: 'left', fontWeight: '700', color: '#374151' }}>Nombre de quien reporta</th>
                  <th style={{ padding: '0.9rem 1rem', textAlign: 'left', fontWeight: '700', color: '#374151' }}>Origen</th>
                  <th style={{ padding: '0.9rem 1rem', textAlign: 'left', fontWeight: '700', color: '#374151' }}>Crucero Afectado</th>
                  <th style={{ padding: '0.9rem 1rem', textAlign: 'left', fontWeight: '700', color: '#374151' }}>Tipo de Falla</th>
                  <th style={{ padding: '0.9rem 1rem', textAlign: 'center', fontWeight: '700', color: '#374151' }}>Estado</th>
                  <th style={{ padding: '0.9rem 1rem', textAlign: 'center', fontWeight: '700', color: '#374151' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {cargando ? (
                  <tr>
                    <td colSpan={8} style={{ padding: '3rem', textAlign: 'center', color: '#6B7280' }}>
                      <i className="fa-solid fa-spinner fa-spin" style={{ marginRight: '0.5rem', color: '#BC955B' }}></i>
                      Cargando reportes de semáforos...
                    </td>
                  </tr>
                ) : reportesFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: '3rem', textAlign: 'center', color: '#6B7280' }}>
                      No se encontraron reportes que coincidan con la búsqueda o filtros.
                    </td>
                  </tr>
                ) : (
                  reportesFiltrados.map(r => {
                    return (
                      <tr
                        key={r.id}
                        style={{ borderBottom: '1px solid #F3F4F6', transition: 'background-color 0.15s ease' }}
                        onMouseOver={e => e.currentTarget.style.backgroundColor = '#F9FAFB'}
                        onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}
                      >
                        <td style={{ padding: '0.85rem 1rem', fontWeight: '700', color: '#B45309' }}>
                          {formatFolio(r.folio, r.id)}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', color: '#4B5563', whiteSpace: 'nowrap' }}>
                          {r.createdAt ? new Date(r.createdAt).toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: '600', color: '#111827' }}>
                          {(r.jefeTurno || r.jefe_turno) ? String(r.jefeTurno || r.jefe_turno).toUpperCase() : '—'}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', color: '#4B5563' }}>
                          {r.origen || '—'}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', color: '#4B5563' }}>
                          {r.crucero?.nombre || '—'}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', color: '#4B5563' }}>{obtenerTextoFalla(r)}</td>
                        <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                          <select
                            value={r.estado}
                            disabled={r.estado === 'resuelto'}
                            onChange={(e) => {
                              const nuevoEstado = e.target.value;
                              if (nuevoEstado === 'en_proceso' || nuevoEstado === 'resuelto') {
                                abrirDetalle(r);
                                Swal.fire({
                                  toast: true,
                                  position: 'top-end',
                                  icon: 'info',
                                  title: nuevoEstado === 'en_proceso'
                                    ? 'Registra la atención y guarda en Proceso (Falta firma) en el detalle'
                                    : 'Captura la evidencia y firma de conformidad para cerrar como Resuelto',
                                  showConfirmButton: false,
                                  timer: 3500
                                });
                              } else {
                                cambiarEstado(r.id, nuevoEstado);
                              }
                            }}
                            style={{
                              padding: '0.35rem 0.6rem',
                              border: '1px solid #D1D5DB',
                              borderRadius: '8px',
                              backgroundColor: r.estado === 'resuelto' ? '#ECFDF5' : r.estado === 'en_proceso' ? '#EFF6FF' : '#FFFBEB',
                              color: r.estado === 'resuelto' ? '#065F46' : r.estado === 'en_proceso' ? '#1E40AF' : '#92400E',
                              fontWeight: '700',
                              fontSize: '0.8rem',
                              outline: 'none',
                              cursor: r.estado === 'resuelto' ? 'not-allowed' : 'pointer'
                            }}
                          >
                            <option value="abierto">Pendiente</option>
                            <option value="en_proceso">En Proceso (Falta firma)</option>
                            <option value="resuelto">Resuelto</option>
                          </select>
                          {r.estado === 'resuelto' && !r.firmaSatisfaccion && (
                            <div style={{ marginTop: '0.25rem' }}>
                              <button
                                type="button"
                                onClick={() => abrirDetalle(r)}
                                title="Clic para abrir el detalle y agregar la firma de conformidad"
                                style={{
                                  fontSize: '0.7rem',
                                  color: '#B45309',
                                  backgroundColor: '#FEF3C7',
                                  border: '1px solid #FDE68A',
                                  borderRadius: '6px',
                                  padding: '0.12rem 0.45rem',
                                  fontWeight: '700',
                                  cursor: 'pointer'
                                }}
                              >
                                Sin firma · Agregar
                              </button>
                            </div>
                          )}
                          {r.modificado && (
                            <div style={{ fontSize: '0.7rem', color: '#B45309', fontWeight: '700', marginTop: '0.2rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                              <FaEdit /> Modificado
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', alignItems: 'center' }}>
                            <button
                              onClick={() => abrirDetalle(r)}
                              title="Ver detalles"
                              style={{
                                backgroundColor: '#FEF3C7',
                                color: '#B45309',
                                border: 'none',
                                borderRadius: '8px',
                                width: '34px',
                                height: '34px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer'
                              }}
                            >
                              <FaEye size={14} />
                            </button>
                            <button
                              onClick={() => eliminarReporte(r.id)}
                              title="Eliminar"
                              style={{
                                backgroundColor: '#FEE2E2',
                                color: '#DC2626',
                                border: 'none',
                                borderRadius: '8px',
                                width: '34px',
                                height: '34px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer'
                              }}
                            >
                              <FaTrashAlt size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* MODAL DE DETALLES DE SEMÁFOROS */}
        {verDetalle && (
          <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem' }}>
            <div style={{ backgroundColor: 'white', padding: '1.75rem', borderRadius: '16px', width: '90%', maxWidth: '650px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)', maxHeight: '90vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #E5E7EB', paddingBottom: '0.85rem', marginBottom: '1.25rem' }}>
                <h3 style={{ color: '#BC955B', margin: 0, fontSize: '1.25rem', fontWeight: '800' }}>
                  Detalles del Reporte {formatFolio(verDetalle.folio, verDetalle.id)}
                </h3>
                <button
                  onClick={cerrarDetalle}
                  style={{ background: 'none', border: 'none', fontSize: '1.1rem', color: '#6B7280', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  title="Cerrar"
                >
                  <FaTimes />
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem', fontSize: '0.9rem', color: '#374151' }}>
                <div><strong>Nombre de quien reporta:</strong> {(verDetalle.jefeTurno || verDetalle.jefe_turno) ? String(verDetalle.jefeTurno || verDetalle.jefe_turno).toUpperCase() : '—'}</div>
                <div><strong>Origen del Reporte:</strong> {verDetalle.origen || '—'}</div>
                <div><strong>Crucero Afectado:</strong> {verDetalle.crucero?.nombre || '—'}</div>
                <div><strong>Tipo de Falla:</strong> {obtenerTextoFalla(verDetalle)}</div>
                <div><strong>Fecha y Hora del Siniestro:</strong> {verDetalle.horaDano ? new Date(verDetalle.horaDano).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) : '—'}</div>
                <div>
                  <strong>Estado:</strong> {obtenerNombreEstado(verDetalle.estado)}
                  {verDetalle.modificado && (
                    <span style={{ marginLeft: '0.35rem', backgroundColor: '#FEF3C7', color: '#92400E', padding: '0.15rem 0.45rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '700', border: '1px solid #FCD34D', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                      <FaEdit /> Modificado (1/1)
                    </span>
                  )}
                </div>
                <div style={{ gridColumn: '1 / -1' }}><strong>Fecha Registro:</strong> {new Date(verDetalle.createdAt).toLocaleString('es-MX')}</div>

                <div style={{ gridColumn: '1 / -1', marginTop: '0.5rem' }}>
                  <strong>Observaciones de la Falla:</strong>
                  <div style={{ backgroundColor: '#F8FAFC', padding: '0.85rem', borderRadius: '10px', marginTop: '0.4rem', maxHeight: '120px', overflowY: 'auto', border: '1px solid #E5E7EB', fontSize: '0.875rem' }}>
                    {verDetalle.descripcion || 'Sin observaciones adicionales.'}
                  </div>
                </div>

                {/* EVIDENCIA FOTOGRÁFICA INICIAL */}
                {(() => {
                  const evidenciasIniciales = verDetalle.evidencias?.filter(e => {
                    if (e.tipo === 'solucion') return false
                    if (e.tipo === 'inicial') return true
                    if (verDetalle.estado === 'resuelto' && verDetalle.evidencias.length > 1) {
                      return e.id !== verDetalle.evidencias[verDetalle.evidencias.length - 1].id
                    }
                    return true
                  }) || []

                  if (evidenciasIniciales.length === 0) return null

                  return (
                    <div style={{ gridColumn: '1 / -1', marginTop: '1.25rem' }}>
                      <strong style={{ display: 'block', marginBottom: '0.75rem', fontSize: '0.95rem', color: '#111827' }}>
                        Evidencia Fotográfica Inicial:
                      </strong>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem' }}>
                        {evidenciasIniciales.map((ev) => (
                          <div key={ev.id} style={{
                            border: '1px solid #E5E7EB', borderRadius: '10px', overflow: 'hidden',
                            maxWidth: '200px', backgroundColor: 'white'
                          }}>
                            {ev.mimetype?.startsWith('image/') ? (
                              <img
                                src={`${API_BASE_URL}/api/evidencias/${ev.id}?token=${user.token}`}
                                alt={ev.filename}
                                onClick={() => setFotoAmpliada({ src: `${API_BASE_URL}/api/evidencias/${ev.id}?token=${user.token}`, alt: ev.filename || 'Evidencia fotográfica' })}
                                style={{ width: '100%', height: '160px', objectFit: 'cover', display: 'block', cursor: 'pointer' }}
                              />
                            ) : (
                              <a
                                href={`${API_BASE_URL}/api/evidencias/${ev.id}?token=${user.token}`}
                                target="_blank"
                                rel="noreferrer"
                                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '160px', gap: '0.5rem', color: '#BC955B', textDecoration: 'none', backgroundColor: '#F8FAFC' }}
                              >
                                <i className="fa-solid fa-file" style={{ fontSize: '2rem' }}></i>
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })()}

                {/* REFACCIONES / PIEZAS ASIGNADAS */}
                <div style={{ gridColumn: '1 / -1', marginTop: '1.5rem', borderTop: '1px solid #E5E7EB', paddingTop: '1.25rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                    <strong style={{ fontSize: '0.95rem', color: '#111827' }}>Piezas / Refacciones Utilizadas:</strong>
                    <button
                      type="button"
                      onClick={() => setMostrarInventario(!mostrarInventario)}
                      style={{
                        backgroundColor: mostrarInventario ? '#BC955B' : '#F3F4F6',
                        color: mostrarInventario ? 'white' : '#374151',
                        border: '1px solid #D1D5DB',
                        padding: '0.35rem 0.75rem',
                        borderRadius: '8px',
                        fontSize: '0.8rem',
                        fontWeight: '600',
                        cursor: 'pointer'
                      }}
                    >
                      {mostrarInventario ? 'Ocultar Catálogo' : '+ Asignar Pieza'}
                    </button>
                  </div>

                  {mostrarInventario && (
                    <div style={{ backgroundColor: '#F8FAFC', padding: '1rem', borderRadius: '12px', marginBottom: '1rem', border: '1px solid #E5E7EB' }}>
                      <h4 style={{ margin: '0 0 0.65rem 0', fontSize: '0.85rem', color: '#4B5563', fontWeight: '700' }}>Seleccionar del Inventario de Existencias (1 pieza por reemplazo)</h4>
                      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                        <div style={{ flex: '1', minWidth: '180px' }}>
                          <CustomInventorySelect
                            value={componenteSeleccionado}
                            onChange={setComponenteSeleccionado}
                            inventario={inventario}
                            piezasAsignadas={verDetalle.piezasAsignadas || []}
                          />
                        </div>
                        <span style={{ backgroundColor: '#E2E8F0', padding: '0.65rem 0.85rem', borderRadius: '8px', fontSize: '0.85rem', fontWeight: '700', color: '#334155', whiteSpace: 'nowrap' }}>
                          Cant: 1 pieza
                        </span>
                        <button
                          onClick={asignarPieza}
                          style={{
                            padding: '0.65rem 1.25rem',
                            backgroundColor: '#691B31',
                            color: 'white',
                            border: 'none',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            fontWeight: '700',
                            fontSize: '0.875rem',
                            boxShadow: '0 2px 4px rgba(105,27,49,0.2)'
                          }}
                        >
                          Asignar
                        </button>
                      </div>

                      {/* Selector de estado/destino de la pieza reemplazada */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap', paddingTop: '0.6rem', borderTop: '1px dashed #D1D5DB' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: '600', color: '#4B5563' }}>
                          Destino de la refacción reemplazada:
                        </span>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button
                            type="button"
                            onClick={() => setEstadoPiezaReemplazada('reparacion')}
                            style={{
                              padding: '0.3rem 0.65rem',
                              borderRadius: '6px',
                              border: estadoPiezaReemplazada === 'reparacion' ? '1.5px solid #2563EB' : '1px solid #D1D5DB',
                              backgroundColor: estadoPiezaReemplazada === 'reparacion' ? '#EFF6FF' : 'white',
                              color: estadoPiezaReemplazada === 'reparacion' ? '#1D4ED8' : '#6B7280',
                              fontSize: '0.78rem',
                              fontWeight: estadoPiezaReemplazada === 'reparacion' ? '700' : '500',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              transition: 'all 0.15s'
                            }}
                          >
                            <FaWrench size={11} /> A Reparación
                          </button>
                          <button
                            type="button"
                            onClick={() => setEstadoPiezaReemplazada('danada')}
                            style={{
                              padding: '0.3rem 0.65rem',
                              borderRadius: '6px',
                              border: estadoPiezaReemplazada === 'danada' ? '1.5px solid #DC2626' : '1px solid #D1D5DB',
                              backgroundColor: estadoPiezaReemplazada === 'danada' ? '#FEF2F2' : 'white',
                              color: estadoPiezaReemplazada === 'danada' ? '#B91C1C' : '#6B7280',
                              fontSize: '0.78rem',
                              fontWeight: estadoPiezaReemplazada === 'danada' ? '700' : '500',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              transition: 'all 0.15s'
                            }}
                          >
                            <FaExclamationTriangle size={11} /> Dañada / Para baja
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {verDetalle.piezasAsignadas && verDetalle.piezasAsignadas.length > 0 ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '0.75rem' }}>
                      {verDetalle.piezasAsignadas.map((p, idx) => (
                        <div key={idx} style={{
                          padding: '0.85rem 1rem',
                          backgroundColor: 'white',
                          border: '1px solid #E5E7EB',
                          borderRadius: '12px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.75rem',
                          boxShadow: '0 2px 8px -2px rgba(0,0,0,0.05)',
                          transition: 'transform 0.2s, box-shadow 0.2s',
                          position: 'relative'
                        }}
                          onMouseOver={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 4px 12px -2px rgba(0,0,0,0.08)' }}
                          onMouseOut={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 2px 8px -2px rgba(0,0,0,0.05)' }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0, flex: 1 }}>
                            <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: '#FEF3C7', color: '#D97706', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem', flexShrink: 0 }}>
                              <i className="fa-solid fa-microchip"></i>
                            </div>
                            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                              <span style={{ fontWeight: '700', fontSize: '0.9rem', color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {p.componente?.nombre || 'Pieza'}
                              </span>
                              <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', fontSize: '0.75rem', color: '#6B7280', flexWrap: 'wrap' }}>
                                <span style={{ backgroundColor: '#F3F4F6', padding: '0.15rem 0.4rem', borderRadius: '4px', fontWeight: '600', color: '#374151' }}>
                                  Cant: {p.cantidad}
                                </span>
                                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {p.componente?.marca} {p.componente?.modelo}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Botón para remover/desasignar pieza */}
                          <button
                            type="button"
                            onClick={() => desasignarPieza(p.id, p.componente?.nombre)}
                            title="Desasignar y devolver al stock"
                            style={{
                              backgroundColor: '#FEE2E2',
                              border: 'none',
                              color: '#DC2626',
                              cursor: 'pointer',
                              padding: '0.45rem',
                              borderRadius: '8px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                              transition: 'all 0.2s'
                            }}
                            onMouseOver={e => e.currentTarget.style.backgroundColor = '#FECACA'}
                            onMouseOut={e => e.currentTarget.style.backgroundColor = '#FEE2E2'}
                          >
                            <FaTrashAlt size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.85rem', color: '#9CA3AF', fontStyle: 'italic' }}>No se han asignado piezas o refacciones.</div>
                  )}

                  {/* SECCIÓN APARTE: PIEZAS REEMPLAZADAS */}
                  {verDetalle.piezasAsignadas && verDetalle.piezasAsignadas.length > 0 && (
                    <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid #E5E7EB' }}>
                      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '0.65rem' }}>
                        <strong style={{ fontSize: '0.95rem', color: '#111827', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <FaSyncAlt style={{ color: '#0284C7' }} /> Pieza Reemplazada:
                        </strong>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '0.75rem' }}>
                        {verDetalle.piezasAsignadas.map((asignacion, idx) => {
                          const estadoPieza = asignacion.estadoPiezaReemplazada || 'reparacion';
                          const esReparacion = estadoPieza === 'reparacion';

                          return (
                            <div key={`reemplazada-${idx}`} style={{
                              padding: '0.85rem 1rem',
                              backgroundColor: 'white',
                              border: '1px solid #E5E7EB',
                              borderRadius: '12px',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.65rem',
                              boxShadow: '0 2px 8px -2px rgba(0,0,0,0.05)',
                              transition: 'transform 0.2s, box-shadow 0.2s'
                            }}
                              onMouseOver={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 4px 12px -2px rgba(0,0,0,0.08)' }}
                              onMouseOut={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 2px 8px -2px rgba(0,0,0,0.05)' }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{
                                  width: '38px',
                                  height: '38px',
                                  borderRadius: '10px',
                                  backgroundColor: esReparacion ? '#EFF6FF' : '#FEF2F2',
                                  color: esReparacion ? '#2563EB' : '#DC2626',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '1.05rem',
                                  flexShrink: 0
                                }}>
                                  <i className="fa-solid fa-wrench"></i>
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ fontWeight: '700', fontSize: '0.9rem', color: '#1E293B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {asignacion.componente?.nombre || 'Pieza'} (Pieza Reemplazada)
                                  </div>
                                  <div style={{ fontSize: '0.75rem', color: esReparacion ? '#0284C7' : '#DC2626', fontWeight: '600', marginTop: '0.1rem' }}>
                                    Estado actual: {esReparacion ? 'En Reparación' : 'Dañada / Para baja'}
                                  </div>
                                </div>
                              </div>

                              {/* Botones de cambio de estado */}
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '0.5rem', borderTop: '1px solid #F3F4F6', gap: '0.5rem' }}>
                                <span style={{ fontSize: '0.75rem', color: '#6B7280', fontWeight: '600' }}>Destino:</span>
                                <div style={{ display: 'flex', gap: '0.35rem' }}>
                                  <button
                                    type="button"
                                    onClick={() => cambiarEstadoPiezaReemplazada(asignacion.id, 'reparacion')}
                                    style={{
                                      padding: '0.28rem 0.65rem',
                                      fontSize: '0.75rem',
                                      fontWeight: '700',
                                      borderRadius: '6px',
                                      border: esReparacion ? '1.5px solid #0284C7' : '1px solid #D1D5DB',
                                      backgroundColor: esReparacion ? '#0284C7' : 'white',
                                      color: esReparacion ? 'white' : '#475569',
                                      cursor: 'pointer',
                                      transition: 'all 0.15s',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.3rem'
                                    }}
                                  >
                                    <FaWrench size={11} /> Reparación
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => cambiarEstadoPiezaReemplazada(asignacion.id, 'danada')}
                                    style={{
                                      padding: '0.28rem 0.65rem',
                                      fontSize: '0.75rem',
                                      fontWeight: '700',
                                      borderRadius: '6px',
                                      border: !esReparacion ? '1.5px solid #DC2626' : '1px solid #D1D5DB',
                                      backgroundColor: !esReparacion ? '#DC2626' : 'white',
                                      color: !esReparacion ? 'white' : '#475569',
                                      cursor: 'pointer',
                                      transition: 'all 0.15s',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '0.3rem'
                                    }}
                                  >
                                    <FaExclamationTriangle size={11} /> Dañada
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* ATENCIÓN Y CIERRE DEL REPORTE */}
                <div style={{ gridColumn: '1 / -1' }}>
                  <AtencionReporte
                    reporte={verDetalle}
                    tipo="semaforo"
                    user={user}
                    apiBaseUrl={API_BASE_URL}
                    onActualizado={(reporteActualizado) => {
                      setVerDetalle(reporteActualizado)
                      cargarReportes()
                      notificarCambioReporte()
                    }}
                  />
                </div>

              </div>

              <button
                onClick={cerrarDetalle}
                style={{ marginTop: '1.5rem', padding: '0.75rem', backgroundColor: '#BC955B', color: 'white', border: 'none', borderRadius: '10px', width: '100%', fontSize: '0.9rem', fontWeight: '700', cursor: 'pointer' }}
              >
                Cerrar Detalles
              </button>
            </div>
          </div>
        )}

        {/* MODAL DE CONFIRMACIÓN DE RESOLUCIÓN */}
        {confirmResuelto.visible && (
          <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2050, padding: '1rem' }}>
            <div style={{ backgroundColor: 'white', padding: '1.75rem', borderRadius: '16px', width: '90%', maxWidth: '400px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)', textAlign: 'center' }}>
              <div style={{ backgroundColor: '#FEF3C7', color: '#D97706', width: '54px', height: '54px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', margin: '0 auto 1.25rem', fontWeight: 'bold' }}>
                ?
              </div>
              <h3 style={{ color: '#111827', marginBottom: '0.75rem', fontSize: '1.2rem', fontWeight: '800' }}>¿Confirmar Resolución?</h3>
              <p style={{ color: '#6B7280', fontSize: '0.9rem', marginBottom: '1.5rem', lineHeight: '1.5' }}>
                Una vez marcado como <strong>Resuelto</strong>, no podrás volver a cambiar el estado de este reporte.
              </p>
              <div style={{ display: 'flex', gap: '0.85rem', justifyContent: 'center' }}>
                <button
                  onClick={() => setConfirmResuelto({ visible: false, id: null })}
                  style={{ flex: 1, padding: '0.65rem', backgroundColor: '#F3F4F6', color: '#374151', border: '1px solid #D1D5DB', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' }}
                >
                  Cancelar
                </button>
                <button
                  onClick={() => {
                    cambiarEstado(confirmResuelto.id, 'resuelto');
                    setConfirmResuelto({ visible: false, id: null });
                  }}
                  style={{ flex: 1, padding: '0.65rem', backgroundColor: '#BC955B', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '700', cursor: 'pointer' }}
                >
                  Aceptar
                </button>
              </div>
            </div>
          </div>
        )}

      </div>

      <VisorFotoModal
        src={fotoAmpliada?.src}
        alt={fotoAmpliada?.alt}
        onClose={() => setFotoAmpliada(null)}
      />
    </div>
  )
}

// Componente Customizado para el Inventario con 3 niveles (Categoría -> Artículo Único -> Modelos)
const CustomInventorySelect = ({ value, onChange, inventario = [], piezasAsignadas = [] }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [hoveredCategory, setHoveredCategory] = useState(null);
  const [hoveredArticle, setHoveredArticle] = useState(null);
  const selectRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (selectRef.current && !selectRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const assignedIds = new Set(
    piezasAsignadas.map(p => Number(p.componenteId || p.componente?.id)).filter(Boolean)
  );

  const selectedOption = inventario.find(o => o.id === Number(value));

  // Opciones filtradas en caso de búsqueda directa
  const filteredOptions = inventario.filter(o => {
    const searchTerm = search.toLowerCase();
    return (
      (o.nombre && o.nombre.toLowerCase().includes(searchTerm)) ||
      (o.categoria && o.categoria.toLowerCase().includes(searchTerm)) ||
      (o.marca && o.marca.toLowerCase().includes(searchTerm)) ||
      (o.modelo && o.modelo.toLowerCase().includes(searchTerm)) ||
      (o.descripcion && o.descripcion.toLowerCase().includes(searchTerm))
    );
  });

  // Agrupación jerárquica en 3 niveles: Categoría -> Artículo Único -> Modelos/Variantes
  const jerarquia = useMemo(() => {
    const data = {};
    inventario.forEach(item => {
      const cat = item.categoria || 'Sin Categoría';
      const rawNombre = (item.nombre || item.descripcion || 'Sin Nombre').trim();

      if (!data[cat]) data[cat] = {};
      if (!data[cat][rawNombre]) {
        data[cat][rawNombre] = {
          nombre: rawNombre,
          categoria: cat,
          items: [],
          totalDisponible: 0
        };
      }
      data[cat][rawNombre].items.push(item);
      data[cat][rawNombre].totalDisponible += Number(item.cantidad || 0);
    });
    return data;
  }, [inventario]);

  const categorias = Object.keys(jerarquia);

  // Auto-seleccionar primera categoría si no hay seleccionada
  const activeCategory = hoveredCategory || (categorias.length > 0 ? categorias[0] : null);
  const articulosEnCategoria = activeCategory && jerarquia[activeCategory] ? Object.values(jerarquia[activeCategory]) : [];
  const activeArticle = hoveredArticle && jerarquia[activeCategory]?.[hoveredArticle]
    ? jerarquia[activeCategory][hoveredArticle]
    : (articulosEnCategoria.length > 0 ? articulosEnCategoria[0] : null);

  const modelosEnArticulo = activeArticle ? activeArticle.items : [];

  return (
    <div ref={selectRef} style={{ position: 'relative', flex: 1, minWidth: '240px' }}>
      <div
        onClick={() => setIsOpen(!isOpen)}
        style={{
          padding: '0.65rem 1rem',
          border: isOpen ? '1.5px solid #2563EB' : '1px solid #D1D5DB',
          borderRadius: '8px',
          fontSize: '0.9rem',
          backgroundColor: 'white',
          cursor: 'pointer',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          transition: 'all 0.2s'
        }}
      >
        <span>
          {selectedOption ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#111827', fontWeight: '600' }}>
              {selectedOption.nombre || selectedOption.descripcion}
              {selectedOption.modelo ? ` — Mod: ${selectedOption.modelo}` : (selectedOption.marca ? ` (${selectedOption.marca})` : '')}
              <span style={{ fontSize: '0.75rem', color: '#6B7280', fontWeight: 'normal' }}>
                (Disp: {selectedOption.cantidad ?? 'N/A'})
              </span>
            </span>
          ) : (
            <span style={{ color: '#9CA3AF', fontWeight: '400' }}>-- Seleccionar pieza --</span>
          )}
        </span>
        <FaChevronRight size={12} style={{ transform: isOpen ? 'rotate(-90deg)' : 'rotate(90deg)', transition: '0.2s', color: '#6B7280' }} />
      </div>

      {isOpen && (
        <div style={{ position: 'absolute', bottom: '100%', left: 0, marginBottom: '0.5rem', backgroundColor: 'white', borderRadius: '12px', boxShadow: '0 -6px 25px rgba(0,0,0,0.15)', zIndex: 50, border: '1px solid #E5E7EB', overflow: 'hidden', width: '100%', minWidth: '560px', maxWidth: '680px' }}>
          <div style={{ padding: '0.6rem 0.8rem', borderBottom: '1px solid #E5E7EB', backgroundColor: '#ffffff' }}>
            <input
              type="text"
              placeholder="Buscar componente por nombre, marca o modelo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
              style={{ width: '100%', padding: '0.55rem 0.85rem', borderRadius: '8px', border: '1px solid #D1D5DB', outline: 'none', fontSize: '0.85rem' }}
              onClick={(e) => e.stopPropagation()}
            />
          </div>

          <div style={{ display: 'flex', height: '260px' }}>
            {search ? (
              <div style={{ flex: 1, padding: '0.5rem', overflowY: 'auto' }}>
                {filteredOptions.length > 0 ? filteredOptions.map(opcion => {
                  const yaAsignada = assignedIds.has(opcion.id);
                  const sinStock = Number(opcion.cantidad) <= 0;
                  const deshabilitada = yaAsignada || sinStock;

                  return (
                    <div
                      key={opcion.id}
                      onClick={() => {
                        if (deshabilitada) return;
                        onChange(opcion.id);
                        setIsOpen(false);
                        setSearch('');
                      }}
                      style={{
                        padding: '0.65rem 0.85rem',
                        cursor: deshabilitada ? 'not-allowed' : 'pointer',
                        opacity: deshabilitada ? 0.6 : 1,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.75rem',
                        borderRadius: '8px',
                        backgroundColor: value === opcion.id ? '#FEF3C7' : 'transparent'
                      }}
                      onMouseOver={e => { if (!deshabilitada) e.currentTarget.style.backgroundColor = '#FFFBEB'; }}
                      onMouseOut={e => { e.currentTarget.style.backgroundColor = value === opcion.id ? '#FEF3C7' : 'transparent'; }}
                    >
                      <FaCogs color="#BC955B" size={16} />
                      <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: '600', color: '#111827' }}>
                            {opcion.nombre || opcion.descripcion} {opcion.modelo ? `— Mod: ${opcion.modelo}` : ''}
                          </span>
                          {yaAsignada && (
                            <span style={{ fontSize: '0.7rem', color: '#B91C1C', backgroundColor: '#FEE2E2', padding: '0.1rem 0.35rem', borderRadius: '4px', fontWeight: '700' }}>
                              Ya asignada
                            </span>
                          )}
                        </div>
                        <span style={{ fontSize: '0.75rem', color: '#6B7280' }}>
                          Cat: {opcion.categoria || 'N/A'} | Disp: {opcion.cantidad ?? 'N/A'} {opcion.marca ? `| Marca: ${opcion.marca}` : ''}
                        </span>
                      </div>
                    </div>
                  );
                }) : (
                  <div style={{ padding: '2rem', color: '#6B7280', textAlign: 'center', fontSize: '0.85rem' }}>
                    No se encontraron piezas para "{search}"
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* 1. Columna de Categorías (Nivel 1) */}
                <div style={{ width: '28%', borderRight: '1px solid #E5E7EB', overflowY: 'auto', padding: '0.4rem', backgroundColor: '#ffffff' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: '700', textTransform: 'uppercase', color: '#9CA3AF', padding: '0.3rem 0.5rem' }}>
                    Categorías
                  </div>
                  {categorias.map((group) => (
                    <div
                      key={group}
                      onMouseEnter={() => {
                        setHoveredCategory(group);
                        setHoveredArticle(null);
                      }}
                      style={{
                        padding: '0.6rem 0.65rem',
                        cursor: 'pointer',
                        borderRadius: '8px',
                        fontWeight: '600',
                        fontSize: '0.825rem',
                        color: activeCategory === group ? '#BC955B' : '#4B5563',
                        backgroundColor: activeCategory === group ? '#FEF3C7' : 'transparent',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}
                    >
                      <span style={{ textTransform: 'capitalize' }}>{group}</span>
                      <FaChevronRight size={9} style={{ opacity: activeCategory === group ? 1 : 0.3 }} />
                    </div>
                  ))}
                </div>

                {/* 2. Columna de Artículos Únicos (Nivel 2) */}
                <div style={{ width: '36%', borderRight: '1px solid #E5E7EB', overflowY: 'auto', padding: '0.4rem', backgroundColor: '#F9FAFB' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: '700', textTransform: 'uppercase', color: '#9CA3AF', padding: '0.3rem 0.5rem' }}>
                    Artículos
                  </div>
                  {articulosEnCategoria.length > 0 ? (
                    articulosEnCategoria.map((art) => {
                      const isSelectedArt = activeArticle?.nombre === art.nombre;
                      return (
                        <div
                          key={art.nombre}
                          onMouseEnter={() => setHoveredArticle(art.nombre)}
                          onClick={() => setHoveredArticle(art.nombre)}
                          style={{
                            padding: '0.55rem 0.65rem',
                            cursor: 'pointer',
                            borderRadius: '8px',
                            backgroundColor: isSelectedArt ? '#FEF3C7' : 'transparent',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            marginBottom: '0.2rem'
                          }}
                          onMouseOver={e => { if (!isSelectedArt) e.currentTarget.style.backgroundColor = '#F3F4F6'; }}
                          onMouseOut={e => { if (!isSelectedArt) e.currentTarget.style.backgroundColor = 'transparent'; }}
                        >
                          <FaCogs color={isSelectedArt ? '#BC955B' : '#6B7280'} size={13} />
                          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
                            <span style={{ fontSize: '0.825rem', fontWeight: '600', color: isSelectedArt ? '#BC955B' : '#1F2937', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {art.nombre}
                            </span>
                            <span style={{ fontSize: '0.7rem', color: '#6B7280' }}>
                              Total Disp: {art.totalDisponible} {art.items.length > 1 ? `(${art.items.length} modelos)` : ''}
                            </span>
                          </div>
                          <FaChevronRight size={9} style={{ opacity: isSelectedArt ? 1 : 0.3, color: '#BC955B' }} />
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ padding: '2rem 0.5rem', textAlign: 'center', color: '#9CA3AF', fontSize: '0.75rem' }}>
                      Sin artículos
                    </div>
                  )}
                </div>

                {/* 3. Columna de Modelos / Variantes Específicas (Nivel 3) */}
                <div style={{ width: '36%', overflowY: 'auto', padding: '0.4rem', backgroundColor: '#ffffff' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: '700', textTransform: 'uppercase', color: '#9CA3AF', padding: '0.3rem 0.5rem' }}>
                    Modelos / Piezas
                  </div>
                  {modelosEnArticulo.length > 0 ? (
                    modelosEnArticulo.map((opcion) => {
                      const yaAsignada = assignedIds.has(opcion.id);
                      const sinStock = Number(opcion.cantidad) <= 0;
                      const deshabilitada = yaAsignada || sinStock;
                      const isCurrentVal = value === opcion.id;

                      const labelModelo = opcion.modelo || opcion.marca
                        ? `${opcion.marca ? opcion.marca + ' ' : ''}${opcion.modelo || ''}`.trim()
                        : (opcion.numeroSerie ? `S/N: ${opcion.numeroSerie}` : 'Modelo Estándar');

                      return (
                        <div
                          key={opcion.id}
                          onClick={() => {
                            if (deshabilitada) return;
                            onChange(opcion.id);
                            setIsOpen(false);
                            setSearch('');
                          }}
                          style={{
                            padding: '0.55rem 0.65rem',
                            cursor: deshabilitada ? 'not-allowed' : 'pointer',
                            opacity: deshabilitada ? 0.5 : 1,
                            borderRadius: '8px',
                            backgroundColor: isCurrentVal ? '#D1FAE5' : 'transparent',
                            border: isCurrentVal ? '1px solid #10B981' : '1px solid transparent',
                            marginBottom: '0.25rem',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.15rem'
                          }}
                          onMouseOver={e => { if (!deshabilitada && !isCurrentVal) e.currentTarget.style.backgroundColor = '#EFF6FF'; }}
                          onMouseOut={e => { if (!deshabilitada && !isCurrentVal) e.currentTarget.style.backgroundColor = 'transparent'; }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '0.8rem', fontWeight: '700', color: isCurrentVal ? '#065F46' : '#111827' }}>
                              {labelModelo}
                            </span>
                            {yaAsignada && (
                              <span style={{ fontSize: '0.65rem', color: '#B91C1C', backgroundColor: '#FEE2E2', padding: '0.05rem 0.3rem', borderRadius: '4px', fontWeight: '700' }}>
                                Ya asignada
                              </span>
                            )}
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem', color: '#6B7280' }}>
                            <span>Disp: {opcion.cantidad ?? 1}</span>
                            {opcion.estadoFisico && <span style={{ color: '#059669' }}>{opcion.estadoFisico}</span>}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ padding: '2rem 0.5rem', textAlign: 'center', color: '#9CA3AF', fontSize: '0.75rem' }}>
                      Selecciona un artículo
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};