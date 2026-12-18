import { useState, useEffect } from 'react'
import {
  FaUsersCog, FaBuilding, FaMapMarkerAlt, FaTags,
  FaEnvelope, FaEdit, FaTrashAlt, FaToggleOff,
  FaIdBadge, FaBus, FaTrafficLight, FaExclamationTriangle, FaLink, FaSitemap, FaTimes, FaShieldAlt
} from 'react-icons/fa'
import Swal from 'sweetalert2'
import { useAuth } from '../context/AuthContext'
import { API_BASE_URL } from '../config'
import { formatearNombrePorApellido } from '../utils/formatoNombre'
import {
  leerVedaElectoralCacheada,
  sincronizarTemaGlobal,
  guardarVedaElectoralAdmin
} from '../utils/temaGlobal'

export default function ConfigAdmin() {
  const { user } = useAuth()

  // Control de Modal de Gestión
  const [modalAbierto, setModalAbierto] = useState(false)
  const [catalogoSeleccionado, setCatalogoSeleccionado] = useState(null) // 'usuarios', 'areas', 'sedes', 'categorias', 'correos'
  const [tituloModal, setTituloModal] = useState('')

  useEffect(() => {
    if (modalAbierto) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [modalAbierto])

  // Datos y formulario
  const [items, setItems] = useState([])
  const [cargando, setCargando] = useState(false)
  const [editandoId, setEditandoId] = useState(null)

  // Campos del formulario
  const [nombre, setNombre] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [correoDestino, setCorreoDestino] = useState('')
  const [rol, setRol] = useState('administrador')

  // Estado para modal de asignaciones estación-crucero
  const [modalAsignaciones, setModalAsignaciones] = useState(false)
  const [estacionesConCruceros, setEstacionesConCruceros] = useState([])
  const [todosLosCruceros, setTodosLosCruceros] = useState([])
  const [estacionSeleccionada, setEstacionSeleccionada] = useState(null)
  const [cargandoAsignaciones, setCargandoAsignaciones] = useState(false)

  // Estado para Modo Veda Electoral (solo Escudo de Hidalgo en documentos PDF, Word y Excel)
  const [modalVeda, setModalVeda] = useState(false)
  const [vedaElectoral, setVedaElectoral] = useState(() => leerVedaElectoralCacheada())
  const [guardandoVeda, setGuardandoVeda] = useState(false)

  useEffect(() => {
    sincronizarTemaGlobal().then((data) => {
      if (data && typeof data.vedaElectoral === 'boolean') {
        setVedaElectoral(data.vedaElectoral)
      }
    })
    const onVedaChange = (e) => setVedaElectoral(Boolean(e.detail))
    window.addEventListener('sitrach_veda_change', onVedaChange)
    return () => window.removeEventListener('sitrach_veda_change', onVedaChange)
  }, [])

  useEffect(() => {
    if (!modalVeda) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape' || e.keyCode === 27) setModalVeda(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modalVeda])

  const cambiarVedaElectoral = async (nuevoEstado) => {
    if (!user?.token || guardandoVeda || nuevoEstado === vedaElectoral) return
    setGuardandoVeda(true)
    try {
      const res = await guardarVedaElectoralAdmin(nuevoEstado, user.token)
      if (res.ok) {
        setVedaElectoral(res.vedaElectoral)
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: res.vedaElectoral
            ? 'Veda electoral activada en documentos'
            : 'Veda electoral desactivada (logos oficiales completos)',
          showConfirmButton: false,
          timer: 2600
        })
      } else {
        Swal.fire('Error', res.error || 'No se pudo actualizar la configuración', 'error')
      }
    } finally {
      setGuardandoVeda(false)
    }
  }

  const opciones = [
    {
      tipo: 'usuarios',
      icono: <FaUsersCog size={28} />,
      titulo: 'Usuarios',
      descripcion: 'Administrar responsables técnicos del sistema.'
    },
    {
      tipo: 'correos',
      icono: <FaEnvelope size={28} />,
      titulo: 'Correos',
      descripcion: 'Gestionar correos de notificación automática.'
    },
    {
      tipo: 'areas',
      icono: <FaBuilding size={28} />,
      titulo: 'Áreas',
      descripcion: 'Registrar y configurar las áreas operativas.'
    },
    {
      tipo: 'subdirecciones',
      icono: <FaSitemap size={28} />,
      titulo: 'Subdirecciones',
      descripcion: 'Configurar las subdirecciones operativas.'
    },
      {
      tipo: 'cargos',
      icono: <FaIdBadge size={28} />,
      titulo: 'Cargos',
      descripcion: 'Administrar los cargos y puestos de las oficinas.'
    },
    {
      tipo: 'sedes',
      icono: <FaMapMarkerAlt size={28} />,
      titulo: 'Sedes',
      descripcion: 'Configurar ubicaciones físicas y edificios.'
    },
    {
      tipo: 'categorias',
      icono: <FaTags size={28} />,
      titulo: 'Categorías',
      descripcion: 'Modificar categorías de incidencias y fallas.'
    },
  
    {
      tipo: 'estaciones',
      icono: <FaBus size={28} />,
      titulo: 'Estaciones de Tuzobus',
      descripcion: 'Gestionar las estaciones del sistema Tuzobus.'
    },
    {
      tipo: 'cruceros',
      icono: <FaTrafficLight size={28} />,
      titulo: 'Cruces Semaforizados',
      descripcion: 'Configurar los cruceros semaforicos del sistema.'
    },
    {
      tipo: 'tipos-falla',
      icono: <FaExclamationTriangle size={28} />,
      titulo: 'Tipos de Falla',
      descripcion: 'Administrar los tipos de falla de semáforos.'
    },
    {
      tipo: 'asignar-cruceros',
      icono: <FaLink size={28} />,
      titulo: 'Asignar Cruceros',
      descripcion: 'Vincular cruceros semafóricos a estaciones de Tuzobus.'
    },
    {
      tipo: 'veda-electoral',
      icono: <FaShieldAlt size={28} />,
      titulo: 'Veda Electoral',
      descripcion: 'Dejar únicamente el Escudo de Hidalgo en documentos PDF, Word y Excel.',
      badgeEstado: vedaElectoral ? 'Activado' : 'Desactivado',
      badgeActivo: vedaElectoral
    }
  ]

  // Cargar elementos del catálogo seleccionado
  const cargarItems = async (tipo) => {
    if (!user?.token) return
    setCargando(true)
    try {
      let url = ''
      if (tipo === 'usuarios') url = `${API_BASE_URL}/api/admin/usuarios`
      else if (tipo === 'correos') url = `${API_BASE_URL}/api/admin/correos`
      else url = `${API_BASE_URL}/api/admin/catalogos/${tipo}`

      const response = await fetch(url, {
        headers: { 'Authorization': `Bearer ${user.token}` }
      })
      const json = await response.json()
      if (response.ok && json.ok) {
        setItems(json.data || [])
      } else {
        console.error('Error al cargar catálogo:', json.error)
      }
    } catch (err) {
      console.error('Error de red al cargar catálogo:', err)
    } finally {
      setCargando(false)
    }
  }

  const abrirGestor = (opcion) => {
    if (opcion.deshabilitado) {
      Swal.fire('Atención', 'Esta función estará disponible en la próxima actualización.', 'info');
      return
    }
    if (opcion.tipo === 'asignar-cruceros') {
      abrirModalAsignaciones()
      return
    }
    if (opcion.tipo === 'veda-electoral') {
      setModalVeda(true)
      return
    }
    setCatalogoSeleccionado(opcion.tipo)
    setTituloModal(opcion.titulo)
    setModalAbierto(true)
    setEditandoId(null)
    limpiarFormulario()
    cargarItems(opcion.tipo)
  }

  // ── Funciones para modal de asignaciones ──
  const abrirModalAsignaciones = async () => {
    setModalAsignaciones(true)
    setCargandoAsignaciones(true)
    try {
      const [resEstaciones, resCruceros] = await Promise.all([
        fetch(`${API_BASE_URL}/api/admin/estaciones-cruceros`, {
          headers: { 'Authorization': `Bearer ${user.token}` }
        }),
        fetch(`${API_BASE_URL}/api/admin/catalogos/cruceros`, {
          headers: { 'Authorization': `Bearer ${user.token}` }
        })
      ])
      const jsonEstaciones = await resEstaciones.json()
      const jsonCruceros = await resCruceros.json()
      if (jsonEstaciones.ok) setEstacionesConCruceros(jsonEstaciones.data || [])
      if (jsonCruceros.ok) setTodosLosCruceros(jsonCruceros.data || [])
    } catch (err) {
      console.error('Error al cargar asignaciones:', err)
    } finally {
      setCargandoAsignaciones(false)
    }
  }

  const cruceroEstaAsignado = (cruceroId) => {
    if (!estacionSeleccionada) return false
    const estacion = estacionesConCruceros.find(e => e.id === estacionSeleccionada)
    if (!estacion || !estacion.cruceros) return false
    return estacion.cruceros.some(ec => ec.cruceroId === cruceroId)
  }

  const toggleAsignacion = async (cruceroId) => {
    if (!estacionSeleccionada || !user?.token) return
    try {
      if (cruceroEstaAsignado(cruceroId)) {
        await fetch(`${API_BASE_URL}/api/admin/estaciones/${estacionSeleccionada}/cruceros/${cruceroId}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${user.token}` }
        })
      } else {
        await fetch(`${API_BASE_URL}/api/admin/estaciones/${estacionSeleccionada}/cruceros`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${user.token}`
          },
          body: JSON.stringify({ cruceroId })
        })
      }
      // Recargar datos
      const res = await fetch(`${API_BASE_URL}/api/admin/estaciones-cruceros`, {
        headers: { 'Authorization': `Bearer ${user.token}` }
      })
      const json = await res.json()
      if (json.ok) setEstacionesConCruceros(json.data || [])
    } catch (err) {
      console.error('Error al cambiar asignación:', err)
      Swal.fire('Error', 'Error al cambiar asignación', 'error');
    }
  }

  const contarCrucerosAsignados = (estacionId) => {
    const estacion = estacionesConCruceros.find(e => e.id === estacionId)
    return estacion?.cruceros?.length || 0
  }

  const limpiarFormulario = () => {
    setNombre('')
    setUsername('')
    setEmail('')
    setPassword('')
    setCorreoDestino('')
    setRol('administrador')
    setEditandoId(null)
  }

  // Guardar (Crear o Actualizar)
  const guardarItem = async (e) => {
    e.preventDefault()
    if (!user?.token) return

    let url
    let metodo = editandoId ? 'PUT' : 'POST'
    let payload

    // Validación y construcción de payload
    if (catalogoSeleccionado === 'usuarios') {
      const emailTrim = (email || '').trim().toLowerCase()
      const usernameTrim = (username || '').trim()

      if (!usernameTrim || !emailTrim || !nombre.trim() || (!editandoId && !password) || !rol) {
        Swal.fire({
          icon: 'warning',
          title: 'Campos incompletos',
          text: 'Por favor complete todos los campos obligatorios.',
          confirmButtonColor: '#691B31'
        });
        return
      }

      // Validación de contraseña mínima de 8 caracteres
      if (!editandoId && password.length < 8) {
        Swal.fire({
          icon: 'warning',
          title: 'Contraseña demasiado corta',
          text: 'La contraseña debe tener al menos 8 caracteres por seguridad.',
          confirmButtonColor: '#691B31'
        });
        return
      }

      if (editandoId && password && password.length < 8) {
        Swal.fire({
          icon: 'warning',
          title: 'Contraseña demasiado corta',
          text: 'La nueva contraseña debe tener al menos 8 caracteres.',
          confirmButtonColor: '#691B31'
        });
        return
      }

      // Validación local inmediata de correo duplicado
      const correoDuplicado = items.some(u => (!editandoId || u.id !== editandoId) && u.email?.toLowerCase().trim() === emailTrim)
      if (correoDuplicado) {
        Swal.fire({
          icon: 'warning',
          title: 'Correo ya registrado',
          text: `El correo "${emailTrim}" ya pertenece a otro usuario en el sistema. Ingrese un correo diferente.`,
          confirmButtonColor: '#691B31'
        });
        return
      }

      // Validación local inmediata de username duplicado
      const usuarioDuplicado = items.some(u => (!editandoId || u.id !== editandoId) && u.username?.toLowerCase().trim() === usernameTrim.toLowerCase())
      if (usuarioDuplicado) {
        Swal.fire({
          icon: 'warning',
          title: 'Usuario ya registrado',
          text: `El nombre de usuario (login) "${usernameTrim}" ya está registrado. Elija otro nombre.`,
          confirmButtonColor: '#691B31'
        });
        return
      }

      payload = { username: usernameTrim, email: emailTrim, nombre: nombre.trim(), rol }
      if (password) payload.password = password

      url = editandoId
        ? `${API_BASE_URL}/api/admin/usuarios/${editandoId}`
        : `${API_BASE_URL}/api/admin/usuarios`
    } else if (catalogoSeleccionado === 'correos') {
      if (!nombre || !correoDestino) {
        Swal.fire('Atención', 'Complete todos los campos', 'warning');
        return
      }
      payload = { nombre, correo: correoDestino }
      url = editandoId
        ? `${API_BASE_URL}/api/admin/correos/${editandoId}`
        : `${API_BASE_URL}/api/admin/correos`
    } else {
      if (!nombre) {
        Swal.fire('Atención', 'El nombre es requerido', 'warning');
        return
      }
      payload = { nombre }
      url = editandoId
        ? `${API_BASE_URL}/api/admin/catalogos/${catalogoSeleccionado}/${editandoId}`
        : `${API_BASE_URL}/api/admin/catalogos/${catalogoSeleccionado}`
    }

    try {
      const response = await fetch(url, {
        method: metodo,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.token}`
        },
        body: JSON.stringify(payload)
      })
      const json = await response.json().catch(() => ({}))
      if (response.ok && json.ok) {
        Swal.fire('Éxito', editandoId ? 'Modificado con éxito' : 'Creado con éxito', 'success')
        limpiarFormulario()
        cargarItems(catalogoSeleccionado)
      } else {
        const rawError = json.error || json.message || 'Operación fallida'
        let msgError = rawError
        const esTrazaTecnica = typeof rawError === 'string' && (
          rawError.includes('prisma') ||
          rawError.includes('invocation in') ||
          rawError.includes('Unknown argument') ||
          rawError.includes('Invalid `') ||
          rawError.length > 130
        )

        if (esTrazaTecnica) {
          if (rawError.toLowerCase().includes('email') || rawError.toLowerCase().includes('correo')) {
            msgError = 'El correo electrónico ya se encuentra registrado por otro usuario.'
          } else if (rawError.toLowerCase().includes('username') || rawError.toLowerCase().includes('usuario')) {
            msgError = 'El nombre de usuario ya está registrado. Elija otro nombre.'
          } else {
            msgError = 'Ocurrió un error en el servidor. Verifique los datos e intente nuevamente.'
          }
        }

        const esDuplicado = typeof msgError === 'string' && (
          msgError.toLowerCase().includes('correo') ||
          msgError.toLowerCase().includes('email') ||
          msgError.toLowerCase().includes('usuario') ||
          msgError.toLowerCase().includes('login')
        )

        Swal.fire({
          icon: esDuplicado ? 'warning' : 'error',
          title: esDuplicado ? 'Datos ya registrados' : 'No se pudo guardar',
          text: msgError,
          confirmButtonColor: '#691B31'
        })
      }
    } catch (err) {
      console.error('Error al guardar:', err)
      Swal.fire('Error', 'Error de conexión al guardar', 'error')
    }
  }

  // Cargar para editar
  const prepararEdicion = (item) => {
    setEditandoId(item.id)
    if (catalogoSeleccionado === 'usuarios') {
      setUsername(item.username || '')
      setEmail(item.email || '')
      setNombre(item.nombre || '')
      setRol(item.rol === 'admin' ? 'administrador' : (item.rol || 'administrador'))
      setPassword('')
    } else if (catalogoSeleccionado === 'correos') {
      setNombre(item.nombre || '')
      setCorreoDestino(item.correo || '')
    } else {
      setNombre(item.nombre || '')
    }
  }

  // Eliminar o Dar de Baja
  const eliminarItem = async (id) => {
    if (!user?.token) return
    const mensaje = catalogoSeleccionado === 'usuarios'
      ? '¿Eliminar este usuario de forma permanente?'
      : '¿Dar de baja este registro? (Se marcará como inactivo)'

    const result = await Swal.fire({
      title: 'Confirmación',
      text: mensaje,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, continuar',
      cancelButtonText: 'Cancelar'
    })

    if (result.isConfirmed) {
      try {
        let url = ''
        let metodo = 'DELETE'

        if (catalogoSeleccionado === 'usuarios') url = `${API_BASE_URL}/api/admin/usuarios/${id}`
        else if (catalogoSeleccionado === 'correos') url = `${API_BASE_URL}/api/admin/correos/${id}`
        else url = `${API_BASE_URL}/api/admin/catalogos/${catalogoSeleccionado}/${id}`

        const response = await fetch(url, {
          method: metodo,
          headers: { 'Authorization': `Bearer ${user.token}` }
        })
        const json = await response.json()
        if (response.ok && json.ok) {
          Swal.fire('Éxito', catalogoSeleccionado === 'usuarios' ? 'Usuario eliminado con éxito' : 'Operación exitosa', 'success')
          if (editandoId === id) {
            limpiarFormulario()
          }
          cargarItems(catalogoSeleccionado)
        } else {
          const rawErr = json.error || 'No se pudo realizar la acción'
          const msgLimpio = typeof rawErr === 'string' && rawErr.length > 120 ? 'No se pudo completar la acción en el servidor' : rawErr
          Swal.fire('Error', msgLimpio, 'error')
        }
      } catch (err) {
        console.error('Error al dar de baja:', err)
        Swal.fire('Error', 'Error de red al eliminar item', 'error')
      }
    }
  }

  // Reactivar Item
  const reactivarItem = async (id) => {
    if (!user?.token) return
    try {
      let url = catalogoSeleccionado === 'correos'
        ? `${API_BASE_URL}/api/admin/correos/${id}`
        : `${API_BASE_URL}/api/admin/catalogos/${catalogoSeleccionado}/${id}`

      const response = await fetch(url, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.token}`
        },
        body: JSON.stringify({ activo: true })
      })
      const json = await response.json()
      if (response.ok && json.ok) {
        Swal.fire('Éxito', 'Registro reactivado con éxito', 'success');
        cargarItems(catalogoSeleccionado);
      } else {
        const rawErr = json.error || 'No se pudo reactivar'
        const msgLimpio = typeof rawErr === 'string' && rawErr.length > 120 ? 'No se pudo reactivar el registro' : rawErr
        Swal.fire('Error', msgLimpio, 'error');
      }
    } catch (err) {
      console.error('Error al reactivar:', err);
      Swal.fire('Error', 'Error de conexión al reactivar', 'error');
    }
  }

  return (
    <div className="main-content-padding" style={{
      backgroundColor: '#F8FAFC',
      minHeight: '100vh'
    }}>
      <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
        {/* TÍTULO */}
        <h1 style={{
          fontSize: '1.8rem',
          fontWeight: '700',
          color: '#000000',
          marginBottom: '0.5rem'
        }}>
          Configuraciones del Sistema
        </h1>
        <p style={{ color: '#6F7271', marginBottom: '3rem' }}>Gestiona los catálogos primarios de la base de datos, usuarios administradores y notificaciones automáticas.</p>

        {/* ✅ CUADRADITOS BONITOS EN GRID */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '1.8rem',
          maxWidth: '100%'
        }}>
        {opciones.map((item, i) => (
          <div
            key={i}
            onClick={() => abrirGestor(item)}
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              padding: '2rem 1.5rem',
              boxShadow: '0 3px 10px rgba(0,0,0,0.08)',
              textAlign: 'center',
              border: '2px solid transparent',
              transition: 'all 0.3s ease',
              cursor: item.deshabilitado ? 'not-allowed' : 'pointer',
              opacity: item.deshabilitado ? 0.65 : 1
            }}
            onMouseOver={(e) => {
              if (!item.deshabilitado) {
                e.currentTarget.style.borderColor = '#BC955B'
                e.currentTarget.style.transform = 'translateY(-5px)'
                e.currentTarget.style.boxShadow = '0 6px 15px rgba(185, 138, 70, 0.2)'
              }
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.borderColor = 'transparent'
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.boxShadow = '0 3px 10px rgba(0,0,0,0.08)'
            }}
          >
            {/* ✅ ICONO EN COLOR GUINDA */}
            <div style={{
              color: '#691B31',
              marginBottom: '1rem'
            }}>
              {item.icono}
            </div>

            {/* TÍTULO */}
            <h3 style={{
              fontSize: '1.1rem',
              fontWeight: '600',
              color: '#000000',
              margin: '0 0 0.45rem 0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.45rem',
              flexWrap: 'wrap'
            }}>
              <span>{item.titulo}</span>
              {item.badgeEstado && (
                <span style={{
                  fontSize: '0.7rem',
                  fontWeight: '700',
                  padding: '0.15rem 0.5rem',
                  borderRadius: '999px',
                  backgroundColor: item.badgeActivo ? '#FEF3C7' : '#F1F5F9',
                  color: item.badgeActivo ? '#92400E' : '#64748B',
                  border: item.badgeActivo ? '1px solid #FCD34D' : '1px solid #E2E8F0'
                }}>
                  {item.badgeEstado}
                </span>
              )}
            </h3>

            {/* DESCRIPCIÓN */}
            <p style={{
              fontSize: '0.8rem',
              color: '#6F7271',
              lineHeight: '1.4',
              margin: '0 0 1.2rem 0',
              minHeight: '40px'
            }}>
              {item.descripcion}
            </p>

            {/* ✅ BOTÓN DORADO */}
            <button style={{
              padding: '0.5rem 1.2rem',
              backgroundColor: item.deshabilitado ? '#94a3b8' : '#BC955B',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontSize: '0.8rem',
              fontWeight: '600',
              cursor: item.deshabilitado ? 'not-allowed' : 'pointer',
              transition: 'background 0.2s'
            }}
            >
              {item.deshabilitado ? 'Próximamente' : 'Gestionar'}
            </button>
          </div>
        ))}
      </div>

      {/* ✅ MODAL GESTOR CRUD */}
      {modalAbierto && (
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
          backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center',
          justifyContent: 'center', zIndex: 2000, padding: '1rem'
        }}>
          <div className="card-padding" style={{
            backgroundColor: 'white', borderRadius: '12px',
            width: '90%', maxWidth: '900px', maxHeight: '90vh', display: 'flex',
            flexDirection: 'column', boxShadow: '0 5px 25px rgba(0,0,0,0.2)'
          }}>

            {/* Encabezado */}
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              borderBottom: '1px solid #6F7271', paddingBottom: '1rem', marginBottom: '1.5rem'
            }}>
              <h2 style={{ color: '#691B31', fontSize: '1.4rem', fontWeight: '700', margin: 0 }}>
                Gestión de {tituloModal}
              </h2>
              <button
                onClick={() => { setModalAbierto(false); setCatalogoSeleccionado(null); limpiarFormulario(); }}
                style={{ border: 'none', backgroundColor: 'transparent', fontSize: '1.2rem', cursor: 'pointer', color: '#6F7271', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                title="Cerrar"
              >
                <FaTimes />
              </button>
            </div>

            {/* Contenido en dos columnas: Izquierda Formulario, Derecha Tabla */}
            <div className="form-responsive-grid grid-2" style={{
              flex: 1, overflowY: 'auto'
            }}>

              {/* COLUMNA IZQUIERDA: FORMULARIO */}
              <div>
                <h3 style={{ fontSize: '1rem', color: '#000000', marginBottom: '1rem', fontWeight: '600' }}>
                  {editandoId ? 'Modificar Registro' : 'Agregar Nuevo'}
                </h3>

                <form onSubmit={guardarItem}>

                  {/* Campos dinámicos según el tipo de catálogo */}
                  {catalogoSeleccionado === 'usuarios' && (() => {
                    const emailTrim = (email || '').trim().toLowerCase()
                    const usernameTrim = (username || '').trim().toLowerCase()
                    const emailExiste = emailTrim && items.some(u => (!editandoId || u.id !== editandoId) && u.email?.toLowerCase().trim() === emailTrim)
                    const usernameExiste = usernameTrim && items.some(u => (!editandoId || u.id !== editandoId) && u.username?.toLowerCase().trim() === usernameTrim)
                    const passInvalida = password && password.length < 8

                    return (
                      <>
                        <div style={{ marginBottom: '0.8rem' }}>
                          <label style={{ fontSize: '0.8rem', fontWeight: '500', color: '#475569' }}>Nombre Completo</label>
                          <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Juan Pérez" style={{ width: '100%', padding: '0.55rem', border: '1px solid #9B9B9A', borderRadius: '6px', fontSize: '0.85rem', marginTop: '0.2rem' }} required />
                        </div>

                        <div style={{ marginBottom: '0.8rem' }}>
                          <label style={{ fontSize: '0.8rem', fontWeight: '500', color: '#475569' }}>Usuario (Login)</label>
                          <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="Ej. juan_perez"
                            style={{
                              width: '100%',
                              padding: '0.55rem',
                              border: usernameExiste ? '1.5px solid #DC2626' : '1px solid #9B9B9A',
                              borderRadius: '6px',
                              fontSize: '0.85rem',
                              marginTop: '0.2rem'
                            }}
                            required
                          />
                          {usernameExiste && (
                            <span style={{ fontSize: '0.74rem', color: '#DC2626', display: 'block', marginTop: '0.25rem', fontWeight: '600' }}>
                              ⚠️ Este usuario ya está registrado en el sistema.
                            </span>
                          )}
                        </div>

                        <div style={{ marginBottom: '0.8rem' }}>
                          <label style={{ fontSize: '0.8rem', fontWeight: '500', color: '#475569' }}>Email</label>
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="ejemplo@sitrach.gob.mx"
                            style={{
                              width: '100%',
                              padding: '0.55rem',
                              border: emailExiste ? '1.5px solid #DC2626' : '1px solid #9B9B9A',
                              borderRadius: '6px',
                              fontSize: '0.85rem',
                              marginTop: '0.2rem'
                            }}
                            required
                          />
                          {emailExiste && (
                            <span style={{ fontSize: '0.74rem', color: '#DC2626', display: 'block', marginTop: '0.25rem', fontWeight: '600' }}>
                              ⚠️ Este correo ya está registrado por otro usuario.
                            </span>
                          )}
                        </div>

                        <div style={{ marginBottom: '0.8rem' }}>
                          <label style={{ fontSize: '0.8rem', fontWeight: '500', color: '#475569' }}>
                            Contraseña {editandoId && <small style={{ color: '#6F7271' }}>(dejar vacío para no cambiar)</small>}
                          </label>
                          <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            minLength={8}
                            placeholder={editandoId ? '••••••••' : 'Mínimo 8 caracteres'}
                            style={{
                              width: '100%',
                              padding: '0.55rem',
                              border: passInvalida ? '1.5px solid #DC2626' : '1px solid #9B9B9A',
                              borderRadius: '6px',
                              fontSize: '0.85rem',
                              marginTop: '0.2rem'
                            }}
                            required={!editandoId}
                          />
                          {passInvalida && (
                            <span style={{ fontSize: '0.74rem', color: '#DC2626', display: 'block', marginTop: '0.25rem', fontWeight: '600' }}>
                              ⚠️ La contraseña debe contener al menos 8 caracteres.
                            </span>
                          )}
                        </div>

                        <div style={{ marginBottom: '1.2rem' }}>
                          <label style={{ fontSize: '0.8rem', fontWeight: '500', color: '#475569' }}>Tipo de Usuario</label>
                          <select value={rol} onChange={(e) => setRol(e.target.value)} style={{ width: '100%', padding: '0.55rem', border: '1px solid #9B9B9A', borderRadius: '6px', fontSize: '0.85rem', marginTop: '0.2rem', backgroundColor: 'white' }} required>
                            <option value="administrador">Administrador General</option>
                            <option value="infraestructura">Gestor de Infraestructura</option>
                          </select>
                        </div>
                      </>
                    )
                  })()}

                  {catalogoSeleccionado === 'correos' && (
                    <>
                      <div style={{ marginBottom: '0.8rem' }}>
                        <label style={{ fontSize: '0.8rem', fontWeight: '500', color: '#475569' }}>Nombre Responsable</label>
                        <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Admin Sistemas" style={{ width: '100%', padding: '0.55rem', border: '1px solid #9B9B9A', borderRadius: '6px', fontSize: '0.85rem', marginTop: '0.2rem' }} required />
                      </div>
                      <div style={{ marginBottom: '1.2rem' }}>
                        <label style={{ fontSize: '0.8rem', fontWeight: '500', color: '#475569' }}>Correo de Notificaciones</label>
                        <input type="email" value={correoDestino} onChange={(e) => setCorreoDestino(e.target.value)} placeholder="ejemplo@sitrach.gob.mx" style={{ width: '100%', padding: '0.55rem', border: '1px solid #9B9B9A', borderRadius: '6px', fontSize: '0.85rem', marginTop: '0.2rem' }} required />
                      </div>
                    </>
                  )}

                  {catalogoSeleccionado !== 'usuarios' && catalogoSeleccionado !== 'correos' && (
                    <div style={{ marginBottom: '1.2rem' }}>
                      <label style={{ fontSize: '0.8rem', fontWeight: '500', color: '#475569' }}>Nombre</label>
                      <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder={`Ingrese nombre del ${catalogoSeleccionado}`} style={{ width: '100%', padding: '0.55rem', border: '1px solid #9B9B9A', borderRadius: '6px', fontSize: '0.85rem', marginTop: '0.2rem' }} required />
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '0.8rem' }}>
                    <button type="submit" style={{ flex: 1, padding: '0.6rem', backgroundColor: '#BC955B', color: 'white', border: 'none', borderRadius: '6px', fontWeight: '600', fontSize: '0.85rem', cursor: 'pointer' }}>
                      {editandoId ? 'Guardar Cambios' : 'Registrar'}
                    </button>
                    {editandoId && (
                      <button type="button" onClick={limpiarFormulario} style={{ padding: '0.6rem 1rem', backgroundColor: '#6F7271', color: '#475569', border: 'none', borderRadius: '6px', fontWeight: '600', fontSize: '0.85rem', cursor: 'pointer' }}>
                        Cancelar
                      </button>
                    )}
                  </div>

                </form>
              </div>

              {/* COLUMNA DERECHA: TABLA LISTADO */}
              <div>
                <h3 style={{ fontSize: '1rem', color: '#000000', marginBottom: '1rem', fontWeight: '600' }}>
                  Registros Activos
                </h3>

                {cargando ? (
                  <p style={{ color: '#6F7271', fontSize: '0.9rem', textAlign: 'center', paddingTop: '2rem' }}>Cargando catálogo...</p>
                ) : items.length === 0 ? (
                  <p style={{ color: '#6F7271', fontSize: '0.9rem', textAlign: 'center', paddingTop: '2rem' }}>No hay registros activos en la base de datos.</p>
                ) : (
                  <div className="overflow-x-auto" style={{ overflowY: 'auto', maxHeight: '360px', border: '1px solid #6F7271', borderRadius: '8px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                      <thead>
                        <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #6F7271', position: 'sticky', top: 0 }}>
                          <th style={{ padding: '0.6rem 0.8rem', textAlign: 'left' }}>ID</th>
                          {catalogoSeleccionado === 'usuarios' ? (
                            <>
                              <th style={{ padding: '0.6rem 0.8rem', textAlign: 'left' }}>Usuario</th>
                              <th style={{ padding: '0.6rem 0.8rem', textAlign: 'left' }}>Nombre</th>
                              <th style={{ padding: '0.6rem 0.8rem', textAlign: 'left' }}>Rol</th>
                            </>
                          ) : catalogoSeleccionado === 'correos' ? (
                            <>
                              <th style={{ padding: '0.6rem 0.8rem', textAlign: 'left' }}>Nombre</th>
                              <th style={{ padding: '0.6rem 0.8rem', textAlign: 'left' }}>Correo</th>
                            </>
                          ) : (
                            <th style={{ padding: '0.6rem 0.8rem', textAlign: 'left' }}>Nombre</th>
                          )}
                          <th style={{ padding: '0.6rem 0.8rem', textAlign: 'left' }}>Estado</th>
                          <th style={{ padding: '0.6rem 0.8rem', textAlign: 'center' }}>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((item) => (
                          <tr key={item.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '0.6rem 0.8rem', color: '#6F7271' }}>{item.id}</td>

                            {catalogoSeleccionado === 'usuarios' && (
                              <>
                                <td style={{ padding: '0.6rem 0.8rem', fontWeight: '500' }}>{item.username}</td>
                                <td style={{ padding: '0.6rem 0.8rem' }}>{formatearNombrePorApellido(item.nombre)}</td>
                                <td style={{ padding: '0.6rem 0.8rem' }}>
                                  <span style={{ padding: '0.15rem 0.4rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '600', backgroundColor: item.rol === 'admin' ? '#dcfce7' : '#e0e7ff', color: item.rol === 'admin' ? '#15803d' : '#3730a3' }}>
                                    {item.rol === 'admin' ? 'Administrador' : item.rol === 'infraestructura' ? 'Infraestructura' : item.rol}
                                  </span>
                                </td>
                              </>
                            )}

                            {catalogoSeleccionado === 'correos' && (
                              <>
                                <td style={{ padding: '0.6rem 0.8rem', fontWeight: '500' }}>{formatearNombrePorApellido(item.nombre)}</td>
                                <td style={{ padding: '0.6rem 0.8rem' }}>{item.correo}</td>
                              </>
                            )}

                            {catalogoSeleccionado !== 'usuarios' && catalogoSeleccionado !== 'correos' && (
                              <td style={{ padding: '0.6rem 0.8rem', fontWeight: '500' }}>{item.nombre}</td>
                            )}

                            <td style={{ padding: '0.6rem 0.8rem' }}>
                              <span style={{
                                padding: '0.15rem 0.4rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '600',
                                backgroundColor: item.activo !== false ? '#dcfce7' : '#fee2e2',
                                color: item.activo !== false ? '#15803d' : '#b91c1c'
                              }}>
                                {item.activo !== false ? 'Activo' : 'Inactivo'}
                              </span>
                            </td>

                            <td style={{ padding: '0.6rem 0.8rem', textAlign: 'center' }}>
                              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                                <button
                                  onClick={() => prepararEdicion(item)}
                                  title="Editar"
                                  style={{ border: 'none', background: 'transparent', color: '#BC955B', cursor: 'pointer', fontSize: '14px' }}
                                >
                                  <FaEdit />
                                </button>
                                {item.activo !== false ? (
                                  <button
                                    onClick={() => eliminarItem(item.id)}
                                    title="Dar de baja / Eliminar"
                                    style={{ border: 'none', background: 'transparent', color: '#ef4444', cursor: 'pointer', fontSize: '14px' }}
                                  >
                                    <FaTrashAlt />
                                  </button>
                                ) : (
                                  catalogoSeleccionado !== 'usuarios' && (
                                    <button
                                      onClick={() => reactivarItem(item.id)}
                                      title="Reactivar registro"
                                      style={{ border: 'none', background: 'transparent', color: '#22c55e', cursor: 'pointer', fontSize: '14px' }}
                                    >
                                      <FaToggleOff />
                                    </button>
                                  )
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>

          </div>
        </div>
      )}

      {/* ✅ MODAL DE ASIGNACIONES ESTACIÓN ↔ CRUCERO */}
      {modalAsignaciones && (
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
          backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center',
          justifyContent: 'center', zIndex: 2000, padding: '1rem'
        }}>
          <div className="card-padding" style={{
            backgroundColor: 'white', borderRadius: '12px',
            width: '90%', maxWidth: '900px', maxHeight: '90vh', display: 'flex',
            flexDirection: 'column', boxShadow: '0 5px 25px rgba(0,0,0,0.2)'
          }}>

            {/* Encabezado */}
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              borderBottom: '1px solid #6F7271', paddingBottom: '1rem', marginBottom: '1.5rem'
            }}>
              <h2 style={{ color: '#691B31', fontSize: '1.4rem', fontWeight: '700', margin: 0 }}>
                Asignar Cruceros a Estaciones
              </h2>
              <button
                onClick={() => { setModalAsignaciones(false); setEstacionSeleccionada(null) }}
                style={{ border: 'none', backgroundColor: 'transparent', fontSize: '1.2rem', cursor: 'pointer', color: '#6F7271', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                title="Cerrar"
              >
                <FaTimes />
              </button>
            </div>

            {cargandoAsignaciones ? (
              <p style={{ color: '#6F7271', fontSize: '0.9rem', textAlign: 'center', paddingTop: '2rem' }}>Cargando datos...</p>
            ) : (
              <div className="form-responsive-grid grid-2" style={{ flex: 1, overflowY: 'auto' }}>

                {/* COLUMNA IZQUIERDA: Lista de estaciones */}
                <div>
                  <h3 style={{ fontSize: '1rem', color: '#000000', marginBottom: '1rem', fontWeight: '600' }}>
                    Seleccione una Estación
                  </h3>
                  <div style={{ overflowY: 'auto', maxHeight: '400px', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                    {estacionesConCruceros.map((est) => (
                      <div
                        key={est.id}
                        onClick={() => setEstacionSeleccionada(est.id)}
                        style={{
                          padding: '0.7rem 1rem',
                          cursor: 'pointer',
                          backgroundColor: estacionSeleccionada === est.id ? '#f0e6d6' : 'white',
                          borderBottom: '1px solid #f1f5f9',
                          borderLeft: estacionSeleccionada === est.id ? '3px solid #BC955B' : '3px solid transparent',
                          transition: 'all 0.15s ease',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                      >
                        <span style={{ fontSize: '0.85rem', fontWeight: estacionSeleccionada === est.id ? '600' : '400' }}>
                          {est.nombre}
                        </span>
                        <span style={{
                          fontSize: '0.7rem',
                          backgroundColor: contarCrucerosAsignados(est.id) > 0 ? '#dcfce7' : '#f1f5f9',
                          color: contarCrucerosAsignados(est.id) > 0 ? '#15803d' : '#6F7271',
                          padding: '0.15rem 0.5rem',
                          borderRadius: '10px',
                          fontWeight: '600'
                        }}>
                          {contarCrucerosAsignados(est.id)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* COLUMNA DERECHA: Cruceros con checkboxes */}
                <div>
                  <h3 style={{ fontSize: '1rem', color: '#000000', marginBottom: '1rem', fontWeight: '600' }}>
                    {estacionSeleccionada
                      ? `Cruceros de: ${estacionesConCruceros.find(e => e.id === estacionSeleccionada)?.nombre || ''}`
                      : 'Seleccione una estación'}
                  </h3>
                  {estacionSeleccionada ? (
                    <div style={{ overflowY: 'auto', maxHeight: '400px', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                      {todosLosCruceros.filter(c => c.activo !== false).map((crucero) => {
                        const asignado = cruceroEstaAsignado(crucero.id)
                        return (
                          <label
                            key={crucero.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.6rem',
                              padding: '0.6rem 1rem',
                              borderBottom: '1px solid #f1f5f9',
                              cursor: 'pointer',
                              backgroundColor: asignado ? '#f0fdf4' : 'white',
                              transition: 'background 0.15s ease'
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={asignado}
                              onChange={() => toggleAsignacion(crucero.id)}
                              style={{ accentColor: '#BC955B', width: '16px', height: '16px', cursor: 'pointer' }}
                            />
                            <span style={{
                              fontSize: '0.85rem',
                              fontWeight: asignado ? '500' : '400',
                              color: asignado ? '#15803d' : '#374151'
                            }}>
                              {crucero.nombre}
                            </span>
                          </label>
                        )
                      })}
                    </div>
                  ) : (
                    <p style={{ color: '#6F7271', fontSize: '0.85rem', textAlign: 'center', paddingTop: '3rem' }}>
                      ← Seleccione una estación de la lista para ver y asignar sus cruceros.
                    </p>
                  )}
                </div>

              </div>
            )}

          </div>
        </div>
      )}

      {/* MODAL MODO VEDA ELECTORAL */}
      {modalVeda && (
        <div
          onClick={() => setModalVeda(false)}
          style={{
            position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
            backgroundColor: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(3px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 2050, padding: '1rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: 'white',
              borderRadius: '14px',
              width: '100%',
              maxWidth: '520px',
              boxShadow: '0 20px 35px -8px rgba(0,0,0,0.25)',
              border: '1px solid #E2E8F0',
              overflow: 'hidden'
            }}
          >
            <div style={{
              padding: '1.2rem 1.45rem',
              borderBottom: '1px solid #E2E8F0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              backgroundColor: '#F8FAFC'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <FaShieldAlt size={18} style={{ color: '#691B31' }} />
                <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '700', color: '#1E293B' }}>
                  Modo Veda Electoral (Documentos)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalVeda(false)}
                style={{
                  border: '1px solid #CBD5E1',
                  backgroundColor: 'white',
                  borderRadius: '8px',
                  width: '30px',
                  height: '30px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#64748B'
                }}
              >
                <FaTimes size={13} />
              </button>
            </div>

            <div style={{ padding: '1.35rem 1.45rem', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              <p style={{ margin: 0, fontSize: '0.88rem', color: '#475569', lineHeight: 1.55 }}>
                Cuando está <strong>Activado</strong>, todos los documentos descargables (<strong>PDF, Word de resguardos y Excel</strong>) omiten el logo de SITMAH / SITRAC-H y muestran <strong>únicamente el Escudo de Armas del Estado de Hidalgo</strong>.
              </p>

              <div style={{
                padding: '1rem 1.1rem',
                borderRadius: '10px',
                backgroundColor: vedaElectoral ? '#FFFBEB' : '#F8FAFC',
                border: vedaElectoral ? '1.5px solid #FCD34D' : '1px solid #E2E8F0',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.8rem'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ fontSize: '0.86rem', fontWeight: '700', color: '#1E293B' }}>
                    Estado actual:
                  </span>
                  <span style={{
                    fontSize: '0.8rem',
                    fontWeight: '700',
                    padding: '0.22rem 0.7rem',
                    borderRadius: '999px',
                    backgroundColor: vedaElectoral ? '#FEF3C7' : '#E2E8F0',
                    color: vedaElectoral ? '#92400E' : '#475569'
                  }}>
                    {vedaElectoral ? 'Activado — Solo Escudo de Hidalgo' : 'Desactivado — Logos oficiales completos'}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                  <button
                    type="button"
                    disabled={guardandoVeda}
                    onClick={() => cambiarVedaElectoral(true)}
                    style={{
                      padding: '0.68rem 1rem',
                      borderRadius: '8px',
                      border: vedaElectoral ? '2px solid #691B31' : '1.5px solid #CBD5E1',
                      backgroundColor: vedaElectoral ? '#691B31' : 'white',
                      color: vedaElectoral ? 'white' : '#334155',
                      fontWeight: '700',
                      fontSize: '0.9rem',
                      cursor: guardandoVeda ? 'wait' : 'pointer',
                      transition: 'all 0.15s'
                    }}
                  >
                    Activado
                  </button>
                  <button
                    type="button"
                    disabled={guardandoVeda}
                    onClick={() => cambiarVedaElectoral(false)}
                    style={{
                      padding: '0.68rem 1rem',
                      borderRadius: '8px',
                      border: !vedaElectoral ? '2px solid #1E293B' : '1.5px solid #CBD5E1',
                      backgroundColor: !vedaElectoral ? '#1E293B' : 'white',
                      color: !vedaElectoral ? 'white' : '#334155',
                      fontWeight: '700',
                      fontSize: '0.9rem',
                      cursor: guardandoVeda ? 'wait' : 'pointer',
                      transition: 'all 0.15s'
                    }}
                  >
                    Desactivado
                  </button>
                </div>
              </div>

              <div style={{ fontSize: '0.78rem', color: '#64748B', lineHeight: 1.45 }}>
                El cambio aplica de inmediato para todos los usuarios del sistema. Al finalizar el proceso electoral, selecciona <strong>Desactivado</strong> para restaurar todos tus logos oficiales.
              </div>
            </div>

            <div style={{
              padding: '0.85rem 1.45rem',
              backgroundColor: '#F8FAFC',
              borderTop: '1px solid #E2E8F0',
              display: 'flex',
              justifyContent: 'flex-end'
            }}>
              <button
                type="button"
                onClick={() => setModalVeda(false)}
                style={{
                  padding: '0.52rem 1.2rem',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: 'white',
                  color: '#334155',
                  fontWeight: '600',
                  cursor: 'pointer',
                  fontSize: '0.86rem'
                }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      </div>
    </div>
  )
}