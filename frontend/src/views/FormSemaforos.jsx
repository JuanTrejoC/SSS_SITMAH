// src/views/FormSemaforos.jsx
import { useState, useEffect, useRef } from 'react'
import Swal from 'sweetalert2'
import { API_BASE_URL } from '../config'
import { mostrarAlertaError, verificarConexion } from '../utils/conexionUtils'
import { FaTrafficLight, FaSearch, FaTimes, FaCheck, FaChevronDown } from 'react-icons/fa'
import ModalCamara from '../components/ModalCamara'

export default function FormSemaforos({ usuarioActual }) {
  const fileInputRef = useRef(null)
  const cameraInputRef = useRef(null)
  const [camaraAbierta, setCamaraAbierta] = useState(false)
  const cruceroDropdownRef = useRef(null)

  const obtenerFechaHoy = () => {
    const d = new Date()
    const anio = d.getFullYear()
    const mes = String(d.getMonth() + 1).padStart(2, '0')
    const dia = String(d.getDate()).padStart(2, '0')
    return `${anio}-${mes}-${dia}`
  }
  const obtenerHoraActual = () => {
    const ahora = new Date()
    return `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`
  }

  const [formData, setFormData] = useState({
    jefe_turno: '',
    origen: '',            // 'Municipio', 'Conductores', 'Redes Sociales', 'Otro'
    origen_otro: '',       // Texto cuando se selecciona 'Otro'
    crucero_id: '',        // ID numérico
    tipo_falla_id: '',     // ID numérico
    descripcion_otro: '',
    fecha_dano: obtenerFechaHoy(), // Formato: YYYY-MM-DD
    hora_dano: obtenerHoraActual(), // Formato: HH:mm
    descripcion: '',       // Notas adicionales (hasta 250 caracteres, con números y especiales)
    evidencias: []
  })

  const [errores, setErrores] = useState({})
  const [valido, setValido] = useState({})
  const [mostrarOtro, setMostrarOtro] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [vistasPrevias, setVistasPrevias] = useState([])

  const [listaCruceros, setListaCruceros] = useState([])
  const [listaTiposFalla, setListaTiposFalla] = useState([])

  // Estado para el buscador de cruceros
  const [busquedaCrucero, setBusquedaCrucero] = useState('')
  const [dropdownCruceroAbierto, setDropdownCruceroAbierto] = useState(false)

  // Cargar catálogos desde el backend al montar
  useEffect(() => {
    const cargarCatalogos = async () => {
      try {
        const resCruceros = await fetch(`${API_BASE_URL}/api/catalogos/cruceros`)
        if (resCruceros.ok) {
          const json = await resCruceros.json()
          if (json.ok && json.data && json.data.length > 0) {
            setListaCruceros(json.data)
          }
        }
        const resFallas = await fetch(`${API_BASE_URL}/api/catalogos/tipos-falla`)
        if (resFallas.ok) {
          const json = await resFallas.json()
          if (json.ok && json.data && json.data.length > 0) {
            setListaTiposFalla(json.data)
          }
        }
      } catch (err) {
        console.error('Error al cargar catálogos de semáforos:', err)
      }
    }
    cargarCatalogos()
  }, [])

  // Cerrar dropdown al hacer clic fuera
  useEffect(() => {
    const handleClickAfuera = (event) => {
      if (cruceroDropdownRef.current && !cruceroDropdownRef.current.contains(event.target)) {
        setDropdownCruceroAbierto(false)
      }
    }
    document.addEventListener('mousedown', handleClickAfuera)
    return () => document.removeEventListener('mousedown', handleClickAfuera)
  }, [])

  // Función para normalizar texto (quitar acentos y diacríticos para búsqueda flexible)
  const normalizarTexto = (texto) => {
    return (texto || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
  }

  // Filtrado de cruceros por búsqueda
  const crucerosFiltrados = listaCruceros.filter((c) => {
    if (!busquedaCrucero.trim()) return true
    const nombreCrucero = normalizarTexto(c.nombre || c.ubicacion || '')
    const query = normalizarTexto(busquedaCrucero)
    return nombreCrucero.includes(query)
  })

  // Obtener nombre del crucero seleccionado
  const cruceroSeleccionado = listaCruceros.find((c) => String(c.id) === String(formData.crucero_id))

  // Solo letras, espacios y signos permitidos para nombres de personas
  const soloLetrasYNombres = (texto) => {
    return texto.replace(/[^A-Za-zÁáÉéÍíÓóÚúÑñ\s.,-]/g, '')
  }

  // Validación de cada campo
  const validarCampo = (nombre, valor) => {
    let mensajeError = ''
    let esValido = false
    const valorLimpio = typeof valor === 'string' ? valor.trim() : (valor ? String(valor) : '')

    switch (nombre) {
      case 'jefe_turno':
        if (!valorLimpio) mensajeError = 'Indique el nombre de quien reporta'
        else esValido = true
        break

      case 'origen':
        if (!valorLimpio) mensajeError = 'Seleccione el origen del reporte'
        else esValido = true
        break

      case 'origen_otro':
        if (formData.origen === 'Otro' && !valorLimpio) mensajeError = 'Especifique el origen del reporte'
        else esValido = true
        break

      case 'crucero_id':
        if (!valorLimpio) mensajeError = 'Seleccione un crucero'
        else esValido = true
        break

      case 'tipo_falla_id':
        if (!valorLimpio) mensajeError = 'Seleccione el tipo de falla'
        else esValido = true
        break

      case 'fecha_dano':
        if (!valorLimpio) mensajeError = 'Indique la fecha del siniestro'
        else esValido = true
        break

      case 'hora_dano':
        if (!valorLimpio) mensajeError = 'Indique la hora del siniestro'
        else esValido = true
        break

      case 'descripcion_otro':
        if (mostrarOtro && !valorLimpio) mensajeError = 'Especifique cuál es la falla'
        else esValido = true
        break

      case 'descripcion':
        if (valor && valor.length > 250) mensajeError = 'Máximo 250 caracteres'
        else esValido = true
        break

      default:
        esValido = true
        break
    }

    setErrores((prev) => ({ ...prev, [nombre]: mensajeError }))
    setValido((prev) => ({ ...prev, [nombre]: esValido }))
  }

  // Compresión de imagen vía Canvas (máx 1600px, calidad 0.75)
  const comprimirImagen = (archivo) => {
    return new Promise((resolve) => {
      if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(archivo.type)) {
        return resolve(archivo)
      }

      const reader = new FileReader()
      reader.readAsDataURL(archivo)
      reader.onload = (event) => {
        const img = new Image()
        img.src = event.target.result
        img.onload = () => {
          const canvas = document.createElement('canvas')
          let width = img.width
          let height = img.height

          const MAX_ANCHO_ALTO = 1600
          if (width > MAX_ANCHO_ALTO || height > MAX_ANCHO_ALTO) {
            if (width > height) {
              height = Math.round((height * MAX_ANCHO_ALTO) / width)
              width = MAX_ANCHO_ALTO
            } else {
              width = Math.round((width * MAX_ANCHO_ALTO) / height)
              height = MAX_ANCHO_ALTO
            }
          }

          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext('2d')
          ctx.drawImage(img, 0, 0, width, height)

          canvas.toBlob((blob) => {
            if (!blob) {
              return resolve(archivo)
            }
            const nombreOriginal = archivo.name
            const extension = '.jpg'
            const baseNombre = nombreOriginal.substring(0, nombreOriginal.lastIndexOf('.')) || nombreOriginal
            const nuevoArchivo = new File([blob], `${baseNombre}${extension}`, {
              type: 'image/jpeg',
              lastModified: Date.now()
            })
            resolve(nuevoArchivo)
          }, 'image/jpeg', 0.75)
        }
        img.onerror = () => resolve(archivo)
      }
      reader.onerror = () => resolve(archivo)
    })
  }

  const MAX_FOTOS_SEMAFORO = 10

  const abrirCamara = () => {
    const espacioDisponible = MAX_FOTOS_SEMAFORO - (formData.evidencias?.length || 0)
    if (espacioDisponible <= 0) {
      Swal.fire('Límite alcanzado', `Solo se permite un máximo de ${MAX_FOTOS_SEMAFORO} fotografías como evidencia.`, 'warning')
      return
    }
    setCamaraAbierta(true)
  }

  const cerrarCamara = () => {
    setCamaraAbierta(false)
  }

  const onFotoCapturada = async (archivo) => {
    let procesado = archivo
    try {
      procesado = await comprimirImagen(archivo)
    } catch {
      procesado = archivo
    }

    const nuevaVista = {
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      url: URL.createObjectURL(procesado),
      name: procesado.name,
      size: (procesado.size / (1024 * 1024)).toFixed(2)
    }

    setFormData((prev) => ({
      ...prev,
      evidencias: [...(prev.evidencias || []), procesado]
    }))

    setVistasPrevias((prev) => [...prev, nuevaVista])
    if (cameraInputRef.current) cameraInputRef.current.value = ''
  }

  // Manejo de múltiples archivos de evidencia
  const manejarArchivos = async (e) => {
    const archivos = Array.from(e.target.files || [])
    if (archivos.length === 0) return

    const tiposPermitidos = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
    const archivosValidos = []

    for (const archivo of archivos) {
      if (!tiposPermitidos.includes(archivo.type)) {
        Swal.fire('Formato no permitido', `El archivo "${archivo.name}" no es una imagen válida (JPG, PNG, GIF, WEBP).`, 'error')
        continue
      }
      if (archivo.size > 10 * 1024 * 1024) {
        Swal.fire('Archivo muy pesado', `La imagen "${archivo.name}" supera el límite de 10 MB.`, 'error')
        continue
      }
      archivosValidos.push(archivo)
    }

    if (archivosValidos.length === 0) {
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }

    const procesados = await Promise.all(
      archivosValidos.map(async (arch) => {
        try {
          return await comprimirImagen(arch)
        } catch {
          return arch
        }
      })
    )

    const nuevasVistas = procesados.map((arch) => ({
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      url: URL.createObjectURL(arch),
      name: arch.name,
      size: (arch.size / (1024 * 1024)).toFixed(2)
    }))

    setFormData((prev) => ({
      ...prev,
      evidencias: [...(prev.evidencias || []), ...procesados]
    }))

    setVistasPrevias((prev) => [...prev, ...nuevasVistas])

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const eliminarEvidencia = (index) => {
    setFormData((prev) => {
      const nuevas = [...(prev.evidencias || [])]
      nuevas.splice(index, 1)
      return { ...prev, evidencias: nuevas }
    })

    setVistasPrevias((prev) => {
      const nuevas = [...prev]
      if (nuevas[index]?.url) {
        URL.revokeObjectURL(nuevas[index].url)
      }
      nuevas.splice(index, 1)
      return nuevas
    })
  }

  const eliminarTodasEvidencias = () => {
    vistasPrevias.forEach((vp) => {
      if (vp.url) URL.revokeObjectURL(vp.url)
    })
    setVistasPrevias([])
    setFormData((prev) => ({ ...prev, evidencias: [] }))
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
    if (cameraInputRef.current) {
      cameraInputRef.current.value = ''
    }
  }

  // Envío del formulario
  const enviar = async (e) => {
    e.preventDefault()
    if (!verificarConexion()) return

    const confirmar = await Swal.fire({
      title: '¿Enviar reporte de semáforo?',
      text: 'Puede cancelar si desea revisar o editar los datos ingresados.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#BC955B',
      cancelButtonColor: '#9B9B9A',
      confirmButtonText: 'Sí, enviar reporte',
      cancelButtonText: 'Cancelar'
    })

    if (!confirmar.isConfirmed) return

    setCargando(true)

    // Validar campos requeridos
    validarCampo('jefe_turno', formData.jefe_turno)
    validarCampo('origen', formData.origen)
    if (formData.origen === 'Otro') {
      validarCampo('origen_otro', formData.origen_otro)
    }
    validarCampo('crucero_id', formData.crucero_id)
    validarCampo('tipo_falla_id', formData.tipo_falla_id)
    validarCampo('fecha_dano', formData.fecha_dano)
    validarCampo('hora_dano', formData.hora_dano)
    if (mostrarOtro) {
      validarCampo('descripcion_otro', formData.descripcion_otro)
    }

    if (
      !formData.jefe_turno.trim() ||
      !formData.origen ||
      (formData.origen === 'Otro' && !formData.origen_otro?.trim()) ||
      !formData.crucero_id ||
      !formData.tipo_falla_id ||
      !formData.fecha_dano ||
      !formData.hora_dano ||
      (mostrarOtro && !formData.descripcion_otro.trim())
    ) {
      Swal.fire('Atención', 'Por favor complete todos los campos obligatorios marcados con asterisco (*)', 'warning')
      setCargando(false)
      return
    }

    try {
      const fechaSiniestro = formData.fecha_dano || obtenerFechaHoy()
      const horaSiniestro = formData.hora_dano || obtenerHoraActual()
      const horaCompleta = `${fechaSiniestro} ${horaSiniestro}:00`

      let descripcionFinal = ''
      if (mostrarOtro && formData.descripcion_otro?.trim()) {
        const otroTxt = formData.descripcion_otro.trim()
        const notasTxt = formData.descripcion?.trim() || ''
        descripcionFinal = notasTxt ? `TIPO DE FALLA: ${otroTxt}. ${notasTxt}` : `TIPO DE FALLA: ${otroTxt}`
      } else {
        descripcionFinal = formData.descripcion?.trim() || ''
      }

      // Asegurar que no supere 250 caracteres en caso de concatenación
      if (descripcionFinal.length > 250) {
        descripcionFinal = descripcionFinal.substring(0, 250)
      }

      const origenFinal = formData.origen === 'Otro' ? formData.origen_otro.trim() : formData.origen

      const datosAEnviar = new FormData()
      datosAEnviar.append('jefe_turno', formData.jefe_turno.trim())
      datosAEnviar.append('origen', origenFinal)
      datosAEnviar.append('crucero_id', Number(formData.crucero_id))
      datosAEnviar.append('tipo_falla_id', Number(formData.tipo_falla_id))
      datosAEnviar.append('descripcion', descripcionFinal)
      datosAEnviar.append('hora_dano', horaCompleta)
      datosAEnviar.append('prioridad', 'alta')
      datosAEnviar.append('usuario_remitente', usuarioActual || 'Usuario General')

      if (formData.evidencias && formData.evidencias.length > 0) {
        formData.evidencias.forEach((arch) => {
          datosAEnviar.append('evidencia', arch)
        })
      }

      const respuesta = await fetch(`${API_BASE_URL}/api/reportes/semaforo`, {
        method: 'POST',
        body: datosAEnviar
      })

      const resultado = await respuesta.json()

      if (resultado.ok) {
        const folioCreado = resultado.data?.folio || resultado.data?.id || 'Generado'
        Swal.fire('Éxito', `Reporte registrado correctamente.\nFolio: ${folioCreado}`, 'success')

        vistasPrevias.forEach((vp) => {
          if (vp.url) URL.revokeObjectURL(vp.url)
        })
        setVistasPrevias([])

        setFormData({
          jefe_turno: '',
          origen: '',
          origen_otro: '',
          crucero_id: '',
          tipo_falla_id: '',
          descripcion_otro: '',
          fecha_dano: obtenerFechaHoy(),
          hora_dano: obtenerHoraActual(),
          descripcion: '',
          evidencias: []
        })
        setBusquedaCrucero('')
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
        setMostrarOtro(false)
        setErrores({})
        setValido({})
      } else {
        mostrarAlertaError(resultado.error || resultado.mensaje, 'Error', 'No se pudo registrar el reporte.')
        console.error('Detalles del error:', resultado)
      }
    } catch (error) {
      mostrarAlertaError(error, 'Error', 'No se pudo conectar con el servidor.')
      console.error('Error completo:', error)
    }

    setCargando(false)
  }

  const getBorderColor = (campo) => {
    if (valido[campo] === true) return '#10B981'
    if (valido[campo] === false) return '#EF4444'
    return '#D1D5DB'
  }

  return (
    <div className="main-content-padding" style={{ backgroundColor: '#f8fafc', minHeight: '100vh', paddingBottom: '3rem' }}>
      <div style={{ maxWidth: '1000px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

        {/* HEADER DE FORMULARIO */}
        <div
          style={{
            background: 'linear-gradient(135deg, #691B31 0%, #4e1325 100%)',
            borderRadius: '16px',
            padding: 'clamp(1.25rem, 3.5vw, 2rem)',
            color: 'white',
            boxShadow: '0 8px 20px -4px rgba(105, 27, 49, 0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: '1.25rem'
          }}
        >
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '14px',
              backgroundColor: 'rgba(255, 255, 255, 0.15)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.6rem',
              flexShrink: 0,
              color: '#BC955B'
            }}
          >
            <FaTrafficLight size={28} />
          </div>
          <div>
            <h1 style={{ fontSize: 'clamp(1.25rem, 3vw, 1.75rem)', fontWeight: '800', margin: 0 }}>
              Reporte Semafórico de Infraestructura Vial
            </h1>
            <p style={{ color: '#E5E7EB', margin: '0.35rem 0 0 0', fontSize: 'clamp(0.85rem, 2vw, 0.95rem)', opacity: 0.9 }}>
              Reporte incidencias operativas, fallas de controlador, focos fundidos o averías en cruceros del sistema de transporte.
            </p>
          </div>
        </div>

        {/* TARJETA DE FORMULARIO */}
        <form
          onSubmit={enviar}
          style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            boxShadow: '0 4px 20px -2px rgba(0,0,0,0.06)',
            border: '1px solid #E5E7EB',
            padding: 'clamp(1.25rem, 4vw, 2.25rem)',
            display: 'flex',
            flexDirection: 'column',
            gap: '2rem'
          }}
        >
          {/* SECCIÓN 1: UBICACIÓN Y RESPONSABLE */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.25rem', borderBottom: '2px solid #F3F4F6', paddingBottom: '0.65rem' }}>
              <span style={{ backgroundColor: 'rgba(105, 27, 49, 0.1)', color: '#691B31', width: '28px', height: '28px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '0.85rem' }}>1</span>
              <h2 style={{ color: '#111827', fontSize: '1.1rem', fontWeight: '700', margin: 0 }}>
                Ubicación y Responsable
              </h2>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '1.25rem'
              }}
            >
              {/* Nombre de quien reporta */}
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: '600', color: '#374151', display: 'block', marginBottom: '0.4rem' }}>
                  Nombre de quien reporta <span style={{ color: '#EF4444' }}>*</span>
                </label>
                <input
                  type="text"
                  placeholder="Nombre completo de quien reporta"
                  value={formData.jefe_turno}
                  onChange={(e) => {
                    const v = soloLetrasYNombres(e.target.value).toUpperCase()
                    setFormData({ ...formData, jefe_turno: v })
                    validarCampo('jefe_turno', v)
                  }}
                  className="premium-input"
                  style={{
                    border: `1.5px solid ${getBorderColor('jefe_turno')}`,
                    textTransform: 'uppercase'
                  }}
                />
                {errores.jefe_turno && <span style={{ color: '#EF4444', fontSize: '0.775rem', marginTop: '0.25rem', display: 'block' }}>{errores.jefe_turno}</span>}
              </div>

              {/* Casilla de Origen / Procedencia del Reporte */}
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: '600', color: '#374151', display: 'block', marginBottom: '0.4rem' }}>
                  Origen del Reporte <span style={{ color: '#EF4444' }}>*</span>
                </label>
                <select
                  value={formData.origen}
                  onChange={(e) => {
                    const v = e.target.value
                    setFormData({ ...formData, origen: v, origen_otro: v === 'Otro' ? formData.origen_otro : '' })
                    validarCampo('origen', v)
                    if (v === 'Otro') {
                      validarCampo('origen_otro', formData.origen_otro)
                    }
                  }}
                  className="premium-select"
                  style={{
                    border: `1.5px solid ${getBorderColor('origen')}`
                  }}
                >
                  <option value="">Seleccione procedencia...</option>
                  <option value="Municipio">Municipio</option>
                  <option value="Conductores">Conductores</option>
                  <option value="Redes Sociales">Redes Sociales</option>
                  <option value="Otro">Otro</option>
                </select>
                {errores.origen && <span style={{ color: '#EF4444', fontSize: '0.775rem', marginTop: '0.25rem', display: 'block' }}>{errores.origen}</span>}

                {formData.origen === 'Otro' && (
                  <div style={{ marginTop: '0.65rem', animation: 'fadeIn 0.2s ease-in-out' }}>
                    <input
                      type="text"
                      placeholder="Escriba la procedencia u origen..."
                      value={formData.origen_otro}
                      maxLength={50}
                      onChange={(e) => {
                        const v = e.target.value
                        setFormData({ ...formData, origen_otro: v })
                        validarCampo('origen_otro', v)
                      }}
                      className="premium-input"
                      style={{
                        border: `1.5px solid ${errores.origen_otro ? '#EF4444' : '#D1D5DB'}`
                      }}
                    />
                    {errores.origen_otro && <span style={{ color: '#EF4444', fontSize: '0.775rem', marginTop: '0.25rem', display: 'block' }}>{errores.origen_otro}</span>}
                  </div>
                )}
              </div>

              {/* Crucero Afectado con Buscador */}
              <div ref={cruceroDropdownRef} style={{ position: 'relative' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: '600', color: '#374151', display: 'block', marginBottom: '0.4rem' }}>
                  Crucero Afectado <span style={{ color: '#EF4444' }}>*</span>
                </label>

                {/* Botón trigger del Selector Buscable */}
                <div
                  onClick={() => setDropdownCruceroAbierto(!dropdownCruceroAbierto)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    minHeight: '44px',
                    padding: '0.55rem 0.85rem',
                    backgroundColor: '#FAFAFA',
                    border: `1.5px solid ${getBorderColor('crucero_id')}`,
                    borderRadius: '10px',
                    cursor: 'pointer',
                    fontSize: '0.9rem',
                    color: cruceroSeleccionado ? '#111827' : '#9CA3AF',
                    transition: 'all 0.2s ease',
                    boxShadow: dropdownCruceroAbierto ? '0 0 0 3px rgba(188, 149, 91, 0.15)' : 'none'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <FaTrafficLight style={{ color: cruceroSeleccionado ? '#BC955B' : '#9CA3AF', flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: cruceroSeleccionado ? '600' : 'normal' }}>
                      {cruceroSeleccionado ? cruceroSeleccionado.nombre || cruceroSeleccionado.ubicacion : 'Seleccione o busque un crucero...'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    {cruceroSeleccionado && (
                      <span
                        onClick={(e) => {
                          e.stopPropagation()
                          setFormData({ ...formData, crucero_id: '' })
                          setBusquedaCrucero('')
                          validarCampo('crucero_id', '')
                        }}
                        style={{
                          color: '#9CA3AF',
                          cursor: 'pointer',
                          padding: '2px 4px',
                          borderRadius: '4px',
                          fontSize: '0.75rem'
                        }}
                        title="Quitar selección"
                      >
                        <FaTimes />
                      </span>
                    )}
                    <FaChevronDown style={{ fontSize: '0.75rem', color: '#6B7280', transform: dropdownCruceroAbierto ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }} />
                  </div>
                </div>

                {/* Dropdown flotante con buscador */}
                {dropdownCruceroAbierto && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 4px)',
                      left: 0,
                      right: 0,
                      zIndex: 50,
                      backgroundColor: 'white',
                      borderRadius: '12px',
                      boxShadow: '0 12px 28px -4px rgba(0, 0, 0, 0.18), 0 4px 10px rgba(0,0,0,0.08)',
                      border: '1px solid #E5E7EB',
                      overflow: 'hidden',
                      animation: 'fadeIn 0.15s ease-out'
                    }}
                  >
                    {/* Barra de búsqueda interna */}
                    <div style={{ padding: '0.65rem', borderBottom: '1px solid #F3F4F6', backgroundColor: '#F9FAFB' }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          backgroundColor: 'white',
                          border: '1px solid #D1D5DB',
                          borderRadius: '8px',
                          padding: '0.45rem 0.65rem'
                        }}
                      >
                        <FaSearch style={{ color: '#9CA3AF', fontSize: '0.85rem' }} />
                        <input
                          type="text"
                          autoFocus
                          placeholder="Escribe el nombre de la avenida o crucero..."
                          value={busquedaCrucero}
                          onChange={(e) => setBusquedaCrucero(e.target.value)}
                          style={{
                            border: 'none',
                            outline: 'none',
                            width: '100%',
                            fontSize: '0.85rem',
                            color: '#111827',
                            backgroundColor: 'transparent'
                          }}
                        />
                        {busquedaCrucero && (
                          <FaTimes
                            style={{ color: '#9CA3AF', cursor: 'pointer', fontSize: '0.8rem' }}
                            onClick={() => setBusquedaCrucero('')}
                          />
                        )}
                      </div>
                    </div>

                    {/* Lista de resultados */}
                    <div style={{ maxHeight: '230px', overflowY: 'auto' }}>
                      {crucerosFiltrados.length === 0 ? (
                        <div style={{ padding: '1.25rem', textAlign: 'center', color: '#6B7280', fontSize: '0.85rem' }}>
                          No se encontraron cruceros que coincidan con &quot;<strong>{busquedaCrucero}</strong>&quot;
                        </div>
                      ) : (
                        crucerosFiltrados.map((c) => {
                          const estaSeleccionado = String(formData.crucero_id) === String(c.id)
                          const label = c.nombre || c.ubicacion || `Crucero #${c.id}`

                          return (
                            <div
                              key={c.id}
                              onClick={() => {
                                setFormData({ ...formData, crucero_id: String(c.id) })
                                validarCampo('crucero_id', String(c.id))
                                setDropdownCruceroAbierto(false)
                                setBusquedaCrucero('')
                              }}
                              style={{
                                padding: '0.65rem 0.9rem',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                backgroundColor: estaSeleccionado ? '#FEF3C7' : 'transparent',
                                borderBottom: '1px solid #F9FAFB',
                                transition: 'background-color 0.15s ease',
                                fontSize: '0.875rem',
                                color: estaSeleccionado ? '#92400E' : '#1F2937'
                              }}
                              onMouseEnter={(e) => {
                                if (!estaSeleccionado) e.currentTarget.style.backgroundColor = '#F3F4F6'
                              }}
                              onMouseLeave={(e) => {
                                if (!estaSeleccionado) e.currentTarget.style.backgroundColor = 'transparent'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <span style={{ fontWeight: estaSeleccionado ? '700' : '500' }}>
                                  {label}
                                </span>
                              </div>
                              {estaSeleccionado && <FaCheck style={{ color: '#B45309', fontSize: '0.8rem' }} />}
                            </div>
                          )
                        })
                      )}
                    </div>

                    {/* Footer informativo */}
                    <div style={{ padding: '0.4rem 0.75rem', backgroundColor: '#F9FAFB', borderTop: '1px solid #F3F4F6', fontSize: '0.75rem', color: '#6B7280', textAlign: 'right' }}>
                      {crucerosFiltrados.length} crucero(s) disponible(s)
                    </div>
                  </div>
                )}

                {errores.crucero_id && <span style={{ color: '#EF4444', fontSize: '0.775rem', marginTop: '0.25rem', display: 'block' }}>{errores.crucero_id}</span>}
              </div>
            </div>
          </div>

          {/* SECCIÓN 2: DETALLES DEL DAÑO E INCIDENCIA */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.25rem', borderBottom: '2px solid #F3F4F6', paddingBottom: '0.65rem' }}>
              <span style={{ backgroundColor: 'rgba(188, 149, 91, 0.15)', color: '#B45309', width: '28px', height: '28px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '0.85rem' }}>2</span>
              <h2 style={{ color: '#111827', fontSize: '1.1rem', fontWeight: '700', margin: 0 }}>
                Detalles del Daño e Incidencia
              </h2>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '1.25rem'
              }}
            >
              {/* Tipo de Falla */}
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: '600', color: '#374151', display: 'block', marginBottom: '0.4rem' }}>
                  Tipo de Falla <span style={{ color: '#EF4444' }}>*</span>
                </label>
                <select
                  value={formData.tipo_falla_id}
                  onChange={(e) => {
                    const v = e.target.value
                    setFormData({ ...formData, tipo_falla_id: v, descripcion_otro: '' })
                    const fallaObj = listaTiposFalla.find(f => String(f.id) === String(v))
                    const esOtro = fallaObj?.nombre?.toLowerCase().includes('otro') || v === 'otro' || v === '6'
                    setMostrarOtro(esOtro)
                    validarCampo('tipo_falla_id', v)
                    if (!esOtro) {
                      setErrores(prev => {
                        const copia = { ...prev }
                        delete copia.descripcion_otro
                        return copia
                      })
                    }
                  }}
                  className="premium-select"
                  style={{
                    border: `1.5px solid ${getBorderColor('tipo_falla_id')}`
                  }}
                >
                  <option value="">Seleccione tipo de falla</option>
                  {listaTiposFalla.map((tf, i) => (
                    <option key={i} value={tf.id}>{tf.nombre}</option>
                  ))}
                  {!listaTiposFalla.some(f => f.nombre?.toLowerCase().includes('otro')) && (
                    <option value="6">Otro</option>
                  )}
                </select>
                {errores.tipo_falla_id && <span style={{ color: '#EF4444', fontSize: '0.775rem', marginTop: '0.25rem', display: 'block' }}>{errores.tipo_falla_id}</span>}

                {mostrarOtro && (
                  <div style={{ marginTop: '0.75rem' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: '600', color: '#374151', display: 'block', marginBottom: '0.35rem' }}>
                      Especifique el Tipo de Falla <span style={{ color: '#EF4444' }}>*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Especifique cuál es la falla observada..."
                      value={formData.descripcion_otro}
                      maxLength={150}
                      onChange={(e) => {
                        const v = e.target.value
                        setFormData({ ...formData, descripcion_otro: v })
                        validarCampo('descripcion_otro', v)
                      }}
                      className="premium-input"
                      style={{
                        border: `1.5px solid ${errores.descripcion_otro ? '#EF4444' : formData.descripcion_otro?.trim() ? '#10B981' : '#D1D5DB'}`
                      }}
                    />
                    {errores.descripcion_otro && <span style={{ color: '#EF4444', fontSize: '0.775rem', marginTop: '0.25rem', display: 'block' }}>{errores.descripcion_otro}</span>}
                  </div>
                )}
              </div>

              {/* Fecha del Siniestro */}
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: '600', color: '#374151', display: 'block', marginBottom: '0.4rem' }}>
                  Fecha del Siniestro <span style={{ color: '#EF4444' }}>*</span>
                </label>
                <input
                  type="date"
                  value={formData.fecha_dano}
                  onChange={(e) => {
                    const v = e.target.value
                    setFormData({ ...formData, fecha_dano: v })
                    validarCampo('fecha_dano', v)
                  }}
                  className="premium-input"
                  style={{
                    border: `1.5px solid ${getBorderColor('fecha_dano')}`
                  }}
                />
                {errores.fecha_dano && <span style={{ color: '#EF4444', fontSize: '0.775rem', marginTop: '0.25rem', display: 'block' }}>{errores.fecha_dano}</span>}
              </div>

              {/* Hora del Siniestro */}
              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: '600', color: '#374151', display: 'block', marginBottom: '0.4rem' }}>
                  Hora del Siniestro <span style={{ color: '#EF4444' }}>*</span>
                </label>
                <input
                  type="time"
                  value={formData.hora_dano}
                  onChange={(e) => {
                    const v = e.target.value
                    setFormData({ ...formData, hora_dano: v })
                    validarCampo('hora_dano', v)
                  }}
                  className="premium-input"
                  style={{
                    border: `1.5px solid ${getBorderColor('hora_dano')}`
                  }}
                />
                {errores.hora_dano && <span style={{ color: '#EF4444', fontSize: '0.775rem', marginTop: '0.25rem', display: 'block' }}>{errores.hora_dano}</span>}
              </div>
            </div>

            {/* Notas / Observaciones */}
            <div style={{ marginTop: '1.25rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: '600', color: '#374151', display: 'block', marginBottom: '0.4rem' }}>
                Observaciones o Notas Adicionales <span style={{ color: '#6B7280', fontWeight: 'normal' }}>(Opcional)</span>
              </label>
              <textarea
                placeholder="Indique detalles de tráfico, si hubo impacto de vehículo #123, gabinete afectado, números o notas de seguridad..."
                value={formData.descripcion}
                maxLength={250}
                onChange={(e) => {
                  const v = e.target.value
                  setFormData({ ...formData, descripcion: v })
                  validarCampo('descripcion', v)
                }}
                className="premium-textarea"
                style={{
                  minHeight: '100px',
                  resize: 'vertical',
                  border: `1.5px solid ${getBorderColor('descripcion')}`
                }}
              />
              {errores.descripcion && <span style={{ color: '#EF4444', fontSize: '0.775rem', marginTop: '0.25rem', display: 'block' }}>{errores.descripcion}</span>}
            </div>
          </div>

          {/* SECCIÓN 3: EVIDENCIA FOTOGRÁFICA */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.25rem', borderBottom: '2px solid #F3F4F6', paddingBottom: '0.65rem' }}>
              <span style={{ backgroundColor: 'rgba(16, 185, 129, 0.1)', color: '#059669', width: '28px', height: '28px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '0.85rem' }}>3</span>
              <h2 style={{ color: '#111827', fontSize: '1.1rem', fontWeight: '700', margin: 0 }}>
                Evidencia Fotográfica del Crucero
              </h2>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={manejarArchivos}
              style={{ display: 'none' }}
              id="input-evidencia-semaforos"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={manejarArchivos}
              style={{ display: 'none' }}
              id="input-camera-fallback-semaforos"
            />

            <div
              style={{
                border: '2px dashed #CBD5E1',
                borderRadius: '14px',
                padding: '1.25rem',
                backgroundColor: '#F8FAFC',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem'
              }}
            >
              {vistasPrevias.length === 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', textAlign: 'center', padding: '1rem 0' }}>
                  <div style={{ width: '52px', height: '52px', borderRadius: '50%', backgroundColor: '#E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B', fontSize: '1.4rem' }}>
                    <i className="fa-solid fa-camera"></i>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.95rem', fontWeight: '700', color: '#334155' }}>
                      Cargar fotos de la falla en semáforo
                    </span>
                    <span style={{ fontSize: '0.8rem', color: '#64748B', display: 'block', marginTop: '0.2rem' }}>
                      Toma una foto al instante o sube múltiples imágenes (JPG, PNG, WEBP — Máximo 10 MB c/u)
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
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
                        gap: '0.5rem',
                        border: 'none',
                        boxShadow: '0 2px 6px rgba(2, 132, 199, 0.25)',
                        transition: 'background-color 0.2s'
                      }}
                      onMouseOver={e => e.currentTarget.style.backgroundColor = '#0369A1'}
                      onMouseOut={e => e.currentTarget.style.backgroundColor = '#0284C7'}
                    >
                      <i className="fa-solid fa-camera"></i> Tomar Foto Directa
                    </button>
                    <label
                      htmlFor="input-evidencia-semaforos"
                      style={{
                        backgroundColor: '#691B31',
                        color: 'white',
                        padding: '0.6rem 1.3rem',
                        borderRadius: '8px',
                        fontSize: '0.875rem',
                        fontWeight: '600',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        boxShadow: '0 2px 6px rgba(105, 27, 49, 0.25)',
                        transition: 'background-color 0.2s'
                      }}
                      onMouseOver={e => e.currentTarget.style.backgroundColor = '#8a2441'}
                      onMouseOut={e => e.currentTarget.style.backgroundColor = '#691B31'}
                    >
                      <i className="fa-solid fa-upload"></i> Subir Fotografías
                    </label>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {/* Barra superior con resumen y botones */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <span style={{ backgroundColor: '#F0FDF4', color: '#166534', border: '1px solid #BBF7D0', padding: '0.3rem 0.85rem', borderRadius: '20px', fontWeight: '700', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                      <i className="fa-solid fa-images"></i> {vistasPrevias.length} {vistasPrevias.length === 1 ? 'foto seleccionada' : 'fotos seleccionadas'}
                    </span>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={abrirCamara}
                        style={{
                          backgroundColor: '#0284C7',
                          color: 'white',
                          border: 'none',
                          padding: '0.4rem 0.85rem',
                          borderRadius: '6px',
                          fontSize: '0.8rem',
                          fontWeight: '600',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem'
                        }}
                      >
                        <i className="fa-solid fa-camera"></i> Tomar otra foto
                      </button>
                      <label
                        htmlFor="input-evidencia-semaforos"
                        style={{
                          backgroundColor: '#BC955B',
                          color: 'white',
                          padding: '0.4rem 0.85rem',
                          borderRadius: '6px',
                          fontSize: '0.8rem',
                          fontWeight: '600',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem'
                        }}
                      >
                        <i className="fa-solid fa-plus"></i> Agregar más fotos
                      </label>
                      <button
                        type="button"
                        onClick={eliminarTodasEvidencias}
                        style={{
                          backgroundColor: '#FEE2E2',
                          color: '#DC2626',
                          border: '1px solid #FCA5A5',
                          padding: '0.4rem 0.85rem',
                          borderRadius: '6px',
                          fontSize: '0.8rem',
                          fontWeight: '600',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem'
                        }}
                      >
                        <i className="fa-solid fa-trash"></i> Quitar todas
                      </button>
                    </div>
                  </div>

                  {/* Cuadrícula de fotos */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                      gap: '0.85rem'
                    }}
                  >
                    {vistasPrevias.map((item, index) => (
                      <div
                        key={item.id || index}
                        style={{
                          position: 'relative',
                          borderRadius: '10px',
                          overflow: 'hidden',
                          border: '2px solid #BC955B',
                          boxShadow: '0 4px 10px rgba(0,0,0,0.08)',
                          backgroundColor: '#FFFFFF',
                          display: 'flex',
                          flexDirection: 'column'
                        }}
                      >
                        {/* Badge de número */}
                        <span
                          style={{
                            position: 'absolute',
                            top: '6px',
                            left: '6px',
                            backgroundColor: 'rgba(0, 0, 0, 0.7)',
                            color: 'white',
                            fontSize: '0.7rem',
                            fontWeight: '700',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            zIndex: 2
                          }}
                        >
                          #{index + 1}
                        </span>

                        {/* Botón eliminar individual */}
                        <button
                          type="button"
                          onClick={() => eliminarEvidencia(index)}
                          title="Eliminar esta foto"
                          style={{
                            position: 'absolute',
                            top: '6px',
                            right: '6px',
                            backgroundColor: '#DC2626',
                            color: 'white',
                            border: 'none',
                            borderRadius: '50%',
                            width: '24px',
                            height: '24px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.75rem',
                            boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
                            zIndex: 2
                          }}
                        >
                          <i className="fa-solid fa-xmark"></i>
                        </button>

                        <img
                          src={item.url}
                          alt={`Evidencia ${index + 1}`}
                          style={{
                            width: '100%',
                            height: '110px',
                            objectFit: 'cover',
                            display: 'block'
                          }}
                        />

                        <div style={{ padding: '0.35rem 0.5rem', fontSize: '0.72rem', color: '#64748B', backgroundColor: '#F8FAFC', borderTop: '1px solid #E2E8F0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.name || `Foto ${index + 1}`} ({item.size} MB)
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* BOTONES DE ACCIÓN */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '1rem',
              borderTop: '1px solid #F3F4F6',
              paddingTop: '1.25rem',
              flexWrap: 'wrap'
            }}
          >
            <button
              type="button"
              onClick={() => window.location.reload()}
              disabled={cargando}
              style={{
                backgroundColor: '#F3F4F6',
                color: '#4B5563',
                border: '1px solid #D1D5DB',
                padding: '0.75rem 1.65rem',
                borderRadius: '10px',
                fontWeight: '600',
                fontSize: '0.9rem',
                cursor: 'pointer',
                minHeight: '44px'
              }}
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={cargando}
              style={{
                backgroundColor: '#BC955B',
                color: 'white',
                border: 'none',
                padding: '0.75rem 2rem',
                borderRadius: '10px',
                fontWeight: '700',
                fontSize: '0.9rem',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(188, 149, 91, 0.3)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                minHeight: '44px'
              }}
            >
              {cargando ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin"></i> Registrando...
                </>
              ) : (
                <>
                  <i className="fa-solid fa-paper-plane"></i> Enviar Reporte de Semáforo
                </>
              )}
            </button>
          </div>
        </form>

      </div>

      {/* Modal de Cámara en Vivo */}
      <ModalCamara
        isOpen={camaraAbierta}
        onClose={cerrarCamara}
        onFotoCapturada={onFotoCapturada}
        onFallbackNativo={() => cameraInputRef.current?.click()}
        titulo="Tomar Evidencia del Semáforo"
      />
    </div>
  )
}