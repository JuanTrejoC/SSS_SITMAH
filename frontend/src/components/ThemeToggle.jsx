import { useState, useEffect } from 'react'
import { FaAdjust } from 'react-icons/fa'
import { useAuth } from '../context/AuthContext'
import { leerTemaCacheado, guardarTemaGlobalAdmin } from '../utils/temaGlobal'

export default function ThemeToggle({ className = '', style = {} }) {
  const { user } = useAuth() || {}
  const esAdmin = user?.rol === 'administrador' || user?.rol === 'admin'

  const [esEscalaGrises, setEsEscalaGrises] = useState(() => leerTemaCacheado())
  const [guardando, setGuardando] = useState(false)

  // Mantener sincronizado el estado del botón cuando cambia el tema global
  useEffect(() => {
    const handleThemeChange = (e) => {
      const nuevoValor = e?.detail !== undefined ? Boolean(e.detail) : leerTemaCacheado()
      setEsEscalaGrises(nuevoValor)
    }

    window.addEventListener('storage', handleThemeChange)
    window.addEventListener('sitrach_theme_change', handleThemeChange)
    return () => {
      window.removeEventListener('storage', handleThemeChange)
      window.removeEventListener('sitrach_theme_change', handleThemeChange)
    }
  }, [])

  // Solo el Administrador General puede ver y accionar este control
  if (!esAdmin) return null

  const alternarTema = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (guardando || !user?.token) return
    const nuevo = !esEscalaGrises
    setEsEscalaGrises(nuevo)
    setGuardando(true)
    try {
      await guardarTemaGlobalAdmin(nuevo, user.token)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <button
      type="button"
      onClick={alternarTema}
      disabled={guardando}
      title={esEscalaGrises ? 'Desactivar escala de grises para todos los usuarios' : 'Activar escala de grises para todos los usuarios'}
      aria-label="Alternar escala de grises global"
      className={`notification-bell-btn ${className}`}
      style={{
        marginRight: '0.45rem',
        backgroundColor: esEscalaGrises ? '#BC955B' : 'rgba(255, 255, 255, 0.12)',
        color: esEscalaGrises ? '#691B31' : '#BC955B',
        cursor: guardando ? 'wait' : 'pointer',
        opacity: guardando ? 0.7 : 1,
        ...style
      }}
    >
      <FaAdjust size={18} />
    </button>
  )
}
