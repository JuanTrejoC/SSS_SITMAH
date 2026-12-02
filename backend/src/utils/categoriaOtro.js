/**
 * Extrae el texto especificado por el usuario cuando selecciona la categoría "Otro"
 * (ej. "CATEGORÍA: Solicitud de mouse óptico para laptop. ..." -> "Solicitud de mouse óptico para laptop")
 */
function extraerEspecificacionOtro(descripcion = '', maxLen = 70) {
  const texto = String(descripcion || '').trim();
  if (!texto) return '';

  const truncar = (str) => (str.length > maxLen ? `${str.slice(0, maxLen - 1).trim()}…` : str);

  // 1. FormOficinas: "CATEGORÍA: <texto>. <resto>"
  const mCat = texto.match(/^CATEGOR[IÍ]A:\s*([^.\n\r]+)/i);
  if (mCat && mCat[1] && mCat[1].trim()) {
    return truncar(mCat[1].trim());
  }

  // 2. FormSemaforos: "TIPO DE FALLA: <texto>. <resto>"
  const mFalla = texto.match(/^TIPO DE FALLA:\s*([^.\n\r]+)/i);
  if (mFalla && mFalla[1] && mFalla[1].trim()) {
    return truncar(mFalla[1].trim());
  }

  // 3. FormInfraestructura: "[TIPO: <texto>] <resto>"
  const mTipo = texto.match(/^\[TIPO:\s*([^\]]+)\]/i);
  if (mTipo && mTipo[1] && mTipo[1].trim()) {
    return truncar(mTipo[1].trim());
  }

  // 4. Fallback: primera oración o línea de la descripción
  const primera = texto.split(/[\n\r]+/)[0].trim();
  return truncar(primera);
}

/**
 * Si la categoría es "Otro", devuelve "Otro: <especificación breve>".
 * En caso contrario devuelve el nombre de la categoría tal cual.
 */
function formatearCategoriaOtro(categoriaNombre, descripcion, fallback = '—', maxLen = 70) {
  const base = String(categoriaNombre || '').trim();
  if (!base) {
    const ext = extraerEspecificacionOtro(descripcion, maxLen);
    return ext || fallback;
  }

  if (!base.toLowerCase().includes('otro')) {
    return base;
  }

  const detalle = extraerEspecificacionOtro(descripcion, maxLen);
  return detalle ? `${base}: ${detalle}` : base;
}

module.exports = {
  extraerEspecificacionOtro,
  formatearCategoriaOtro,
};
