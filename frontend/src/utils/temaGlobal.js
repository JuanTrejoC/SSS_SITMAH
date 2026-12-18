import { API_BASE_URL } from '../config';

export function leerTemaCacheado() {
  try {
    return (
      localStorage.getItem('sitrach_grayscale') === 'true' ||
      localStorage.getItem('sitmah_grayscale') === 'true'
    );
  } catch {
    return false;
  }
}

export function aplicarEscalaGrisesDOM(activar) {
  const valor = Boolean(activar);
  if (typeof document !== 'undefined') {
    if (valor) {
      document.documentElement.classList.add('grayscale-theme');
      document.body.classList.add('grayscale-theme');
    } else {
      document.documentElement.classList.remove('grayscale-theme');
      document.body.classList.remove('grayscale-theme');
    }
  }
  try {
    localStorage.setItem('sitrach_grayscale', String(valor));
    localStorage.setItem('sitmah_grayscale', String(valor));
  } catch {
    // ignorar errores de storage
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sitrach_theme_change', { detail: valor }));
  }
  return valor;
}

export function leerVedaElectoralCacheada() {
  try {
    return localStorage.getItem('sitrach_veda_electoral') === 'true';
  } catch {
    return false;
  }
}

export function aplicarVedaElectoralLocal(activar) {
  const valor = Boolean(activar);
  try {
    localStorage.setItem('sitrach_veda_electoral', String(valor));
  } catch {
    // ignorar errores de storage
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sitrach_veda_change', { detail: valor }));
  }
  return valor;
}

export async function sincronizarTemaGlobal() {
  try {
    const res = await fetch(`${API_BASE_URL}/api/config/tema`, { cache: 'no-store' });
    if (!res.ok) return null;
    const json = await res.json();
    if (json?.ok && json?.data) {
      if (typeof json.data.escalaGrises === 'boolean') {
        aplicarEscalaGrisesDOM(json.data.escalaGrises);
      }
      if (typeof json.data.vedaElectoral === 'boolean') {
        aplicarVedaElectoralLocal(json.data.vedaElectoral);
      }
      return json.data;
    }
  } catch {
    // mantener estado actual si no hay conexión
  }
  return null;
}

export async function guardarVedaElectoralAdmin(nuevoValor, token) {
  if (!token) return { ok: false, error: 'Sin sesión de administrador' };
  const valor = Boolean(nuevoValor);
  aplicarVedaElectoralLocal(valor);
  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/config/tema`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ vedaElectoral: valor })
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.ok) {
      const confirmado = Boolean(json.data?.vedaElectoral);
      aplicarVedaElectoralLocal(confirmado);
      return { ok: true, vedaElectoral: confirmado };
    }
    await sincronizarTemaGlobal();
    return { ok: false, error: json.error || 'No se pudo guardar el modo de veda electoral' };
  } catch (err) {
    await sincronizarTemaGlobal();
    return { ok: false, error: err.message || 'Error de conexión' };
  }
}

export async function guardarTemaGlobalAdmin(nuevoValor, token) {
  if (!token) return { ok: false, error: 'Sin sesión de administrador' };
  const valor = Boolean(nuevoValor);
  // Aplicar visualmente de inmediato al admin
  aplicarEscalaGrisesDOM(valor);
  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/config/tema`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ escalaGrises: valor })
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.ok) {
      aplicarEscalaGrisesDOM(Boolean(json.data?.escalaGrises));
      return { ok: true, escalaGrises: Boolean(json.data?.escalaGrises) };
    }
    // Revertir si el servidor rechazó el cambio
    await sincronizarTemaGlobal();
    return { ok: false, error: json.error || 'No se pudo guardar el tema global' };
  } catch (err) {
    await sincronizarTemaGlobal();
    return { ok: false, error: err.message || 'Error de conexión' };
  }
}
