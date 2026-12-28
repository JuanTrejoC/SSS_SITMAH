function buildReporteFilters(query) {
  const { keyword, estado, prioridad, mes, anio, dia, fecha, semana } = query;
  const where = {};

  if (estado) where.estado = estado;
  if (prioridad) where.prioridad = prioridad;

  const diaSeleccionado = dia || fecha;
  if (diaSeleccionado) {
    const [y, m, d] = diaSeleccionado.split('-').map(Number);
    if (y && m && d) {
      // Hora central de México (UTC-6)
      const inicio = new Date(Date.UTC(y, m - 1, d, 6, 0, 0, 0));
      const fin = new Date(Date.UTC(y, m - 1, d + 1, 6, 0, 0, 0));
      where.createdAt = { gte: inicio, lt: fin };
    }
  } else if (semana) {
    const match = semana.match(/^(\d{4})-W(\d{1,2})$/);
    if (match) {
      const year = parseInt(match[1], 10);
      const week = parseInt(match[2], 10);
      // Cálculo ISO-8601 estándar con offset México UTC-6
      const jan4 = new Date(Date.UTC(year, 0, 4));
      const dayOfWeek = jan4.getUTCDay() || 7;
      const lunesSemana1 = new Date(Date.UTC(year, 0, 4 - dayOfWeek + 1));
      const inicio = new Date(lunesSemana1.getTime() + (week - 1) * 7 * 24 * 60 * 60 * 1000 + 6 * 60 * 60 * 1000);
      const fin = new Date(inicio.getTime() + 7 * 24 * 60 * 60 * 1000);
      where.createdAt = { gte: inicio, lt: fin };
    }
  } else if (mes && anio) {
    const m = Number(mes);
    const y = Number(anio);
    const inicio = new Date(Date.UTC(y, m - 1, 1, 6, 0, 0, 0));
    const fin = new Date(Date.UTC(y, m, 1, 6, 0, 0, 0));
    where.createdAt = { gte: inicio, lt: fin };
  } else if (anio) {
    const y = Number(anio);
    const inicio = new Date(Date.UTC(y, 0, 1, 6, 0, 0, 0));
    const fin = new Date(Date.UTC(y + 1, 0, 1, 6, 0, 0, 0));
    where.createdAt = {
      gte: inicio,
      lt: fin,
    };
  }

  return { keyword, where, sinFirma: query.sinFirma === 'true' || query.sinFirma === '1' };
}

function applyKeywordOficina(where, keyword, sinFirma = false) {
  const andClauses = [...(where.AND || [])];

  if (keyword) {
    andClauses.push({
      OR: [
        { solicitante: { contains: keyword } },
        { email: { contains: keyword } },
        { equipo: { contains: keyword } },
        { folio: { contains: keyword } },
        { descripcion: { contains: keyword } },
      ],
    });
  }

  if (sinFirma) {
    andClauses.push({
      OR: [
        { firmaSatisfaccion: null },
        { firmaSatisfaccion: '' },
      ],
    });
  }

  if (andClauses.length === 0) return where;

  return {
    ...where,
    AND: andClauses,
  };
}

function applyKeywordSemaforo(where, keyword) {
  if (!keyword) return where;

  return {
    ...where,
    OR: [
      { jefeTurno: { contains: keyword } },
      { folio: { contains: keyword } },
      { descripcion: { contains: keyword } },
    ],
  };
}

function parsePagination(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(5000, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

module.exports = {
  buildReporteFilters,
  applyKeywordOficina,
  applyKeywordSemaforo,
  parsePagination,
};
