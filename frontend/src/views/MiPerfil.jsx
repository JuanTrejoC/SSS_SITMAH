import { useState, useEffect, useRef } from 'react';
import { FaCamera, FaTrashAlt, FaEye, FaEyeSlash, FaTimes } from 'react-icons/fa';
import Swal from 'sweetalert2';
import { API_BASE_URL } from '../config';
import { useAuth, obtenerUrlFotoPerfil } from '../context/AuthContext';
import { formatearNombrePrimero } from '../utils/formatoNombre';

export default function MiPerfil() {
  const { user, actualizarUsuario, logout } = useAuth();
  const inputFotoRef = useRef(null);

  const [cargando, setCargando] = useState(true);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [guardandoDatos, setGuardandoDatos] = useState(false);
  const [guardandoPass, setGuardandoPass] = useState(false);
  const [fotoError, setFotoError] = useState(false);
  const [mostrarFotoModal, setMostrarFotoModal] = useState(false);

  useEffect(() => {
    if (!mostrarFotoModal) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' || e.keyCode === 27) {
        setMostrarFotoModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mostrarFotoModal]);

  const [perfil, setPerfil] = useState({
    username: user?.username || '',
    nombre: user?.nombre || '',
    email: user?.email || '',
    rol: user?.rol || '',
    fotoPerfil: user?.fotoPerfil || null,
    createdAt: user?.createdAt || null
  });

  const [formDatos, setFormDatos] = useState({
    nombre: user?.nombre || '',
    email: user?.email || ''
  });

  const [formPass, setFormPass] = useState({
    passwordActual: '',
    passwordNueva: '',
    confirmarPassword: ''
  });

  const [verPass, setVerPass] = useState({
    actual: false,
    nueva: false,
    confirmar: false
  });

  useEffect(() => {
    setFotoError(false);
  }, [perfil.fotoPerfil]);

  useEffect(() => {
    if (!user?.token) return;
    let activo = true;

    const cargarPerfil = async () => {
      setCargando(true);
      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/perfil`, {
          headers: { Authorization: `Bearer ${user.token}` }
        });
        if (res.status === 401) {
          logout();
          return;
        }
        const json = await res.json();
        if (activo && res.ok && json.ok && json.data) {
          setPerfil(json.data);
          setFormDatos({
            nombre: json.data.nombre || '',
            email: json.data.email || ''
          });
          actualizarUsuario({
            nombre: json.data.nombre,
            email: json.data.email,
            username: json.data.username,
            fotoPerfil: json.data.fotoPerfil || null,
            createdAt: json.data.createdAt || null
          });
        }
      } catch (err) {
        console.error('Error cargando perfil:', err);
      } finally {
        if (activo) setCargando(false);
      }
    };

    cargarPerfil();
    return () => { activo = false; };
  }, [user?.token]);

  const fotoUrl = obtenerUrlFotoPerfil(perfil.fotoPerfil, user?.token);
  const nombreMostrado = formatearNombrePrimero(perfil.nombre || user?.nombre || 'Usuario');
  const inicial = nombreMostrado.charAt(0).toUpperCase() || 'U';
  const rolLabel =
    perfil.rol === 'admin' || perfil.rol === 'administrador'
      ? 'Administrador'
      : perfil.rol === 'infraestructura'
        ? 'Infraestructura'
        : (perfil.rol || 'Usuario');

  const fechaRegistro = perfil.createdAt
    ? new Date(perfil.createdAt).toLocaleDateString('es-MX', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
    : null;

  const handleSeleccionarFoto = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo || !user?.token) return;

    const tiposValidos = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!tiposValidos.includes(archivo.type)) {
      return Swal.fire('Formato no permitido', 'Sube una imagen en formato JPG, PNG o WebP.', 'warning');
    }
    if (archivo.size > 5 * 1024 * 1024) {
      return Swal.fire('Imagen muy pesada', 'El tamaño máximo permitido es de 5 MB.', 'warning');
    }

    setSubiendoFoto(true);
    try {
      const fd = new FormData();
      fd.append('foto', archivo);
      const res = await fetch(`${API_BASE_URL}/api/auth/perfil/foto`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user.token}` },
        body: fd
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'No se pudo subir la foto de perfil');
      }

      setPerfil(json.data);
      actualizarUsuario({ fotoPerfil: json.data.fotoPerfil || null });

      Swal.fire({
        icon: 'success',
        title: 'Foto actualizada',
        timer: 1600,
        showConfirmButton: false
      });
    } catch (err) {
      Swal.fire('Error', err.message || 'Ocurrió un problema al subir la imagen', 'error');
    } finally {
      setSubiendoFoto(false);
    }
  };

  const handleEliminarFoto = async () => {
    if (!perfil.fotoPerfil || !user?.token) return;
    const confirm = await Swal.fire({
      title: '¿Quitar foto de perfil?',
      text: 'Se volverá a mostrar tu inicial en el encabezado.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, quitar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#691B31'
    });
    if (!confirm.isConfirmed) return;

    setSubiendoFoto(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/perfil/foto`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${user.token}` }
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'No se pudo eliminar la foto');
      }
      setPerfil(json.data);
      actualizarUsuario({ fotoPerfil: null });

      Swal.fire({
        icon: 'success',
        title: 'Foto eliminada',
        timer: 1400,
        showConfirmButton: false
      });
    } catch (err) {
      Swal.fire('Error', err.message || 'Ocurrió un problema al eliminar la foto', 'error');
    } finally {
      setSubiendoFoto(false);
    }
  };

  const handleGuardarDatos = async (e) => {
    e.preventDefault();
    if (!user?.token) return;

    const nombreTrim = formDatos.nombre.trim();
    const emailTrim = formDatos.email.trim();
    if (nombreTrim.length < 2) {
      return Swal.fire('Dato requerido', 'Ingresa tu nombre completo (mínimo 2 caracteres).', 'warning');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      return Swal.fire('Correo inválido', 'Por favor ingresa un correo electrónico válido.', 'warning');
    }

    setGuardandoDatos(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/perfil`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`
        },
        body: JSON.stringify({ nombre: nombreTrim, email: emailTrim })
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'No se pudieron actualizar los datos');
      }

      setPerfil(json.data);
      setFormDatos({
        nombre: json.data.nombre || '',
        email: json.data.email || ''
      });
      actualizarUsuario({
        nombre: json.data.nombre,
        email: json.data.email
      });

      Swal.fire({
        icon: 'success',
        title: 'Cambios guardados',
        timer: 1800,
        showConfirmButton: false
      });
    } catch (err) {
      Swal.fire('Error', err.message || 'Ocurrió un error al guardar', 'error');
    } finally {
      setGuardandoDatos(false);
    }
  };

  const handleCambiarPassword = async (e) => {
    e.preventDefault();
    if (!user?.token) return;

    if (!formPass.passwordActual) {
      return Swal.fire('Dato requerido', 'Ingresa tu contraseña actual.', 'warning');
    }
    if (formPass.passwordNueva.length < 6) {
      return Swal.fire('Contraseña corta', 'La nueva contraseña debe tener al menos 6 caracteres.', 'warning');
    }
    if (formPass.passwordNueva !== formPass.confirmarPassword) {
      return Swal.fire('No coinciden', 'La nueva contraseña y su confirmación no coinciden.', 'warning');
    }

    setGuardandoPass(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/perfil/password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`
        },
        body: JSON.stringify({
          passwordActual: formPass.passwordActual,
          passwordNueva: formPass.passwordNueva
        })
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'No se pudo cambiar la contraseña');
      }

      setFormPass({ passwordActual: '', passwordNueva: '', confirmarPassword: '' });
      setVerPass({ actual: false, nueva: false, confirmar: false });

      Swal.fire({
        icon: 'success',
        title: 'Contraseña actualizada',
        timer: 2000,
        showConfirmButton: false
      });
    } catch (err) {
      Swal.fire('Error', err.message || 'Ocurrió un problema al cambiar la contraseña', 'error');
    } finally {
      setGuardandoPass(false);
    }
  };

  const passwordsCoinciden =
    formPass.confirmarPassword.length > 0 && formPass.passwordNueva === formPass.confirmarPassword;
  const passwordsNoCoinciden =
    formPass.confirmarPassword.length > 0 && formPass.passwordNueva !== formPass.confirmarPassword;

  const inputStyle = {
    width: '100%',
    padding: '0.6rem 0.85rem',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '0.9rem',
    color: '#0f172a',
    backgroundColor: '#ffffff',
    boxSizing: 'border-box',
    outlineColor: '#691B31'
  };

  const labelStyle = {
    display: 'block',
    marginBottom: '0.35rem',
    fontWeight: '600',
    fontSize: '0.83rem',
    color: '#334155'
  };

  return (
    <div style={{ maxWidth: '880px', margin: '0 auto', padding: '0.25rem 0 2rem' }}>
      {/* Cabecera sobria nativa del sistema */}
      <div style={{ marginBottom: '1.25rem' }}>
        <h1 style={{ margin: 0, fontSize: '1.55rem', fontWeight: '800', color: '#691B31' }}>
          Mi Perfil
        </h1>
        <p style={{ margin: '0.2rem 0 0', fontSize: '0.88rem', color: '#64748b' }}>
          Administra tu fotografía, datos de cuenta y contraseña de acceso.
        </p>
      </div>

      {/* Input oculto para subir foto */}
      <input
        ref={inputFotoRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        style={{ display: 'none' }}
        onChange={handleSeleccionarFoto}
      />

      {/* Tarjeta única estructurada por secciones horizontales */}
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
        overflow: 'hidden'
      }}>
        {/* 1. Franja de identidad y foto de perfil */}
        <div style={{
          padding: '1.4rem 1.75rem',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1.25rem',
          flexWrap: 'wrap'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.1rem', minWidth: 0 }}>
            <div
              onClick={() => {
                if (fotoUrl && !fotoError) setMostrarFotoModal(true);
              }}
              title={fotoUrl && !fotoError ? 'Ver foto de perfil' : undefined}
              style={{
                width: '76px',
                height: '76px',
                borderRadius: '50%',
                backgroundColor: '#BC955B',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '2rem',
                fontWeight: '700',
                border: '2px solid #e2e8f0',
                overflow: 'hidden',
                flexShrink: 0,
                cursor: fotoUrl && !fotoError ? 'pointer' : 'default',
                userSelect: 'none'
              }}
            >
              {fotoUrl && !fotoError ? (
                <img
                  src={fotoUrl}
                  alt={nombreMostrado}
                  onError={() => setFotoError(true)}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              ) : (
                inicial
              )}
            </div>

            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '1.15rem', fontWeight: '700', color: '#0f172a', lineHeight: 1.25 }}>
                {nombreMostrado}
              </div>
              <div style={{ fontSize: '0.84rem', color: '#64748b', marginTop: '0.25rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}>
                {perfil.username && <span style={{ color: '#334155', fontWeight: '600' }}>@{perfil.username}</span>}
                <span>·</span>
                <span>{rolLabel}</span>
                {fechaRegistro && (
                  <>
                    <span>·</span>
                    <span>Desde {fechaRegistro}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.35rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <button
                type="button"
                disabled={subiendoFoto}
                onClick={() => inputFotoRef.current?.click()}
                style={{
                  padding: '0.48rem 0.95rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#1e293b',
                  fontWeight: '600',
                  fontSize: '0.84rem',
                  cursor: subiendoFoto ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <FaCamera size={12} style={{ color: '#691B31' }} />
                {subiendoFoto ? 'Subiendo...' : (perfil.fotoPerfil ? 'Cambiar foto' : 'Subir foto')}
              </button>

              {perfil.fotoPerfil && (
                <button
                  type="button"
                  disabled={subiendoFoto}
                  onClick={handleEliminarFoto}
                  style={{
                    padding: '0.48rem 0.78rem',
                    borderRadius: '8px',
                    border: '1px solid #fecaca',
                    backgroundColor: '#ffffff',
                    color: '#dc2626',
                    fontWeight: '600',
                    fontSize: '0.84rem',
                    cursor: subiendoFoto ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}
                >
                  <FaTrashAlt size={11} /> Quitar
                </button>
              )}
            </div>
            <span style={{ fontSize: '0.73rem', color: '#94a3b8' }}>
              JPG, PNG o WebP · Máx. 5 MB
            </span>
          </div>
        </div>

        {/* 2. Sección Datos personales */}
        <div style={{ padding: '1.4rem 1.75rem', borderBottom: '1px solid #e2e8f0' }}>
          <div style={{ marginBottom: '1rem' }}>
            <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: '700', color: '#0f172a' }}>
              Datos personales
            </h2>
            <p style={{ margin: '0.15rem 0 0', fontSize: '0.81rem', color: '#64748b' }}>
              Tu usuario de acceso y rol solo pueden modificarse por un administrador.
            </p>
          </div>

          {cargando ? (
            <div style={{ padding: '0.5rem 0', color: '#64748b', fontSize: '0.88rem' }}>
              Cargando datos...
            </div>
          ) : (
            <form onSubmit={handleGuardarDatos}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
                <div>
                  <label style={labelStyle}>
                    Nombre completo <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formDatos.nombre}
                    onChange={(e) => setFormDatos(prev => ({ ...prev, nombre: e.target.value }))}
                    placeholder="Ej. HERNANDEZ JOVANNY"
                    style={inputStyle}
                  />
                </div>

                <div>
                  <label style={labelStyle}>
                    Correo electrónico <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={formDatos.email}
                    onChange={(e) => setFormDatos(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="correo@sitmah.gob.mx"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.1rem' }}>
                <button
                  type="submit"
                  disabled={guardandoDatos}
                  style={{
                    padding: '0.56rem 1.25rem',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#691B31',
                    color: '#ffffff',
                    fontWeight: '600',
                    fontSize: '0.86rem',
                    cursor: guardandoDatos ? 'wait' : 'pointer'
                  }}
                >
                  {guardandoDatos ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* 3. Sección Seguridad / Contraseña */}
        <div style={{ padding: '1.4rem 1.75rem' }}>
          <div style={{ marginBottom: '1rem' }}>
            <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: '700', color: '#0f172a' }}>
              Cambiar contraseña
            </h2>
            <p style={{ margin: '0.15rem 0 0', fontSize: '0.81rem', color: '#64748b' }}>
              Ingresa tu contraseña actual y define una nueva de al menos 6 caracteres.
            </p>
          </div>

          <form onSubmit={handleCambiarPassword}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>
                  Contraseña actual <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={verPass.actual ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={formPass.passwordActual}
                    onChange={(e) => setFormPass(prev => ({ ...prev, passwordActual: e.target.value }))}
                    placeholder="Contraseña actual"
                    style={{ ...inputStyle, paddingRight: '2.3rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setVerPass(prev => ({ ...prev, actual: !prev.actual }))}
                    style={{ position: 'absolute', right: '0.65rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: '0.2rem' }}
                  >
                    {verPass.actual ? <FaEyeSlash size={14} /> : <FaEye size={14} />}
                  </button>
                </div>
              </div>

              <div>
                <label style={labelStyle}>
                  Nueva contraseña <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={verPass.nueva ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={formPass.passwordNueva}
                    onChange={(e) => setFormPass(prev => ({ ...prev, passwordNueva: e.target.value }))}
                    placeholder="Mínimo 6 caracteres"
                    style={{ ...inputStyle, paddingRight: '2.3rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setVerPass(prev => ({ ...prev, nueva: !prev.nueva }))}
                    style={{ position: 'absolute', right: '0.65rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: '0.2rem' }}
                  >
                    {verPass.nueva ? <FaEyeSlash size={14} /> : <FaEye size={14} />}
                  </button>
                </div>
              </div>

              <div>
                <label style={labelStyle}>
                  Confirmar contraseña <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={verPass.confirmar ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={formPass.confirmarPassword}
                    onChange={(e) => setFormPass(prev => ({ ...prev, confirmarPassword: e.target.value }))}
                    placeholder="Repite la contraseña"
                    style={{
                      ...inputStyle,
                      paddingRight: '2.3rem',
                      border: passwordsNoCoinciden ? '1px solid #ef4444' : passwordsCoinciden ? '1px solid #22c55e' : '1px solid #cbd5e1'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setVerPass(prev => ({ ...prev, confirmar: !prev.confirmar }))}
                    style={{ position: 'absolute', right: '0.65rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: '0.2rem' }}
                  >
                    {verPass.confirmar ? <FaEyeSlash size={14} /> : <FaEye size={14} />}
                  </button>
                </div>
                {passwordsNoCoinciden && (
                  <div style={{ marginTop: '0.28rem', fontSize: '0.75rem', color: '#dc2626' }}>
                    Las contraseñas no coinciden.
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.1rem' }}>
              <button
                type="submit"
                disabled={guardandoPass || passwordsNoCoinciden}
                style={{
                  padding: '0.56rem 1.25rem',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#1e293b',
                  color: '#ffffff',
                  fontWeight: '600',
                  fontSize: '0.86rem',
                  cursor: (guardandoPass || passwordsNoCoinciden) ? 'not-allowed' : 'pointer',
                  opacity: passwordsNoCoinciden ? 0.6 : 1
                }}
              >
                {guardandoPass ? 'Actualizando...' : 'Actualizar contraseña'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Lightbox para ver foto de perfil en tamaño grande (cierra con Esc o clic fuera) */}
      {mostrarFotoModal && fotoUrl && !fotoError && (
        <div
          onClick={() => setMostrarFotoModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.8)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1.5rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.85rem',
              maxWidth: '90vw',
              maxHeight: '90vh'
            }}
          >
            <button
              type="button"
              onClick={() => setMostrarFotoModal(false)}
              title="Cerrar (Esc)"
              aria-label="Cerrar foto de perfil"
              style={{
                position: 'absolute',
                top: '-14px',
                right: '-14px',
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                border: '2px solid rgba(255,255,255,0.25)',
                backgroundColor: '#1e293b',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: '0 6px 16px rgba(0,0,0,0.35)'
              }}
            >
              <FaTimes size={15} />
            </button>

            <img
              src={fotoUrl}
              alt={nombreMostrado}
              style={{
                maxWidth: '82vw',
                maxHeight: '76vh',
                width: 'auto',
                height: 'auto',
                borderRadius: '14px',
                objectFit: 'contain',
                backgroundColor: '#0f172a',
                boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)',
                border: '2px solid rgba(255, 255, 255, 0.15)'
              }}
            />

            <div style={{ color: '#e2e8f0', fontSize: '0.9rem', fontWeight: '600' }}>
              {nombreMostrado}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
