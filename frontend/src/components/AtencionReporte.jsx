import { useState, useRef, useEffect } from 'react'
import Swal from 'sweetalert2'
import { FaCheck, FaCheckCircle, FaCamera, FaSignature, FaTrash, FaCalendarAlt, FaUserCheck, FaTools, FaEdit, FaLock, FaTimes, FaSave, FaExclamationTriangle, FaSyncAlt, FaImages } from 'react-icons/fa'
import { useAuth } from '../context/AuthContext'
import { notificarCambioReporte } from '../utils/notificacionesLeidas'
import ModalCamara from './ModalCamara'
import VisorFotoModal from './VisorFotoModal'
import { formatearNombrePorApellido } from '../utils/formatoNombre'
import {
  claveReporteOffline,
  esErrorDeConexion,
  fetchConTimeout,
  guardarBorradorOffline,
  obtenerBorradorOffline,
  eliminarBorradorOffline,
  encolarCierreOffline,
  obtenerPendienteOffline,
  eliminarDeColaOffline,
  desempaquetarEvidencias,
  sincronizarColaOffline,
  EVENTO_COLA_OFFLINE,
  EVENTO_REPORTE_SINCRONIZADO,
} from '../utils/offlineCierres'

export default function AtencionReporte({ reporte, tipo, user: propUser, onActualizado, apiBaseUrl }) {
  const { user: contextUser } = useAuth() || {}
  const currentUser = propUser || contextUser
  const esSemaforo = tipo === 'semaforo'

  const canvasRef = useRef(null)
  const fileInputRef = useRef(null)
  const cameraInputRef = useRef(null)
  // Estado de cámara
  const [camaraAbierta, setCamaraAbierta] = useState(false)

  const [dibujando, setDibujando] = useState(false)
  const [hayFirma, setHayFirma] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [modoEdicionResuelto, setModoEdicionResuelto] = useState(false)
  const [cambiarFirma, setCambiarFirma] = useState(false)
  const [agregandoFirmaPendiente, setAgregandoFirmaPendiente] = useState(false)
  const [fotoAmpliada, setFotoAmpliada] = useState(null)
  const [pendienteOffline, setPendienteOffline] = useState(null)
  const [borradorRecuperado, setBorradorRecuperado] = useState(false)
  const [reintentandoOffline, setReintentandoOffline] = useState(false)
  const firmaBase64Ref = useRef(null)
  const borradorListoRef = useRef(false)

  const claveOffline = claveReporteOffline(tipo, reporte?.id)

  const pad2 = (n) => String(n).padStart(2, '0')

  const obtenerFechaHoy = () => {
    const d = new Date()
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
  }

  const obtenerHoraAhora = () => {
    const d = new Date()
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  }

  const extraerFechaYHora = (fechaIso) => {
    if (!fechaIso) {
      return { fecha: obtenerFechaHoy(), hora: obtenerHoraAhora() }
    }
    const d = new Date(fechaIso)
    if (isNaN(d.getTime())) {
      return { fecha: obtenerFechaHoy(), hora: obtenerHoraAhora() }
    }
    return {
      fecha: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`,
      hora: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
    }
  }

  const construirFechaResolucion = (fechaStr, horaStr) => {
    const fecha = fechaStr || obtenerFechaHoy()
    let hora = horaStr || obtenerHoraAhora()
    if (hora.length === 5) {
      hora = `${hora}:00`
    }
    const offsetMin = new Date().getTimezoneOffset()
    const signo = offsetMin <= 0 ? '+' : '-'
    const absMin = Math.abs(offsetMin)
    const hh = pad2(Math.floor(absMin / 60))
    const mm = pad2(absMin % 60)
    return `${fecha}T${hora}${signo}${hh}:${mm}`
  }

  const obtenerNombreSesion = () => formatearNombrePorApellido(currentUser?.nombre || currentUser?.username || '')

  const [datosCierre, setDatosCierre] = useState(() => {
    const fh = extraerFechaYHora(reporte?.fechaResolucion)
    return {
      tecnicoAtendio: reporte?.tecnicoAtendio ? formatearNombrePorApellido(reporte.tecnicoAtendio) : obtenerNombreSesion(),
      fechaAtencion: fh.fecha,
      horaAtencion: fh.hora,
      diagnostico: reporte?.diagnosticoSolucion || '',
      descripcion: reporte?.descripcion || '',
      evidenciasSolucion: []
    }
  })
  const [vistasPreviasEvidencia, setVistasPreviasEvidencia] = useState([])

  const dibujarFirmaEnCanvas = (base64) => {
    if (!base64) return
    firmaBase64Ref.current = base64
    const intentar = (intentos = 0) => {
      const canvas = canvasRef.current
      if (!canvas) {
        if (intentos < 8) setTimeout(() => intentar(intentos + 1), 60)
        return
      }
      const ctx = canvas.getContext('2d')
      const img = new Image()
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        configurarCanvasCtx(ctx)
        setHayFirma(true)
      }
      img.src = base64
    }
    intentar()
  }

  // Sincronizar campos solo cuando cambia de reporte o de estado (evita borrar datos al refrescar detalles con señal lenta)
  useEffect(() => {
    let cancelado = false
    borradorListoRef.current = false
    setBorradorRecuperado(false)
    firmaBase64Ref.current = null

    const fh = extraerFechaYHora(reporte?.fechaResolucion)
    const estadoBase = {
      tecnicoAtendio: reporte?.tecnicoAtendio ? formatearNombrePorApellido(reporte.tecnicoAtendio) : obtenerNombreSesion(),
      fechaAtencion: fh.fecha,
      horaAtencion: fh.hora,
      diagnostico: reporte?.diagnosticoSolucion || '',
      descripcion: reporte?.descripcion || '',
      evidenciasSolucion: []
    }
    setDatosCierre(estadoBase)
    setVistasPreviasEvidencia(prev => {
      prev.forEach(vp => { if (vp.url) URL.revokeObjectURL(vp.url) })
      return []
    })
    setHayFirma(false)
    setModoEdicionResuelto(false)
    setCambiarFirma(false)
    setAgregandoFirmaPendiente(false)
    setCamaraAbierta(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (cameraInputRef.current) cameraInputRef.current.value = ''
    if (canvasRef.current) {
      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.beginPath()
    }

    if (!reporte?.id) {
      borradorListoRef.current = true
      return
    }

    // Revisar si existe un cierre ya encolado offline o un borrador guardado localmente
    Promise.all([
      obtenerPendienteOffline(claveOffline),
      obtenerBorradorOffline(claveOffline),
    ]).then(([pendiente, borrador]) => {
      if (cancelado) return
      setPendienteOffline(pendiente || null)

      if (!pendiente && borrador && reporte?.estado !== 'resuelto') {
        const archivosRestaurados = desempaquetarEvidencias(borrador.evidencias)
        const tieneAlgo =
          Boolean(borrador.diagnostico && borrador.diagnostico !== (reporte?.diagnosticoSolucion || '')) ||
          archivosRestaurados.length > 0 ||
          Boolean(borrador.firmaBase64)

        if (tieneAlgo) {
          setDatosCierre(prev => ({
            ...prev,
            tecnicoAtendio: borrador.tecnicoAtendio || prev.tecnicoAtendio,
            fechaAtencion: borrador.fechaAtencion || prev.fechaAtencion,
            horaAtencion: borrador.horaAtencion || prev.horaAtencion,
            diagnostico: borrador.diagnostico ?? prev.diagnostico,
            evidenciasSolucion: archivosRestaurados,
          }))
          if (archivosRestaurados.length > 0) {
            setVistasPreviasEvidencia(
              archivosRestaurados.map((file, idx) => ({
                id: `rest-${Date.now()}-${idx}`,
                url: URL.createObjectURL(file),
                name: file.name,
                size: (file.size / (1024 * 1024)).toFixed(2),
              }))
            )
          }
          if (borrador.firmaBase64) {
            dibujarFirmaEnCanvas(borrador.firmaBase64)
          }
          setBorradorRecuperado(true)
        }
      }
      borradorListoRef.current = true
    })

    return () => { cancelado = true }
  }, [reporte?.id, reporte?.estado])

  // Escuchar cambios en la cola offline / sincronizaciones completadas
  useEffect(() => {
    const actualizarPendiente = async () => {
      if (!reporte?.id) return
      const p = await obtenerPendienteOffline(claveOffline)
      setPendienteOffline(p || null)
    }
    const onSincronizado = (e) => {
      const lista = e?.detail?.sincronizados || []
      const match = lista.find((s) => s.clave === claveOffline)
      if (match) {
        setPendienteOffline(null)
        setBorradorRecuperado(false)
        if (match.data && onActualizado) {
          onActualizado(match.data)
        }
      }
    }
    window.addEventListener(EVENTO_COLA_OFFLINE, actualizarPendiente)
    window.addEventListener(EVENTO_REPORTE_SINCRONIZADO, onSincronizado)
    return () => {
      window.removeEventListener(EVENTO_COLA_OFFLINE, actualizarPendiente)
      window.removeEventListener(EVENTO_REPORTE_SINCRONIZADO, onSincronizado)
    }
  }, [claveOffline, reporte?.id])

  // Auto-respaldo automático en IndexedDB mientras el usuario llena solución, fotos o firma
  useEffect(() => {
    if (!borradorListoRef.current || !reporte?.id || reporte?.estado === 'resuelto' || pendienteOffline) return
    const tieneContenido =
      Boolean((datosCierre.diagnostico || '').trim() && (datosCierre.diagnostico || '').trim() !== (reporte?.diagnosticoSolucion || '').trim()) ||
      (datosCierre.evidenciasSolucion?.length || 0) > 0 ||
      Boolean(hayFirma && firmaBase64Ref.current)

    const timer = setTimeout(() => {
      if (tieneContenido) {
        guardarBorradorOffline(claveOffline, {
          tecnicoAtendio: datosCierre.tecnicoAtendio,
          fechaAtencion: datosCierre.fechaAtencion,
          horaAtencion: datosCierre.horaAtencion,
          diagnostico: datosCierre.diagnostico,
          firmaBase64: hayFirma ? firmaBase64Ref.current : null,
          evidenciasSolucion: datosCierre.evidenciasSolucion,
        })
      }
    }, 350)

    return () => clearTimeout(timer)
  }, [
    claveOffline,
    reporte?.id,
    reporte?.estado,
    pendienteOffline,
    datosCierre.tecnicoAtendio,
    datosCierre.fechaAtencion,
    datosCierre.horaAtencion,
    datosCierre.diagnostico,
    datosCierre.evidenciasSolucion,
    hayFirma,
  ])

  const configurarCanvasCtx = (ctx) => {
    if (!ctx) return
    ctx.strokeStyle = '#1E293B'
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
  }

  // Inicializar canvas de firma
  useEffect(() => {
    if (reporte.estado !== 'resuelto' || (modoEdicionResuelto && cambiarFirma) || agregandoFirmaPendiente) {
      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        configurarCanvasCtx(ctx)
      }
    }
  }, [reporte.estado, reporte.id, modoEdicionResuelto, cambiarFirma, agregandoFirmaPendiente])

  // Métodos de dibujo en Canvas (Mouse y Touch) con escala precisa
  const getCoordinates = (e, canvas) => {
    const rect = canvas.getBoundingClientRect()
    const clientX = e.touches && e.touches.length > 0 ? e.touches[0].clientX : e.clientX
    const clientY = e.touches && e.touches.length > 0 ? e.touches[0].clientY : e.clientY
    const scaleX = canvas.width / (rect.width || 1)
    const scaleY = canvas.height / (rect.height || 1)
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    }
  }

  const iniciarDibujo = (e) => {
    if (e.touches && e.cancelable) e.preventDefault()
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    configurarCanvasCtx(ctx)
    const { x, y } = getCoordinates(e, canvas)
    ctx.beginPath()
    ctx.moveTo(x, y)
    setDibujando(true)
  }

  const dibujar = (e) => {
    if (!dibujando) return
    if (e.touches && e.cancelable) e.preventDefault()
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const { x, y } = getCoordinates(e, canvas)
    ctx.lineTo(x, y)
    ctx.stroke()
    if (!hayFirma) setHayFirma(true)
  }

  const terminarDibujo = (e) => {
    if (!dibujando) return
    if (e && e.touches && e.cancelable) e.preventDefault()
    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      ctx.closePath()
      ctx.beginPath()
      try {
        firmaBase64Ref.current = canvas.toDataURL('image/png')
      } catch {
        // noop
      }
    }
    setDibujando(false)
  }

  const limpiarFirma = () => {
    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.beginPath()
      configurarCanvasCtx(ctx)
    }
    firmaBase64Ref.current = null
    setHayFirma(false)
    setDibujando(false)
  }

  const abrirCamara = () => {
    const espacioDisponible = MAX_FOTOS - (datosCierre.evidenciasSolucion?.length || 0)
    if (espacioDisponible <= 0) {
      Swal.fire('Límite alcanzado', `Solo se permite un máximo de ${MAX_FOTOS} fotografías como evidencia.`, 'warning')
      return
    }
    setCamaraAbierta(true)
  }

  const cerrarCamara = () => {
    setCamaraAbierta(false)
  }

  // Manejo de nuevas fotos de evidencia de solución
  const MAX_FOTOS = tipo === 'oficina' ? 3 : 10

  const agregarArchivosEvidencia = (archivos) => {
    if (!archivos || archivos.length === 0) return

    const espacioDisponible = MAX_FOTOS - (datosCierre.evidenciasSolucion?.length || 0)
    if (espacioDisponible <= 0) {
      Swal.fire('Límite alcanzado', `Solo se permite un máximo de ${MAX_FOTOS} fotografías como evidencia.`, 'warning')
      if (fileInputRef.current) fileInputRef.current.value = ''
      if (cameraInputRef.current) cameraInputRef.current.value = ''
      return
    }

    let archivosAProcesar = archivos
    if (archivos.length > espacioDisponible) {
      Swal.fire(
        'Límite de fotos',
        `Solo puedes agregar ${espacioDisponible} foto(s) más (máximo ${MAX_FOTOS} en total). Se tomarán solo las primeras ${espacioDisponible}.`,
        'info'
      )
      archivosAProcesar = archivos.slice(0, espacioDisponible)
    }

    const archivosValidos = []
    for (const file of archivosAProcesar) {
      if (!file.type.startsWith('image/')) {
        Swal.fire('Formato no válido', `El archivo "${file.name}" no es una imagen válida (JPG, PNG, WEBP).`, 'error')
        continue
      }
      if (file.size > 10 * 1024 * 1024) {
        Swal.fire('Tamaño excedido', `La imagen "${file.name}" supera el límite de 10 MB.`, 'error')
        continue
      }
      archivosValidos.push(file)
    }

    if (archivosValidos.length === 0) {
      if (fileInputRef.current) fileInputRef.current.value = ''
      if (cameraInputRef.current) cameraInputRef.current.value = ''
      return
    }

    const nuevasVistas = archivosValidos.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      url: URL.createObjectURL(file),
      name: file.name,
      size: (file.size / (1024 * 1024)).toFixed(2)
    }))

    setDatosCierre(prev => ({
      ...prev,
      evidenciasSolucion: [...(prev.evidenciasSolucion || []), ...archivosValidos]
    }))
    setVistasPreviasEvidencia(prev => [...prev, ...nuevasVistas])

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
    if (cameraInputRef.current) {
      cameraInputRef.current.value = ''
    }
  }

  const manejarFotosSolucion = (e) => {
    const archivos = Array.from(e.target.files || [])
    agregarArchivosEvidencia(archivos)
  }

  const eliminarFotoSolucion = (index) => {
    setDatosCierre(prev => {
      const nuevas = [...(prev.evidenciasSolucion || [])]
      nuevas.splice(index, 1)
      return { ...prev, evidenciasSolucion: nuevas }
    })

    setVistasPreviasEvidencia(prev => {
      const nuevas = [...prev]
      if (nuevas[index]?.url) {
        URL.revokeObjectURL(nuevas[index].url)
      }
      nuevas.splice(index, 1)
      return nuevas
    })
  }

  const eliminarTodasFotosSolucion = () => {
    vistasPreviasEvidencia.forEach(vp => {
      if (vp.url) URL.revokeObjectURL(vp.url)
    })
    setVistasPreviasEvidencia([])
    setDatosCierre(prev => ({ ...prev, evidenciasSolucion: [] }))
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
    if (cameraInputRef.current) {
      cameraInputRef.current.value = ''
    }
  }

  const obtenerRutaEstado = () => {
    if (tipo === 'oficina') return `/api/admin/reportes/oficina/${reporte.id}/estado`
    if (tipo === 'infraestructura') return `/api/admin/reportes/infraestructura/${reporte.id}/estado`
    return `/api/admin/reportes/semaforo/${reporte.id}/estado`
  }

  const obtenerEndpointEstado = () => `${apiBaseUrl}${obtenerRutaEstado()}`

  const obtenerEndpointModificar = () => {
    if (tipo === 'semaforo') return `${apiBaseUrl}/api/admin/reportes/semaforo/${reporte.id}/modificar-resuelto`
    return `${apiBaseUrl}/api/admin/reportes/oficina/${reporte.id}/modificar-resuelto`
  }

  const obtenerRutaFirma = () => {
    if (tipo === 'oficina') return `/api/admin/reportes/oficina/${reporte.id}/firma`
    if (tipo === 'infraestructura') return `/api/admin/reportes/infraestructura/${reporte.id}/firma`
    return `/api/admin/reportes/semaforo/${reporte.id}/firma`
  }

  const obtenerEndpointFirma = () => `${apiBaseUrl}${obtenerRutaFirma()}`

  const reintentarEnvioOfflineAhora = async () => {
    if (!currentUser?.token) return
    setReintentandoOffline(true)
    try {
      const res = await sincronizarColaOffline({ apiBaseUrl, token: currentUser.token })
      if (res.enviados > 0) {
        Swal.fire({
          icon: 'success',
          title: '¡Sincronizado!',
          text: 'El reporte guardado sin conexión se envió correctamente al servidor.',
          timer: 2000,
          showConfirmButton: false
        })
      } else {
        Swal.fire(
          'Sin conexión todavía',
          'El servidor aún no responde. Tus fotos, diagnóstico y firma siguen guardados de forma segura en este dispositivo.',
          'info'
        )
      }
    } finally {
      setReintentandoOffline(false)
    }
  }

  const descartarBorradorLocal = async () => {
    await eliminarBorradorOffline(claveOffline)
    const fh = extraerFechaYHora(reporte?.fechaResolucion)
    setDatosCierre({
      tecnicoAtendio: reporte?.tecnicoAtendio ? formatearNombrePorApellido(reporte.tecnicoAtendio) : obtenerNombreSesion(),
      fechaAtencion: fh.fecha,
      horaAtencion: fh.hora,
      diagnostico: reporte?.diagnosticoSolucion || '',
      descripcion: reporte?.descripcion || '',
      evidenciasSolucion: []
    })
    eliminarTodasFotosSolucion()
    limpiarFirma()
    setBorradorRecuperado(false)
  }

  // Agregar firma de conformidad faltante a un reporte ya resuelto (sin consumir la modificación única)
  const guardarFirmaPendiente = async () => {
    if (!hayFirma || !canvasRef.current) {
      Swal.fire({
        title: 'Firma requerida',
        text: 'Por favor dibuja la firma de conformidad en el recuadro antes de guardar.',
        icon: 'warning',
        confirmButtonColor: '#BC955B'
      })
      return
    }

    const firmaBase64 = canvasRef.current.toDataURL('image/png')
    const guardarFirmaOffline = async () => {
      const registro = await encolarCierreOffline({
        clave: claveOffline,
        reporteId: reporte.id,
        tipo,
        folio: reporte.folio || `#${reporte.id}`,
        accion: 'firma_pendiente',
        rutaEndpoint: obtenerRutaFirma(),
        campos: { firma_satisfaccion: firmaBase64 },
      })
      setPendienteOffline(registro)
      setAgregandoFirmaPendiente(false)
      Swal.fire({
        title: 'Firma guardada sin conexión',
        text: 'No hay señal en este momento, pero la firma quedó resguardada en tu dispositivo. Se enviará automáticamente cuando recuperes internet.',
        icon: 'info',
        confirmButtonColor: '#691B31'
      })
    }

    setGuardando(true)
    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        await guardarFirmaOffline()
        return
      }

      const res = await fetchConTimeout(
        obtenerEndpointFirma(),
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${currentUser?.token}`
          },
          body: JSON.stringify({ firma_satisfaccion: firmaBase64 })
        },
        25000
      )

      if (esErrorDeConexion(null, res)) {
        await guardarFirmaOffline()
        return
      }

      const json = await res.json()
      if (res.ok && json.ok) {
        await eliminarDeColaOffline(claveOffline)
        await eliminarBorradorOffline(claveOffline)
        Swal.fire({
          title: '¡Firma guardada!',
          text: 'La firma de conformidad se registró correctamente en el reporte.',
          icon: 'success',
          timer: 1800,
          showConfirmButton: false
        })
        setAgregandoFirmaPendiente(false)
        setHayFirma(false)
        firmaBase64Ref.current = null
        notificarCambioReporte()
        if (onActualizado) {
          onActualizado(json.data)
        }
      } else {
        Swal.fire('Error', json.error || 'No se pudo guardar la firma.', 'error')
      }
    } catch (err) {
      console.error('Error al guardar firma pendiente:', err)
      if (esErrorDeConexion(err)) {
        await guardarFirmaOffline()
      } else {
        Swal.fire('Error', 'No se pudo guardar la firma. Intenta nuevamente.', 'error')
      }
    } finally {
      setGuardando(false)
    }
  }

  // Guardar atención como En Proceso (no exige fotografía; la foto es obligatoria al cerrar como Resuelto)
  const guardarEnProcesoSinFirma = async (omitirConfirmacion = false) => {
    if (!datosCierre.tecnicoAtendio.trim()) {
      Swal.fire({
        title: 'Campo obligatorio',
        text: 'Por favor indique quién atiende el reporte.',
        icon: 'warning',
        confirmButtonColor: '#BC955B'
      })
      return
    }

    if (!omitirConfirmacion) {
      const confirm = await Swal.fire({
        title: '¿Guardar reporte en Proceso?',
        text: esSemaforo
          ? 'Se guardará el avance sin exigir fotografía todavía. Al cerrar el reporte como Resuelto sí será obligatoria la foto de evidencia.'
          : 'Se guardará el avance sin exigir fotografía ni firma todavía. Al cerrar el reporte como Resuelto serán obligatorias la fotografía de solución y la firma.',
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#1E40AF',
        cancelButtonColor: '#6B7280',
        confirmButtonText: 'Sí, guardar en proceso',
        cancelButtonText: 'Cancelar'
      })
      if (!confirm.isConfirmed) return
    }

    const camposEnvio = {
      estado: 'en_proceso',
      tecnico_atendio: datosCierre.tecnicoAtendio.trim(),
      fecha_resolucion: construirFechaResolucion(datosCierre.fechaAtencion, datosCierre.horaAtencion),
      diagnostico_solucion: datosCierre.diagnostico.trim() || 'Reporte en atención técnica.',
      comentario: 'Atención en proceso',
    }

    const guardarAvanceOffline = async () => {
      const registro = await encolarCierreOffline({
        clave: claveOffline,
        reporteId: reporte.id,
        tipo,
        folio: reporte.folio || `#${reporte.id}`,
        accion: 'en_proceso',
        rutaEndpoint: obtenerRutaEstado(),
        campos: camposEnvio,
        evidencias: datosCierre.evidenciasSolucion || [],
      })
      setPendienteOffline(registro)
      setBorradorRecuperado(false)
      Swal.fire({
        title: 'Guardado sin conexión',
        text: 'Tu avance y evidencia quedaron resguardados en este dispositivo. Se subirán automáticamente en cuanto recuperes internet.',
        icon: 'info',
        confirmButtonColor: '#691B31'
      })
    }

    setGuardando(true)

    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        await guardarAvanceOffline()
        return
      }

      const formData = new FormData()
      Object.entries(camposEnvio).forEach(([k, v]) => formData.append(k, v))

      if (datosCierre.evidenciasSolucion && datosCierre.evidenciasSolucion.length > 0) {
        datosCierre.evidenciasSolucion.forEach((arch) => {
          formData.append('evidencia', arch)
        })
      }

      const res = await fetchConTimeout(
        obtenerEndpointEstado(),
        {
          method: 'PATCH',
          headers: {
            'Authorization': `Bearer ${currentUser?.token}`
          },
          body: formData
        },
        30000
      )

      if (esErrorDeConexion(null, res)) {
        await guardarAvanceOffline()
        return
      }

      const json = await res.json()

      if (res.ok && json.ok) {
        await eliminarDeColaOffline(claveOffline)
        await eliminarBorradorOffline(claveOffline)
        setPendienteOffline(null)
        setBorradorRecuperado(false)
        eliminarTodasFotosSolucion()
        Swal.fire(
          '¡Guardado en Proceso!',
          esSemaforo
            ? 'El reporte quedó en Proceso. Cuando concluya la atención, adjunta la fotografía de evidencia para cerrarlo como Resuelto.'
            : 'El reporte quedó en Proceso. Cuando concluya la atención, adjunta la fotografía de solución y recaba la firma para cerrarlo como Resuelto.',
          'success'
        )
        notificarCambioReporte()
        if (onActualizado) {
          onActualizado(json.data)
        }
      } else {
        Swal.fire('Error', json.error || 'No se pudo guardar el reporte en proceso.', 'error')
      }
    } catch (err) {
      console.error('Error al guardar reporte en proceso:', err)
      if (esErrorDeConexion(err)) {
        await guardarAvanceOffline()
      } else {
        Swal.fire('Error', 'No se pudo guardar el avance.', 'error')
      }
    } finally {
      setGuardando(false)
    }
  }

  // Guardar y resolver el reporte por primera vez
  const resolverReporte = async () => {
    // 1. Validar que exista al menos una fotografía de evidencia de solución (las fotos iniciales del reporte no sustituyen la evidencia técnica)
    const tieneEvidenciaSolucionPrevia = (reporte.evidencias || []).some(e => e.tipo === 'solucion')
    const tieneNuevaEvidencia = datosCierre.evidenciasSolucion && datosCierre.evidenciasSolucion.length > 0

    if (!tieneEvidenciaSolucionPrevia && !tieneNuevaEvidencia) {
      Swal.fire({
        title: 'Evidencia Fotográfica Obligatoria',
        text: 'Para cerrar el reporte como Resuelto es obligatorio adjuntar al menos una fotografía de la atención/solución.',
        icon: 'warning',
        confirmButtonColor: '#BC955B'
      })
      return
    }

    // 2. Validar nombre de quien atendió
    if (!datosCierre.tecnicoAtendio.trim()) {
      Swal.fire({
        title: 'Campo obligatorio',
        text: 'Por favor indique quién atendió el reporte.',
        icon: 'warning',
        confirmButtonColor: '#BC955B'
      })
      return
    }

    // 3. Validar firma de satisfacción — no aplica en reportes semafóricos (atención técnica en vía pública)
    if (!esSemaforo && !hayFirma && !reporte.firmaSatisfaccion) {
      const opcion = await Swal.fire({
        title: 'Falta la firma de conformidad',
        text: 'Si ya atendiste el reporte pero el solicitante no se encuentra para firmar, puedes guardarlo en "En Proceso (Falta firma)" y recabar la firma después.',
        icon: 'info',
        showCancelButton: true,
        confirmButtonColor: '#1E40AF',
        cancelButtonColor: '#6B7280',
        confirmButtonText: 'Guardar en Proceso (Falta firma)',
        cancelButtonText: 'Capturar firma ahora'
      })
      if (opcion.isConfirmed) {
        await guardarEnProcesoSinFirma(true)
      }
      return
    }

    // Confirmación con SweetAlert
    const confirm = await Swal.fire({
      title: '¿Finalizar y cerrar reporte?',
      text: esSemaforo
        ? 'El reporte pasará a estado Resuelto con la evidencia y diagnóstico registrados.'
        : 'El reporte pasará a estado Resuelto con la evidencia y firma registradas.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#10B981',
      cancelButtonColor: '#6B7280',
      confirmButtonText: 'Sí, finalizar reporte',
      cancelButtonText: 'Cancelar'
    })

    if (!confirm.isConfirmed) return

    let firmaBase64 = reporte.firmaSatisfaccion || null
    if (canvasRef.current && hayFirma) {
      firmaBase64 = canvasRef.current.toDataURL('image/png')
    } else if (hayFirma && firmaBase64Ref.current) {
      firmaBase64 = firmaBase64Ref.current
    }

    const camposEnvio = {
      estado: 'resuelto',
      tecnico_atendio: datosCierre.tecnicoAtendio.trim(),
      fecha_resolucion: construirFechaResolucion(datosCierre.fechaAtencion, datosCierre.horaAtencion),
      diagnostico_solucion: datosCierre.diagnostico.trim() || 'Reporte resuelto satisfactoriamente.',
      comentario: datosCierre.diagnostico.trim() || 'Reporte finalizado y resuelto',
      ...(firmaBase64 ? { firma_satisfaccion: firmaBase64 } : {}),
    }

    const guardarCierreOffline = async () => {
      const registro = await encolarCierreOffline({
        clave: claveOffline,
        reporteId: reporte.id,
        tipo,
        folio: reporte.folio || `#${reporte.id}`,
        accion: 'resolver',
        rutaEndpoint: obtenerRutaEstado(),
        campos: camposEnvio,
        evidencias: datosCierre.evidenciasSolucion || [],
      })
      setPendienteOffline(registro)
      setBorradorRecuperado(false)
      Swal.fire({
        title: 'Guardado sin conexión en este dispositivo',
        text: esSemaforo
          ? 'No hay conexión en este momento, pero tu solución y fotografía(s) quedaron resguardadas. Se enviarán automáticamente en cuanto recuperes señal.'
          : 'No hay conexión en este momento, pero tu solución, fotografía(s) y firma quedaron resguardadas. Ya puedes retirarte; se enviarán automáticamente en cuanto recuperes señal.',
        icon: 'success',
        confirmButtonColor: '#691B31'
      })
    }

    setGuardando(true)

    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        await guardarCierreOffline()
        return
      }

      const formData = new FormData()
      Object.entries(camposEnvio).forEach(([k, v]) => formData.append(k, v))

      if (datosCierre.evidenciasSolucion && datosCierre.evidenciasSolucion.length > 0) {
        datosCierre.evidenciasSolucion.forEach((arch) => {
          formData.append('evidencia', arch)
        })
      }

      const res = await fetchConTimeout(
        obtenerEndpointEstado(),
        {
          method: 'PATCH',
          headers: {
            'Authorization': `Bearer ${currentUser?.token}`
          },
          body: formData
        },
        35000
      )

      if (esErrorDeConexion(null, res)) {
        await guardarCierreOffline()
        return
      }

      const json = await res.json()

      if (res.ok && json.ok) {
        await eliminarDeColaOffline(claveOffline)
        await eliminarBorradorOffline(claveOffline)
        setPendienteOffline(null)
        setBorradorRecuperado(false)
        firmaBase64Ref.current = null
        Swal.fire('¡Reporte Resuelto!', 'La atención, evidencia y firma han sido registradas exitosamente.', 'success')
        notificarCambioReporte()
        if (onActualizado) {
          onActualizado(json.data)
        }
      } else {
        Swal.fire('Error', json.error || 'No se pudo cerrar el reporte.', 'error')
      }
    } catch (err) {
      console.error('Error al resolver reporte:', err)
      if (esErrorDeConexion(err)) {
        await guardarCierreOffline()
      } else {
        Swal.fire('Error', 'No se pudo cerrar el reporte.', 'error')
      }
    } finally {
      setGuardando(false)
    }
  }

  // Guardar Modificación Única de un Reporte Resuelto
  const guardarModificacionResuelto = async () => {
    if (!datosCierre.tecnicoAtendio.trim()) {
      Swal.fire('Campo obligatorio', 'Por favor indique quién atendió el reporte.', 'warning')
      return
    }

    const confirm = await Swal.fire({
      title: '¿Guardar modificaciones del reporte?',
      html: '<p><strong>¡Atención!</strong> Esta modificación solo se puede realizar <strong>una sola vez</strong>.</p><p style="color:#DC2626;font-size:0.875rem;margin-top:0.5rem;">Una vez guardados los cambios, este reporte quedará bloqueado y no podrá volver a editarse jamás.</p>',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#691B31',
      cancelButtonColor: '#6B7280',
      confirmButtonText: 'Sí, guardar cambios (Única vez)',
      cancelButtonText: 'Cancelar'
    })

    if (!confirm.isConfirmed) return

    setGuardando(true)

    try {
      let firmaBase64 = null
      if (cambiarFirma && canvasRef.current && hayFirma) {
        firmaBase64 = canvasRef.current.toDataURL('image/png')
      }

      const formData = new FormData()
      formData.append('tecnico_atendio', datosCierre.tecnicoAtendio.trim())
      formData.append('fecha_resolucion', construirFechaResolucion(datosCierre.fechaAtencion, datosCierre.horaAtencion))
      formData.append('diagnostico_solucion', datosCierre.diagnostico.trim() || 'Reporte resuelto satisfactoriamente.')
      if (datosCierre.descripcion) {
        formData.append('descripcion', datosCierre.descripcion.trim())
      }
      if (firmaBase64) {
        formData.append('firma_satisfaccion', firmaBase64)
      }

      if (datosCierre.evidenciasSolucion && datosCierre.evidenciasSolucion.length > 0) {
        datosCierre.evidenciasSolucion.forEach((arch) => {
          formData.append('evidencia', arch)
        })
      }

      const res = await fetch(obtenerEndpointModificar(), {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${currentUser?.token}`
        },
        body: formData
      })

      const json = await res.json()

      if (res.ok && json.ok) {
        Swal.fire('¡Reporte Modificado!', 'Los cambios han sido guardados exitosamente. Este reporte ha consumido su única modificación permitida.', 'success')
        setModoEdicionResuelto(false)
        setCambiarFirma(false)
        if (onActualizado) {
          onActualizado(json.data)
        }
      } else {
        Swal.fire('Error', json.error || 'No se pudo modificar el reporte.', 'error')
      }
    } catch (err) {
      console.error('Error al modificar reporte resuelto:', err)
      Swal.fire('Error de red', 'No se pudo conectar con el servidor para modificar el reporte.', 'error')
    } finally {
      setGuardando(false)
    }
  }

  // ==========================================
  // RENDER: CUANDO EL REPORTE YA ESTÁ RESUELTO
  // ==========================================
  if (reporte.estado === 'resuelto') {
    // Filtrar la(s) foto(s) de solución del técnico
    const evidenciasSolucion = reporte.evidencias?.filter(e => e.tipo === 'solucion') || []
    const fotosSolucion = (evidenciasSolucion.length === 0 && reporte.evidencias && reporte.evidencias.length > 1)
      ? [reporte.evidencias[reporte.evidencias.length - 1]]
      : evidenciasSolucion

    const yaFueModificado = reporte.modificado || (reporte.vecesModificado && reporte.vecesModificado >= 1)

    // MODO EDICIÓN ÚNICA DEL REPORTE RESUELTO
    if (modoEdicionResuelto) {
      return (
        <div style={{ marginTop: '1.5rem', borderTop: '2px solid #BC955B', paddingTop: '1.25rem' }}>
          {/* Banner de advertencia de única modificación */}
          <div style={{ backgroundColor: '#FEF3C7', border: '1.5px solid #FCD34D', borderRadius: '10px', padding: '0.85rem 1rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', color: '#92400E' }}>
            <FaExclamationTriangle size={22} style={{ flexShrink: 0, color: '#D97706' }} />
            <div>
              <strong style={{ display: 'block', fontSize: '0.9rem' }}>Modificación Única de Reporte Resuelto</strong>
              <span style={{ fontSize: '0.8rem' }}>
                Solo puedes modificar este reporte <strong>1 sola vez</strong>. Al guardar, los cambios serán definitivos y no se podrá volver a editar.
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            
            {/* CAMPOS: QUIÉN ATENDIÓ, FECHA Y HORA */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem', alignItems: 'start' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#374151', margin: 0 }}>
                  Quién Atendió <span style={{ color: '#DC2626' }}>*</span>
                </label>
                <input
                  type="text"
                  placeholder="Nombre de quien atendió"
                  value={datosCierre.tecnicoAtendio}
                  onChange={(e) => setDatosCierre({ ...datosCierre, tecnicoAtendio: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid #D1D5DB',
                    fontSize: '0.875rem',
                    backgroundColor: '#FFFFFF',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#374151', margin: 0 }}>
                  Fecha de Atención <span style={{ color: '#DC2626' }}>*</span>
                </label>
                <input
                  type="date"
                  value={datosCierre.fechaAtencion}
                  onChange={(e) => setDatosCierre({ ...datosCierre, fechaAtencion: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid #D1D5DB',
                    fontSize: '0.875rem',
                    backgroundColor: '#FFFFFF',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#374151', margin: 0 }}>
                  Hora de Atención <span style={{ color: '#DC2626' }}>*</span>
                </label>
                <input
                  type="time"
                  value={datosCierre.horaAtencion}
                  onChange={(e) => setDatosCierre({ ...datosCierre, horaAtencion: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid #D1D5DB',
                    fontSize: '0.875rem',
                    backgroundColor: '#FFFFFF',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            </div>

            {/* OBSERVACIONES / DESCRIPCIÓN DEL REPORTE */}
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#374151', display: 'block', marginBottom: '0.35rem' }}>
                Observaciones / Descripción del Problema:
              </label>
              <textarea
                value={datosCierre.descripcion}
                onChange={(e) => setDatosCierre({ ...datosCierre, descripcion: e.target.value })}
                placeholder="Observaciones de la falla o solicitud..."
                style={{
                  width: '100%',
                  minHeight: '70px',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid #D1D5DB',
                  fontSize: '0.875rem',
                  backgroundColor: '#FFFFFF',
                  resize: 'vertical',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* DIAGNÓSTICO O SOLUCIÓN REALIZADA */}
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#374151', display: 'block', marginBottom: '0.35rem' }}>
                Solución o Diagnóstico Realizado:
              </label>
              <textarea
                placeholder="Describa el trabajo realizado, cambio de piezas, configuración, etc..."
                value={datosCierre.diagnostico}
                onChange={(e) => setDatosCierre({ ...datosCierre, diagnostico: e.target.value })}
                style={{
                  width: '100%',
                  minHeight: '80px',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid #D1D5DB',
                  fontSize: '0.875rem',
                  backgroundColor: '#FFFFFF',
                  resize: 'vertical',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* AGREGAR FOTOGRAFÍAS ADICIONALES DE SOLUCIÓN */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.35rem' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#374151', margin: 0 }}>
                  Fotografías de Solución (Agregar nuevas fotos si lo requiere):
                </label>
                {fotosSolucion && fotosSolucion.length > 0 && (
                  <span style={{ fontSize: '0.75rem', color: '#059669', fontWeight: '600', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <FaCheck size={11} /> {fotosSolucion.length} foto(s) ya registrada(s)
                  </span>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={manejarFotosSolucion}
                style={{ display: 'none' }}
                id={`input-evidencia-modificar-${reporte.id}`}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={manejarFotosSolucion}
                style={{ display: 'none' }}
                id={`input-camera-fallback-modificar-${reporte.id}`}
              />

              {vistasPreviasEvidencia.length === 0 ? (
                <div style={{ border: '2px dashed #CBD5E1', borderRadius: '10px', padding: '1rem', backgroundColor: '#F8FAFC', textAlign: 'center' }}>
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={abrirCamara}
                      style={{
                        backgroundColor: '#0284C7',
                        color: 'white',
                        padding: '0.5rem 1.1rem',
                        borderRadius: '8px',
                        fontSize: '0.85rem',
                        fontWeight: '600',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        border: 'none',
                        boxShadow: '0 2px 5px rgba(2, 132, 199, 0.25)',
                        transition: 'background-color 0.2s'
                      }}
                      onMouseOver={e => e.currentTarget.style.backgroundColor = '#0369A1'}
                      onMouseOut={e => e.currentTarget.style.backgroundColor = '#0284C7'}
                    >
                      <FaCamera /> Tomar Foto
                    </button>
                    <label
                      htmlFor={`input-evidencia-modificar-${reporte.id}`}
                      style={{
                        backgroundColor: tipo === 'semaforo' ? '#BC955B' : '#691B31',
                        color: 'white',
                        padding: '0.5rem 1.1rem',
                        borderRadius: '8px',
                        fontSize: '0.85rem',
                        fontWeight: '600',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        boxShadow: '0 2px 5px rgba(0,0,0,0.1)',
                        transition: 'background-color 0.2s'
                      }}
                      onMouseOver={e => e.currentTarget.style.backgroundColor = tipo === 'semaforo' ? '#977745' : '#8A2441'}
                      onMouseOut={e => e.currentTarget.style.backgroundColor = tipo === 'semaforo' ? '#BC955B' : '#691B31'}
                    >
                      <FaImages /> Subir de Archivo
                    </label>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', backgroundColor: '#F8FAFC', padding: '0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#065F46', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <FaCheck size={11} /> {vistasPreviasEvidencia.length} nueva(s) foto(s) seleccionada(s)
                    </span>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      {vistasPreviasEvidencia.length < MAX_FOTOS && (
                        <button
                          type="button"
                          onClick={abrirCamara}
                          style={{
                            backgroundColor: '#0284C7',
                            color: 'white',
                            border: 'none',
                            padding: '0.25rem 0.6rem',
                            borderRadius: '6px',
                            fontSize: '0.75rem',
                            fontWeight: '600',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem'
                          }}
                        >
                          <FaCamera /> + Tomar otra
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={eliminarTodasFotosSolucion}
                        style={{ backgroundColor: '#FEE2E2', color: '#DC2626', border: '1px solid #FCA5A5', padding: '0.25rem 0.6rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '600', cursor: 'pointer' }}
                      >
                        <FaTrash /> Quitar
                      </button>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '0.65rem' }}>
                    {vistasPreviasEvidencia.map((item, index) => (
                      <div key={item.id || index} style={{ position: 'relative', borderRadius: '8px', overflow: 'hidden', border: '1.5px solid #BC955B' }}>
                        <button
                          type="button"
                          onClick={() => eliminarFotoSolucion(index)}
                          style={{ position: 'absolute', top: '4px', right: '4px', backgroundColor: '#DC2626', color: 'white', border: 'none', borderRadius: '50%', width: '20px', height: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', zIndex: 2 }}
                        >
                          <FaTimes size={10} />
                        </button>
                        <img src={item.url} alt={`Solución ${index + 1}`} style={{ width: '100%', height: '80px', objectFit: 'cover', display: 'block' }} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* FIRMA DE SATISFACCIÓN (no aplica en semáforos) */}
            {!esSemaforo && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#374151', margin: 0 }}>
                  Firma de Satisfacción / Conformidad:
                </label>
                {!cambiarFirma && reporte.firmaSatisfaccion && (
                  <button
                    type="button"
                    onClick={() => { setCambiarFirma(true); setHayFirma(false); }}
                    style={{ background: 'none', border: 'none', color: '#2563EB', fontSize: '0.775rem', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                  >
                    <FaSignature /> Dibujar Nueva Firma
                  </button>
                )}
                {cambiarFirma && (
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={limpiarFirma}
                      style={{ background: 'none', border: 'none', color: '#DC2626', fontSize: '0.775rem', fontWeight: '600', cursor: 'pointer' }}
                    >
                      <FaTrash /> Limpiar
                    </button>
                    {reporte.firmaSatisfaccion && (
                      <button
                        type="button"
                        onClick={() => { setCambiarFirma(false); setHayFirma(false); }}
                        style={{ background: 'none', border: 'none', color: '#4B5563', fontSize: '0.775rem', fontWeight: '600', cursor: 'pointer' }}
                      >
                        Conservar Firma Actual
                      </button>
                    )}
                  </div>
                )}
              </div>

              {!cambiarFirma && reporte.firmaSatisfaccion ? (
                <div style={{ backgroundColor: 'white', border: '1px solid #E5E7EB', borderRadius: '10px', padding: '0.5rem', display: 'inline-block', maxWidth: '280px' }}>
                  <img src={reporte.firmaSatisfaccion} alt="Firma actual" style={{ maxHeight: '80px', maxWidth: '100%', objectFit: 'contain', display: 'block' }} />
                  <span style={{ fontSize: '0.7rem', color: '#6B7280', display: 'block', textAlign: 'center', marginTop: '0.2rem' }}>Firma actual conservada</span>
                </div>
              ) : (
                <div style={{ backgroundColor: 'white', borderRadius: '10px', border: '1px solid #D1D5DB', overflow: 'hidden', textAlign: 'center', position: 'relative' }}>
                  <canvas
                    ref={canvasRef}
                    width={540}
                    height={120}
                    onMouseDown={iniciarDibujo}
                    onMouseMove={dibujar}
                    onMouseUp={terminarDibujo}
                    onMouseLeave={terminarDibujo}
                    onTouchStart={iniciarDibujo}
                    onTouchMove={dibujar}
                    onTouchEnd={terminarDibujo}
                    style={{ width: '100%', height: '120px', cursor: 'crosshair', touchAction: 'none', display: 'block' }}
                  />
                  {!hayFirma && (
                    <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none', color: '#94A3B8', fontSize: '0.85rem', fontWeight: '500', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <FaSignature size={15} /> Firme aquí con mouse o dedo
                    </div>
                  )}
                </div>
              )}
            </div>
            )}

            {/* BOTONES DE ACCIÓN EN MODO EDICIÓN */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem', paddingTop: '0.85rem', borderTop: '1px solid #E5E7EB' }}>
              <button
                type="button"
                disabled={guardando}
                onClick={() => {
                  setModoEdicionResuelto(false)
                  setCambiarFirma(false)
                }}
                style={{
                  backgroundColor: '#F3F4F6',
                  color: '#4B5563',
                  border: '1px solid #D1D5DB',
                  padding: '0.65rem 1.25rem',
                  borderRadius: '8px',
                  fontWeight: '600',
                  fontSize: '0.875rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}
              >
                <FaTimes /> Cancelar
              </button>

              <button
                type="button"
                disabled={guardando}
                onClick={guardarModificacionResuelto}
                style={{
                  backgroundColor: '#691B31',
                  color: 'white',
                  border: 'none',
                  padding: '0.65rem 1.5rem',
                  borderRadius: '8px',
                  fontWeight: '700',
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  boxShadow: '0 2px 4px rgba(105, 27, 49, 0.25)'
                }}
              >
                {guardando ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin"></i> Guardando cambios...
                  </>
                ) : (
                  <>
                    <FaSave /> Guardar Modificación Única
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )
    }

    // MODO VISUALIZACIÓN DE REPORTE RESUELTO (NORMAL)
    return (
      <div style={{ marginTop: '1.5rem', borderTop: '1px solid #E5E7EB', paddingTop: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <strong style={{ fontSize: '0.95rem', color: '#111827' }}>
              Atención y Resolución del Reporte:
            </strong>
            <span style={{ fontSize: '0.75rem', backgroundColor: '#D1FAE5', color: '#065F46', padding: '0.25rem 0.65rem', borderRadius: '6px', fontWeight: '700', border: '1px solid #A7F3D0', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <FaCheckCircle size={11} /> Resuelto
            </span>
            {yaFueModificado && !esSemaforo && (
              <span style={{ fontSize: '0.75rem', backgroundColor: '#FEF3C7', color: '#92400E', padding: '0.25rem 0.65rem', borderRadius: '6px', fontWeight: '700', border: '1px solid #FCD34D', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <FaLock size={10} /> Modificado (1/1)
              </span>
            )}
          </div>

          {/* BOTÓN PARA MODIFICAR (SOLO SI NO HA SIDO MODIFICADO AÚN) */}
          {!yaFueModificado ? (
            <button
              type="button"
              onClick={() => setModoEdicionResuelto(true)}
              style={{
                backgroundColor: '#EFF6FF',
                color: '#1D4ED8',
                border: '1.5px solid #BFDBFE',
                padding: '0.4rem 0.85rem',
                borderRadius: '8px',
                fontSize: '0.8rem',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                transition: 'all 0.15s',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
              }}
              onMouseOver={e => e.currentTarget.style.backgroundColor = '#DBEAFE'}
              onMouseOut={e => e.currentTarget.style.backgroundColor = '#EFF6FF'}
              title="Permite modificar este reporte una sola vez"
            >
              <FaEdit size={13} /> Modificar Reporte (1 sola vez)
            </button>
          ) : (
            <span style={{ fontSize: '0.75rem', color: '#6B7280', fontStyle: 'italic', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <FaLock size={11} /> Edición única ya utilizada
            </span>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem', fontSize: '0.9rem', color: '#374151' }}>
          <div>
            <strong>Quién Atendió:</strong> {formatearNombrePorApellido(reporte.tecnicoAtendio || reporte.atendidoPor?.nombre || reporte.atendidoPor?.username || 'Personal Asignado')}
          </div>

          <div>
            <strong>Fecha de Atención:</strong> {reporte.fechaResolucion ? new Date(reporte.fechaResolucion).toLocaleString('es-MX') : '—'}
          </div>

          <div style={{ gridColumn: '1 / -1', marginTop: '0.35rem' }}>
            <strong>Solución / Diagnóstico Aplicado:</strong>
            <div style={{ backgroundColor: '#F8FAFC', padding: '0.85rem', borderRadius: '10px', marginTop: '0.4rem', maxHeight: '120px', overflowY: 'auto', border: '1px solid #E5E7EB', fontSize: '0.875rem' }}>
              {reporte.diagnosticoSolucion || reporte.comentario || 'Reporte concluido con éxito.'}
            </div>
          </div>

          {/* FOTOGRAFÍA DE EVIDENCIA DE SOLUCIÓN (ARRIBA DE LA FIRMA) */}
          {fotosSolucion && fotosSolucion.length > 0 && (
            <div style={{ gridColumn: '1 / -1', marginTop: '0.65rem' }}>
              <strong style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: '#111827' }}>
                Fotografía de Evidencia de Solución:
              </strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem' }}>
                {fotosSolucion.map((ev) => (
                  <div key={ev.id} style={{ 
                    border: '1px solid #E5E7EB', borderRadius: '10px', overflow: 'hidden', 
                    maxWidth: '200px', backgroundColor: 'white'
                  }}>
                    {ev.mimetype?.startsWith('image/') ? (
                      <img
                        src={`${apiBaseUrl}/api/evidencias/${ev.id}?token=${currentUser?.token}`}
                        alt={ev.filename || 'Evidencia de solución'}
                        onClick={() => setFotoAmpliada({ src: `${apiBaseUrl}/api/evidencias/${ev.id}?token=${currentUser?.token}`, alt: ev.filename || 'Evidencia de solución' })}
                        style={{ width: '100%', height: '160px', objectFit: 'cover', display: 'block', cursor: 'pointer' }}
                      />
                    ) : (
                      <a
                        href={`${apiBaseUrl}/api/evidencias/${ev.id}?token=${currentUser?.token}`}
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
          )}

          {/* FIRMA DE SATISFACCIÓN (no aplica en semáforos) */}
          {!esSemaforo && (reporte.firmaSatisfaccion ? (
            <div style={{ gridColumn: '1 / -1', marginTop: '0.65rem' }}>
              <strong style={{ display: 'block', marginBottom: '0.4rem', fontSize: '0.9rem', color: '#111827' }}>
                Firma de Conformidad / Satisfacción:
              </strong>
              <div style={{ backgroundColor: 'white', border: '1px solid #E5E7EB', borderRadius: '10px', padding: '0.5rem', display: 'inline-block', maxWidth: '300px' }}>
                <img
                  src={reporte.firmaSatisfaccion}
                  alt="Firma de conformidad"
                  style={{ maxHeight: '100px', maxWidth: '100%', objectFit: 'contain', display: 'block' }}
                />
              </div>
            </div>
          ) : (
            <div style={{ gridColumn: '1 / -1', marginTop: '0.65rem' }}>
              <div style={{
                backgroundColor: '#FFFBEB',
                border: '1px solid #FDE68A',
                borderRadius: '10px',
                padding: '0.85rem 1rem'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem' }}>
                  <div>
                    <strong style={{ display: 'block', fontSize: '0.88rem', color: '#92400E' }}>
                      Sin firma de conformidad registrada
                    </strong>
                    <span style={{ fontSize: '0.78rem', color: '#B45309' }}>
                      Puedes recabar y guardar la firma faltante directamente sin modificar el resto del reporte.
                    </span>
                  </div>
                  {!agregandoFirmaPendiente && (
                    <button
                      type="button"
                      onClick={() => {
                        setAgregandoFirmaPendiente(true)
                        setHayFirma(false)
                      }}
                      style={{
                        backgroundColor: '#691B31',
                        color: '#FFFFFF',
                        border: 'none',
                        padding: '0.5rem 1rem',
                        borderRadius: '8px',
                        fontSize: '0.82rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem'
                      }}
                    >
                      <FaSignature size={13} /> Agregar Firma
                    </button>
                  )}
                </div>

                {agregandoFirmaPendiente && (
                  <div style={{ marginTop: '0.85rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#374151' }}>
                        Captura la firma de conformidad:
                      </span>
                      <button
                        type="button"
                        onClick={limpiarFirma}
                        style={{ background: 'none', border: 'none', color: '#DC2626', fontSize: '0.775rem', fontWeight: '600', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                      >
                        <FaTrash size={11} /> Limpiar Firma
                      </button>
                    </div>
                    <div style={{ backgroundColor: 'white', borderRadius: '10px', border: '1px solid #D1D5DB', overflow: 'hidden', textAlign: 'center', position: 'relative' }}>
                      <canvas
                        ref={canvasRef}
                        width={540}
                        height={130}
                        onMouseDown={iniciarDibujo}
                        onMouseMove={dibujar}
                        onMouseUp={terminarDibujo}
                        onMouseLeave={terminarDibujo}
                        onTouchStart={iniciarDibujo}
                        onTouchMove={dibujar}
                        onTouchEnd={terminarDibujo}
                        style={{ width: '100%', height: '130px', cursor: 'crosshair', touchAction: 'none', display: 'block' }}
                      />
                      {!hayFirma && (
                        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none', color: '#94A3B8', fontSize: '0.85rem', fontWeight: '500', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                          <FaSignature size={15} /> Firme aquí con mouse o dedo
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.65rem' }}>
                      <button
                        type="button"
                        disabled={guardando}
                        onClick={() => {
                          setAgregandoFirmaPendiente(false)
                          setHayFirma(false)
                        }}
                        style={{
                          backgroundColor: '#F3F4F6',
                          color: '#374151',
                          border: '1px solid #D1D5DB',
                          padding: '0.45rem 0.95rem',
                          borderRadius: '8px',
                          fontSize: '0.82rem',
                          fontWeight: '600',
                          cursor: 'pointer'
                        }}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={guardando}
                        onClick={guardarFirmaPendiente}
                        style={{
                          backgroundColor: '#059669',
                          color: '#FFFFFF',
                          border: 'none',
                          padding: '0.45rem 1.15rem',
                          borderRadius: '8px',
                          fontSize: '0.82rem',
                          fontWeight: '700',
                          cursor: guardando ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem'
                        }}
                      >
                        {guardando ? (
                          <><i className="fa-solid fa-spinner fa-spin"></i> Guardando...</>
                        ) : (
                          <><FaSave size={12} /> Guardar Firma</>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        <VisorFotoModal
          src={fotoAmpliada?.src}
          alt={fotoAmpliada?.alt}
          onClose={() => setFotoAmpliada(null)}
        />
      </div>
    )
  }

  // =========================================================================
  // RENDER: CUANDO EL REPORTE ESTÁ EN PROCESO (O ABIERTO) - FORMULARIO DE CIERRE
  // =========================================================================
  const fotosSolucionGuardadas = reporte.evidencias?.filter(e => e.tipo === 'solucion') || []
  const esPendienteFirma = reporte.estado === 'en_proceso'

  return (
    <div style={{ marginTop: '1.5rem', borderTop: '1px solid #E5E7EB', paddingTop: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <strong style={{ fontSize: '0.95rem', color: '#111827' }}>
          Atención y Cierre del Reporte:
        </strong>
        <span style={{
          fontSize: '0.75rem',
          backgroundColor: esPendienteFirma ? '#EFF6FF' : '#FFFBEB',
          color: esPendienteFirma ? '#1E40AF' : '#92400E',
          padding: '0.25rem 0.65rem',
          borderRadius: '6px',
          fontWeight: '700',
          border: `1px solid ${esPendienteFirma ? '#BFDBFE' : '#FDE68A'}`
        }}>
          {esPendienteFirma ? (esSemaforo ? 'Estado: En Proceso' : (fotosSolucionGuardadas.length > 0 ? 'En Proceso · Falta firma' : 'Estado: En Proceso')) : 'Estado: Pendiente'}
        </span>
      </div>

      {esPendienteFirma && !esSemaforo && (
        <div style={{
          backgroundColor: '#EFF6FF',
          border: '1px solid #BFDBFE',
          borderRadius: '10px',
          padding: '0.75rem 0.95rem',
          marginBottom: '1rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.65rem',
          color: '#1E3A8A',
          fontSize: '0.83rem',
          lineHeight: 1.45
        }}>
          <FaSignature size={18} style={{ flexShrink: 0, color: '#1D4ED8' }} />
          <div>
            {fotosSolucionGuardadas.length > 0 ? (
              <>
                <strong>Reporte atendido — pendiente de firma de conformidad.</strong>{' '}
                Los datos y evidencia ya fueron registrados. Recaba la firma del solicitante abajo y haz clic en <strong>Cerrar Reporte como Resuelto</strong>.
              </>
            ) : (
              <>
                <strong>Reporte en Proceso.</strong>{' '}
                Cuando concluya la atención, adjunta la <strong>fotografía de evidencia</strong> y la <strong>firma de conformidad</strong> para cerrarlo como <strong>Resuelto</strong>.
              </>
            )}
          </div>
        </div>
      )}

      {pendienteOffline && (
        <div style={{
          marginBottom: '1rem',
          padding: '0.85rem 1rem',
          borderRadius: '10px',
          backgroundColor: '#FFFBEB',
          border: '1.5px solid #FCD34D',
          color: '#92400E',
          fontSize: '0.84rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.55rem'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div>
              <strong>Cierre guardado sin conexión en este dispositivo.</strong>{' '}
              Tu diagnóstico{pendienteOffline.evidencias?.length ? `, ${pendienteOffline.evidencias.length} fotografía(s)` : ''}{pendienteOffline.campos?.firma_satisfaccion ? ' y firma' : ''} están resguardados y se enviarán automáticamente al volver la señal.
            </div>
            <button
              type="button"
              disabled={reintentandoOffline}
              onClick={reintentarEnvioOfflineAhora}
              style={{
                backgroundColor: '#691B31',
                color: 'white',
                border: 'none',
                borderRadius: '7px',
                padding: '0.4rem 0.85rem',
                fontSize: '0.78rem',
                fontWeight: '700',
                cursor: reintentandoOffline ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                whiteSpace: 'nowrap'
              }}
            >
              <FaSyncAlt size={11} className={reintentandoOffline ? 'fa-spin' : ''} />
              {reintentandoOffline ? 'Enviando...' : 'Reintentar envío'}
            </button>
          </div>
        </div>
      )}

      {!pendienteOffline && borradorRecuperado && (
        <div style={{
          marginBottom: '1rem',
          padding: '0.65rem 0.9rem',
          borderRadius: '10px',
          backgroundColor: '#ECFDF5',
          border: '1px solid #A7F3D0',
          color: '#065F46',
          fontSize: '0.82rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          flexWrap: 'wrap'
        }}>
          <span>
            <strong>Borrador recuperado:</strong> se restauraron tu diagnóstico, evidencia y firma guardados localmente.
          </span>
          <button
            type="button"
            onClick={descartarBorradorLocal}
            style={{
              background: 'white',
              border: '1px solid #6EE7B7',
              color: '#047857',
              borderRadius: '6px',
              padding: '0.25rem 0.6rem',
              fontSize: '0.76rem',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            Limpiar borrador
          </button>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        
        {/* CAMPOS: QUIÉN ATENDIÓ, FECHA Y HORA */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem', alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#374151', minHeight: '1.3rem', display: 'flex', alignItems: 'center', gap: '0.25rem', margin: 0 }}>
              <span>Quién Atendió</span>
              <span style={{ color: '#DC2626' }}>*</span>
            </label>
            <input
              type="text"
              placeholder="Nombre de quien atendió"
              value={datosCierre.tecnicoAtendio}
              onChange={(e) => setDatosCierre({ ...datosCierre, tecnicoAtendio: e.target.value })}
              style={{
                width: '100%',
                padding: '0.65rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid #D1D5DB',
                fontSize: '0.875rem',
                backgroundColor: '#FFFFFF',
                height: '42px',
                boxSizing: 'border-box'
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#374151', minHeight: '1.3rem', display: 'flex', alignItems: 'center', gap: '0.25rem', margin: 0 }}>
              <span>Fecha de Atención</span>
              <span style={{ color: '#DC2626' }}>*</span>
            </label>
            <input
              type="date"
              value={datosCierre.fechaAtencion}
              onChange={(e) => setDatosCierre({ ...datosCierre, fechaAtencion: e.target.value })}
              style={{
                width: '100%',
                padding: '0.65rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid #D1D5DB',
                fontSize: '0.875rem',
                backgroundColor: '#FFFFFF',
                height: '42px',
                boxSizing: 'border-box'
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#374151', minHeight: '1.3rem', display: 'flex', alignItems: 'center', gap: '0.25rem', margin: 0 }}>
              <span>Hora de Atención</span>
              <span style={{ color: '#DC2626' }}>*</span>
            </label>
            <input
              type="time"
              value={datosCierre.horaAtencion}
              onChange={(e) => setDatosCierre({ ...datosCierre, horaAtencion: e.target.value })}
              style={{
                width: '100%',
                padding: '0.65rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid #D1D5DB',
                fontSize: '0.875rem',
                backgroundColor: '#FFFFFF',
                height: '42px',
                boxSizing: 'border-box'
              }}
            />
          </div>
        </div>

        {/* NOTAS / DIAGNÓSTICO DE SOLUCIÓN */}
        <div>
          <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#374151', display: 'block', marginBottom: '0.35rem' }}>
            Solución o Diagnóstico Realizado:
          </label>
          <textarea
            placeholder="Describa el trabajo realizado, cambio de piezas, configuración, etc..."
            value={datosCierre.diagnostico}
            onChange={(e) => setDatosCierre({ ...datosCierre, diagnostico: e.target.value })}
            style={{
              width: '100%',
              minHeight: '80px',
              padding: '0.65rem 0.85rem',
              borderRadius: '8px',
              border: '1px solid #D1D5DB',
              fontSize: '0.875rem',
              backgroundColor: '#FFFFFF',
              resize: 'vertical',
              boxSizing: 'border-box'
            }}
          />
        </div>

        {/* FOTOGRAFÍA / EVIDENCIA DE SOLUCIÓN */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#374151', margin: 0 }}>
              Fotografía de Evidencia de Solución <span style={{ color: '#DC2626' }}>* (Obligatoria para cerrar{tipo === 'oficina' ? ' — máx. 3 fotos' : ''})</span>
            </label>
            {reporte.evidencias && reporte.evidencias.length > 0 && (
              <span style={{ fontSize: '0.75rem', color: '#059669', fontWeight: '600', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <FaCheck size={11} /> {reporte.evidencias.length} evidencia(s) previa(s)
              </span>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={manejarFotosSolucion}
            style={{ display: 'none' }}
            id={`input-evidencia-solucion-${reporte.id}`}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={manejarFotosSolucion}
            style={{ display: 'none' }}
            id={`input-camera-fallback-${reporte.id}`}
          />

          {fotosSolucionGuardadas.length > 0 && (
            <div style={{ marginBottom: '0.75rem', padding: '0.7rem', borderRadius: '10px', backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: '700', color: '#065F46', marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <FaCheck size={11} /> Evidencia de solución ya guardada ({fotosSolucionGuardadas.length}):
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
                {fotosSolucionGuardadas.map((ev) => (
                  <div
                    key={ev.id}
                    onClick={() => setFotoAmpliada({ src: `${apiBaseUrl}/api/evidencias/${ev.id}?token=${currentUser?.token}`, alt: ev.filename || 'Evidencia guardada' })}
                    style={{ display: 'block', borderRadius: '8px', overflow: 'hidden', border: '1px solid #A7F3D0', width: '92px', height: '72px', backgroundColor: '#FFFFFF', cursor: 'pointer' }}
                  >
                    <img
                      src={`${apiBaseUrl}/api/evidencias/${ev.id}?token=${currentUser?.token}`}
                      alt={ev.filename || 'Evidencia guardada'}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {vistasPreviasEvidencia.length === 0 ? (
            <div style={{ border: '2px dashed #CBD5E1', borderRadius: '10px', padding: '1.25rem', backgroundColor: '#F8FAFC', textAlign: 'center' }}>
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={abrirCamara}
                  style={{
                    backgroundColor: '#0284C7',
                    color: 'white',
                    padding: '0.6rem 1.3rem',
                    borderRadius: '8px',
                    fontSize: '0.875rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    border: 'none',
                    boxShadow: '0 2px 5px rgba(2, 132, 199, 0.25)',
                    transition: 'all 0.2s'
                  }}
                  onMouseOver={e => e.currentTarget.style.backgroundColor = '#0369A1'}
                  onMouseOut={e => e.currentTarget.style.backgroundColor = '#0284C7'}
                >
                  <FaCamera /> Tomar Foto
                </button>
                <label
                  htmlFor={`input-evidencia-solucion-${reporte.id}`}
                  style={{
                    backgroundColor: tipo === 'semaforo' ? '#BC955B' : '#691B31',
                    color: 'white',
                    padding: '0.6rem 1.3rem',
                    borderRadius: '8px',
                    fontSize: '0.875rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    boxShadow: '0 2px 5px rgba(0,0,0,0.1)',
                    transition: 'all 0.2s'
                  }}
                  onMouseOver={e => e.currentTarget.style.backgroundColor = tipo === 'semaforo' ? '#977745' : '#8A2441'}
                  onMouseOut={e => e.currentTarget.style.backgroundColor = tipo === 'semaforo' ? '#BC955B' : '#691B31'}
                >
                  <FaImages /> Subir de Galería / Archivo
                </label>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', backgroundColor: '#F8FAFC', padding: '0.85rem', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
              {/* Barra superior de fotos */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#065F46', backgroundColor: '#D1FAE5', padding: '0.2rem 0.6rem', borderRadius: '12px', border: '1px solid #A7F3D0', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <FaCheck size={11} />
                  {tipo === 'oficina'
                    ? `${vistasPreviasEvidencia.length} de ${MAX_FOTOS} foto(s) de solución`
                    : `${vistasPreviasEvidencia.length} foto(s) de solución seleccionada(s)`}
                </span>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {vistasPreviasEvidencia.length < MAX_FOTOS && (
                    <>
                      <button
                        type="button"
                        onClick={abrirCamara}
                        style={{
                          backgroundColor: '#0284C7',
                          color: 'white',
                          border: 'none',
                          padding: '0.3rem 0.7rem',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          fontWeight: '600',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem'
                        }}
                      >
                        <FaCamera /> + Tomar otra foto
                      </button>
                      <label
                        htmlFor={`input-evidencia-solucion-${reporte.id}`}
                        style={{
                          backgroundColor: tipo === 'semaforo' ? '#BC955B' : '#691B31',
                          color: 'white',
                          padding: '0.3rem 0.7rem',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          fontWeight: '600',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem'
                        }}
                      >
                        <FaImages /> + Subir más
                      </label>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={eliminarTodasFotosSolucion}
                    style={{
                      backgroundColor: '#FEE2E2',
                      color: '#DC2626',
                      border: '1px solid #FCA5A5',
                      padding: '0.3rem 0.7rem',
                      borderRadius: '6px',
                      fontSize: '0.75rem',
                      fontWeight: '600',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem'
                    }}
                  >
                    <FaTrash /> Quitar todas
                  </button>
                </div>
              </div>

              {/* Cuadrícula de fotos */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))',
                  gap: '0.65rem'
                }}
              >
                {vistasPreviasEvidencia.map((item, index) => (
                  <div
                    key={item.id || index}
                    style={{
                      position: 'relative',
                      borderRadius: '8px',
                      overflow: 'hidden',
                      border: '1.5px solid #BC955B',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.06)',
                      backgroundColor: 'white'
                    }}
                  >
                    <span
                      style={{
                        position: 'absolute',
                        top: '4px',
                        left: '4px',
                        backgroundColor: 'rgba(0,0,0,0.7)',
                        color: 'white',
                        fontSize: '0.65rem',
                        fontWeight: '700',
                        padding: '1px 5px',
                        borderRadius: '3px',
                        zIndex: 2
                      }}
                    >
                      #{index + 1}
                    </span>

                    <button
                      type="button"
                      onClick={() => eliminarFotoSolucion(index)}
                      title="Eliminar foto"
                      style={{
                        position: 'absolute',
                        top: '4px',
                        right: '4px',
                        backgroundColor: '#DC2626',
                        color: 'white',
                        border: 'none',
                        borderRadius: '50%',
                        width: '20px',
                        height: '20px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.65rem',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
                        zIndex: 2
                      }}
                    >
                      <FaTimes size={10} />
                    </button>

                    <img
                      src={item.url}
                      alt={`Solución ${index + 1}`}
                      style={{
                        width: '100%',
                        height: '90px',
                        objectFit: 'cover',
                        display: 'block'
                      }}
                    />

                    <div style={{ padding: '0.2rem 0.35rem', fontSize: '0.65rem', color: '#64748B', backgroundColor: '#F8FAFC', borderTop: '1px solid #E2E8F0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.name || `Foto ${index + 1}`} ({item.size} MB)
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* FIRMA DIGITAL DE SATISFACCIÓN (no aplica en semáforos) */}
        {!esSemaforo && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.4rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#374151', margin: 0 }}>
              Firma de Satisfacción / Conformidad <span style={{ color: '#DC2626' }}>*</span>{' '}
              <span style={{ fontSize: '0.75rem', fontWeight: '500', color: '#64748B' }}>
                (Si el solicitante no está disponible, guarda en Proceso y recábala después)
              </span>
            </label>
            <button
              type="button"
              onClick={limpiarFirma}
              style={{
                background: 'none',
                border: 'none',
                color: '#DC2626',
                fontSize: '0.775rem',
                fontWeight: '600',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}
            >
              <FaTrash /> Limpiar Firma
            </button>
          </div>

          <div style={{ backgroundColor: 'white', borderRadius: '10px', border: '1px solid #D1D5DB', overflow: 'hidden', textAlign: 'center', position: 'relative' }}>
            <canvas
              ref={canvasRef}
              width={540}
              height={130}
              onMouseDown={iniciarDibujo}
              onMouseMove={dibujar}
              onMouseUp={terminarDibujo}
              onMouseLeave={terminarDibujo}
              onTouchStart={iniciarDibujo}
              onTouchMove={dibujar}
              onTouchEnd={terminarDibujo}
              style={{
                width: '100%',
                height: '130px',
                cursor: 'crosshair',
                touchAction: 'none',
                display: 'block'
              }}
            />
            {!hayFirma && (
              <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none', color: '#94A3B8', fontSize: '0.85rem', fontWeight: '500', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <FaSignature size={15} /> Firme aquí con mouse o dedo
              </div>
            )}
          </div>
        </div>
        )}

        {/* BOTONES DE GUARDADO EN PROCESO Y CIERRE DEFINITIVO */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            disabled={guardando}
            onClick={() => guardarEnProcesoSinFirma(false)}
            style={{
              backgroundColor: '#EFF6FF',
              color: '#1E40AF',
              border: '1.5px solid #93C5FD',
              padding: '0.65rem 1.25rem',
              borderRadius: '8px',
              fontWeight: '700',
              fontSize: '0.88rem',
              cursor: guardando ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem'
            }}
          >
            {guardando ? (
              <>
                <i className="fa-solid fa-spinner fa-spin"></i> Guardando...
              </>
            ) : (
              <>
                <FaSave /> {esPendienteFirma ? 'Actualizar En Proceso' : 'Guardar en Proceso'}
              </>
            )}
          </button>

          <button
            type="button"
            disabled={guardando}
            onClick={resolverReporte}
            style={{
              backgroundColor: '#059669',
              color: 'white',
              border: 'none',
              padding: '0.65rem 1.5rem',
              borderRadius: '8px',
              fontWeight: '700',
              fontSize: '0.9rem',
              cursor: guardando ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              boxShadow: '0 2px 4px rgba(5, 150, 105, 0.2)'
            }}
          >
            {guardando ? (
              <>
                <i className="fa-solid fa-spinner fa-spin"></i> Guardando y Cerrando...
              </>
            ) : (
              <>
                <FaCheckCircle /> Cerrar Reporte como Resuelto
              </>
            )}
          </button>
        </div>

      </div>

      {/* MODAL DE CÁMARA REUTILIZABLE */}
      <ModalCamara
        isOpen={camaraAbierta}
        onClose={cerrarCamara}
        onFotoCapturada={(archivo) => {
          agregarArchivosEvidencia([archivo])
        }}
        onFallbackNativo={() => {
          if (cameraInputRef.current) cameraInputRef.current.click()
        }}
        titulo="Tomar Evidencia Fotográfica"
      />

      <VisorFotoModal
        src={fotoAmpliada?.src}
        alt={fotoAmpliada?.alt}
        onClose={() => setFotoAmpliada(null)}
      />
    </div>
  )
}
