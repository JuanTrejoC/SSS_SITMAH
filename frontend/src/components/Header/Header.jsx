import { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth, obtenerUrlFotoPerfil } from '../../context/AuthContext';
import { FaExclamationCircle, FaCheckCircle, FaBars, FaLock, FaEye, FaEyeSlash, FaSearch, FaAdjust, FaUser } from 'react-icons/fa';
import Swal from 'sweetalert2';
import NotificationCenter from './NotificationCenter';
import BuscadorGlobalModal from './BuscadorGlobalModal';
import ThemeToggle from '../ThemeToggle';
import { leerTemaCacheado, guardarTemaGlobalAdmin } from '../../utils/temaGlobal';
import { formatearNombrePrimero } from '../../utils/formatoNombre';
import DecoracionFestiva from '../DecoracionFestiva/DecoracionFestiva';
import logoNuevo from '../../assets/logoSSS.png';
import './Header.css';

export default function Header({ toggleSidebar, hideLogos, hideBackButton = false }) {
  const { user, loginAdmin, logout } = useAuth();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [mostrarLogin, setMostrarLogin] = useState(false);
  const [verContrasena, setVerContrasena] = useState(false);
  const [datosLogin, setDatosLogin] = useState({ usuario: '', contrasena: '' });
  const [errores, setErrores] = useState({ usuario: false, contrasena: false });
  const [mostrarBuscador, setMostrarBuscador] = useState(false);
  const [estaEnLinea, setEstaEnLinea] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [fotoError, setFotoError] = useState(false);

  const fotoPerfilUrl = obtenerUrlFotoPerfil(user?.fotoPerfil, user?.token);

  useEffect(() => {
    setFotoError(false);
  }, [user?.fotoPerfil]);

  const navigate = useNavigate();
  const location = useLocation();
  const profileRef = useRef(null);
  const loginRef = useRef(null);

  // Detección de conectividad del usuario en línea / desconectado
  useEffect(() => {
    const handleOnline = () => setEstaEnLinea(true);
    const handleOffline = () => setEstaEnLinea(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Atajo de teclado global Ctrl+K o Cmd+K para abrir el buscador
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && user) {
        e.preventDefault();
        setMostrarBuscador((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [user]);


  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setShowProfileMenu(false);
      }
      if (loginRef.current && !loginRef.current.contains(event.target)) {
        setMostrarLogin(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    setShowProfileMenu(false);
    navigate('/');
  };

  const handleBackClick = () => {
    navigate(-1);
  };

  const handleHomeClick = () => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (user.rol === 'administrador' || user.rol === 'admin') {
      navigate('/dashboard');
    } else if (user.rol === 'infraestructura') {
      navigate('/dashboard-infraestructura');
    } else {
      navigate('/login');
    }
  };

  const manejarCambio = (e) => {
    const { name, value } = e.target;
    setDatosLogin({ ...datosLogin, [name]: value });
    if (name === 'usuario') setErrores({ ...errores, usuario: value.length < 3 });
    if (name === 'contrasena') setErrores({ ...errores, contrasena: value.length < 4 });
  };

  const entrarAdmin = async (e) => {
    e.preventDefault();
    if (errores.usuario || errores.contrasena || !datosLogin.usuario || !datosLogin.contrasena) {
      Swal.fire('Error', 'Corrige los campos marcados en rojo', 'error');
      return;
    }
    const res = await loginAdmin(datosLogin);
    if (res.ok) {
      setMostrarLogin(false);
      if (res.user?.rol === 'infraestructura') {
        navigate('/dashboard-infraestructura');
      } else {
        navigate('/dashboard');
      }
    } else {
      Swal.fire('Error', res.error, 'error');
    }
  };

  let showBackButton = false;
  if (!hideBackButton && user && location.pathname !== '/') {
    const isDashboard = location.pathname === '/dashboard';
    showBackButton = !isDashboard;
  }

  return (
    <header className="app-header">
      <DecoracionFestiva conUsuario={Boolean(user)} />
      <div className="app-header__inner">

        <div className="app-header__left">
          <button className="hamburger-btn header-hamburger" onClick={toggleSidebar} aria-label="Abrir menú" style={{ color: '#BC955B' }}>
            <FaBars size={26} />
          </button>

          {showBackButton && (
            <button
              type="button"
              className="app-header__back-btn"
              onClick={handleBackClick}
              title="Regresar"
            >
              <svg fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
              </svg>
            </button>
          )}

          {!hideLogos && (
            <button
              type="button"
              className="app-header__brand sitrach-brand-btn"
              onClick={handleHomeClick}
              aria-label="Ir al inicio - SITRAC-H"
              style={{
                cursor: 'pointer',
                marginLeft: showBackButton ? '0' : '0.5rem',
                background: 'transparent',
                border: 'none',
                padding: '0.2rem 0.4rem',
                textAlign: 'left'
              }}
            >
              <div className="sitrach-brand">
                <div className="sitrach-acronym">
                  <span className="sitrach-letters">SITR</span>
                  <svg className="sitrach-a-svg" viewBox="0 0 24 28" fill="none" aria-hidden="true">
                    <path d="M12 2L2 26H7.8L12 15L16.2 26H22L12 2Z" fill="#FFFFFF" />
                    <polygon points="12,8 7.5,19 16.5,19" fill="#BC955B" />
                  </svg>
                  <span className="sitrach-letters">C</span>
                  <span className="sitrach-dash" aria-hidden="true"></span>
                  <span className="sitrach-letters">H</span>
                </div>
                <div className="sitrach-sub">
                  <div className="sitrach-sub-row1">
                    <span className="sitrach-line"></span>
                    <span className="sitrach-text">Sistema Inteligente de Tránsito, Resguardo</span>
                    <span className="sitrach-line"></span>
                  </div>
                  <div className="sitrach-sub-row2">
                    y Automatización de Control de Hidalgo.
                  </div>
                </div>
              </div>
            </button>
          )}
        </div>

        <div className="app-header__center">
          <button
            type="button"
            className="app-header__brand"
            onClick={handleHomeClick}
            aria-label={user ? 'Ir al inicio' : 'Acceso Administrador'}
            title={user ? 'Ir al inicio' : 'Acceso Administrador'}
            style={{ cursor: 'pointer', padding: 0, background: 'transparent', border: 'none' }}
          >
            <img
              src={logoNuevo}
              alt="Logo SITRAC-H"
              className="app-header__brand-logo-2"
              style={{
                height: '86px',
                maxHeight: '86px',
                width: 'auto',
                objectFit: 'contain',
                filter: 'drop-shadow(0 4px 12px rgba(0, 0, 0, 0.45))',
                display: 'block'
              }}
            />
          </button>
        </div>

        <div className="app-header__right">
          {!user && (
            <div ref={loginRef} style={{ position: 'relative' }}>
              <button
                onClick={() => navigate('/login')}
                className="header-admin-login-btn"
                title="Acceso Administrador"
                aria-label="Acceso Administrador"
              >
                <FaLock className="header-admin-lock-icon" />
                <span className="header-admin-btn-text">Acceso Administrador</span>
              </button>
            </div>
          )}

          {user && (
            <>
              {/* Botón de Búsqueda Global Spotlight */}
              <button
                type="button"
                className="header-search-trigger"
                onClick={() => setMostrarBuscador(true)}
                title="Buscar en todo el sistema (Ctrl + K)"
                aria-label="Buscar en todo el sistema"
              >
                <FaSearch size={13} style={{ color: '#691B31' }} />
                <span className="header-search-text">Buscar...</span>
                <kbd className="header-search-kbd">Ctrl K</kbd>
              </button>

              {(user.rol === 'administrador' || user.rol === 'admin' || user.rol === 'infraestructura') && <NotificationCenter />}
              <ThemeToggle />
              <div className="app-header__profile" ref={profileRef}>
              <button
                className="app-header__profile-btn"
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                title={estaEnLinea ? `${formatearNombrePrimero(user.nombre)} • Activo en línea` : `${formatearNombrePrimero(user.nombre)} • Desconectado`}
                aria-label={`Perfil de ${formatearNombrePrimero(user.nombre)} (${estaEnLinea ? 'En línea' : 'Desconectado'})`}
              >
                <div className="profile-icon-wrapper">
                  <div className="profile-icon">
                    {fotoPerfilUrl && !fotoError ? (
                      <img
                        src={fotoPerfilUrl}
                        alt={formatearNombrePrimero(user.nombre)}
                        className="profile-avatar-img"
                        onError={() => setFotoError(true)}
                      />
                    ) : (
                      formatearNombrePrimero(user.nombre).charAt(0).toUpperCase()
                    )}
                  </div>
                  <span
                    className={`profile-status-badge ${estaEnLinea ? 'online' : 'offline'}`}
                    title={estaEnLinea ? "Activo en línea" : "Desconectado"}
                  />
                </div>
              </button>

              {showProfileMenu && (
                <div className="app-header__profile-menu">
                  <div className="profile-info">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                      <div className="profile-menu-avatar">
                        {fotoPerfilUrl && !fotoError ? (
                          <img
                            src={fotoPerfilUrl}
                            alt={formatearNombrePrimero(user.nombre)}
                            className="profile-avatar-img"
                            onError={() => setFotoError(true)}
                          />
                        ) : (
                          formatearNombrePrimero(user.nombre).charAt(0).toUpperCase()
                        )}
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <span className="profile-name" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {formatearNombrePrimero(user.nombre)}
                        </span>
                        {user.username && <span className="profile-username">@{user.username}</span>}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginTop: '0.55rem' }}>
                      <span className="profile-role" style={{ textTransform: 'capitalize', margin: 0 }}>{user.rol}</span>
                      <div className={`profile-status-pill ${estaEnLinea ? 'online' : 'offline'}`}>
                        <span className={`profile-status-dot ${estaEnLinea ? 'online' : 'offline'}`} />
                        <span>{estaEnLinea ? 'En línea' : 'Desconectado'}</span>
                      </div>
                    </div>
                  </div>
                  <hr />
                  <button
                    type="button"
                    className="profile-menu-btn"
                    onClick={() => {
                      setShowProfileMenu(false);
                      navigate('/mi-perfil');
                    }}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', width: '100%', textAlign: 'left', padding: '0.55rem 1rem', cursor: 'pointer', border: 'none', background: 'transparent' }}
                  >
                    <FaUser size={13} style={{ color: '#691B31' }} />
                    <span>Mi Perfil</span>
                  </button>
                  {(user.rol === 'administrador' || user.rol === 'admin') && (
                    <>
                      <hr />
                      <button
                        type="button"
                        className="profile-menu-btn"
                        onClick={async () => {
                          const nuevo = !leerTemaCacheado()
                          await guardarTemaGlobalAdmin(nuevo, user.token)
                        }}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', width: '100%', textAlign: 'left', padding: '0.55rem 1rem', cursor: 'pointer', border: 'none', background: 'transparent' }}
                      >
                        <FaAdjust size={13} style={{ color: '#BC955B' }} />
                        <span>Alternar Escala de Grises (Global)</span>
                      </button>
                    </>
                  )}
                  <hr />
                  <button className="profile-menu-btn logout-btn" onClick={handleLogout}>
                    Cerrar Sesión
                  </button>
                </div>
              )}
            </div>
            </>
          )}
        </div>

      </div>

      {/* Modal flotante de búsqueda global */}
      <BuscadorGlobalModal
        isOpen={mostrarBuscador}
        onClose={() => setMostrarBuscador(false)}
      />
    </header>
  );
}