const prisma = require('../config/db');
const { formatearCategoriaOtro } = require('../utils/categoriaOtro');
const { formatearNombrePorApellido } = require('../utils/formatoNombre');

function esReporteInfraestructura(r) {
  const folio = (r.folio || '').toUpperCase();
  const cat = (r.categoria?.nombre || '').toLowerCase();
  return folio.startsWith('RI') || cat.includes('infraestructura');
}

function construirRangoFechas(filtroTiempo, opciones = {}) {
  const ahora = new Date();
  const { dia, semana, mes, anio } = opciones;
  const OFFSET_MX_MS = 6 * 3600000; // UTC-6 México Centro

  if (filtroTiempo === 'dia') {
    let y = ahora.getFullYear();
    let m = ahora.getMonth() + 1;
    let d = ahora.getDate();

    if (dia && /^\d{4}-\d{2}-\d{2}$/.test(dia)) {
      const partes = dia.split('-').map(Number);
      y = partes[0];
      m = partes[1];
      d = partes[2];
    }

    const inicio = new Date(Date.UTC(y, m - 1, d, 6, 0, 0, 0));
    const fin = new Date(Date.UTC(y, m - 1, d + 1, 6, 0, 0, 0));
    const prevInicio = new Date(Date.UTC(y, m - 1, d - 1, 6, 0, 0, 0));
    return {
      actual: { gte: inicio, lt: fin },
      anterior: { gte: prevInicio, lt: inicio },
      etiquetaAnterior: 'vs día ant.'
    };
  }

  if (filtroTiempo === 'semana') {
    let inicio;
    if (semana && /^\d{4}-W\d{1,2}$/.test(semana)) {
      const match = semana.match(/^(\d{4})-W(\d{1,2})$/);
      const year = parseInt(match[1], 10);
      const week = parseInt(match[2], 10);
      const jan4 = new Date(Date.UTC(year, 0, 4));
      const dayOfWeek = jan4.getUTCDay() || 7;
      const lunesSemana1 = new Date(Date.UTC(year, 0, 4 - dayOfWeek + 1));
      inicio = new Date(lunesSemana1.getTime() + (week - 1) * 7 * 24 * 3600000 + OFFSET_MX_MS);
    } else {
      const local = new Date(ahora);
      const day = local.getDay() || 7;
      local.setDate(local.getDate() - (day - 1));
      inicio = new Date(Date.UTC(local.getFullYear(), local.getMonth(), local.getDate(), 6, 0, 0, 0));
    }

    const fin = new Date(inicio.getTime() + 7 * 24 * 3600000);
    const prevInicio = new Date(inicio.getTime() - 7 * 24 * 3600000);
    return {
      actual: { gte: inicio, lt: fin },
      anterior: { gte: prevInicio, lt: inicio },
      etiquetaAnterior: 'vs semana ant.'
    };
  }

  if (filtroTiempo === 'mes') {
    const y = Number(anio) || ahora.getFullYear();
    const m = Number(mes) || (ahora.getMonth() + 1);
    const inicio = new Date(Date.UTC(y, m - 1, 1, 6, 0, 0, 0));
    const fin = new Date(Date.UTC(y, m, 1, 6, 0, 0, 0));
    const prevInicio = new Date(Date.UTC(y, m - 2, 1, 6, 0, 0, 0));
    return {
      actual: { gte: inicio, lt: fin },
      anterior: { gte: prevInicio, lt: inicio },
      etiquetaAnterior: 'vs mes ant.'
    };
  }

  if (filtroTiempo === 'año') {
    const y = Number(anio) || ahora.getFullYear();
    const inicio = new Date(Date.UTC(y, 0, 1, 6, 0, 0, 0));
    const fin = new Date(Date.UTC(y + 1, 0, 1, 6, 0, 0, 0));
    const prevInicio = new Date(Date.UTC(y - 1, 0, 1, 6, 0, 0, 0));
    return {
      actual: { gte: inicio, lt: fin },
      anterior: { gte: prevInicio, lt: inicio },
      etiquetaAnterior: 'vs año ant.'
    };
  }

  return { actual: null, anterior: null, etiquetaAnterior: null };
}

const MX_OFFSET_MS = 6 * 3600000; // Hora fija Centro de México / Hidalgo (UTC-6)
const DAY_MS = 86400000;
const HORA_MS = 3600000;
const JORNADA_INICIO_H = 9;  // 09:00 AM
const JORNADA_FIN_H = 17;    // 05:00 PM (8 horas hábiles/día)
const SLA_TECNOLOGICOS_HRS = 16; // 2 días laborales (2 x 8h)
const SLA_CORRIDO_HRS = 48;

function calcularMsHabilesOficina(inicio, fin) {
  const iniMs = new Date(inicio).getTime();
  const finMs = new Date(fin).getTime();
  if (isNaN(iniMs) || isNaN(finMs) || finMs <= iniMs) return 0;

  const iniLocal = iniMs - MX_OFFSET_MS;
  const finLocal = finMs - MX_OFFSET_MS;

  const dIni = new Date(iniLocal);
  const dFin = new Date(finLocal);
  const startDay = Date.UTC(dIni.getUTCFullYear(), dIni.getUTCMonth(), dIni.getUTCDate());
  const endDay = Date.UTC(dFin.getUTCFullYear(), dFin.getUTCMonth(), dFin.getUTCDate());

  let totalMs = 0;
  for (let dia = startDay; dia <= endDay; dia += DAY_MS) {
    const dow = new Date(dia).getUTCDay();
    if (dow === 0 || dow === 6) continue; // Excluir domingo (0) y sábado (6)
    const ventanaIni = dia + JORNADA_INICIO_H * HORA_MS;
    const ventanaFin = dia + JORNADA_FIN_H * HORA_MS;
    const desde = Math.max(iniLocal, ventanaIni);
    const hasta = Math.min(finLocal, ventanaFin);
    if (hasta > desde) {
      totalMs += hasta - desde;
    }
  }
  return totalMs;
}

function calcularDuracionMs(inicio, fin, esTecnologico) {
  if (esTecnologico) {
    return calcularMsHabilesOficina(inicio, fin);
  }
  const iniMs = new Date(inicio).getTime();
  const finMs = new Date(fin).getTime();
  if (isNaN(iniMs) || isNaN(finMs) || finMs <= iniMs) return 0;
  return finMs - iniMs;
}

function calcularMediana(valores) {
  if (!Array.isArray(valores) || valores.length === 0) return 0;
  const sorted = [...valores].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function calcularMetricasBase(lista) {
  const total = lista.length;
  const resueltos = lista.filter(r => r.estado === 'resuelto').length;
  const tasa = total > 0 ? Math.round((resueltos / total) * 1000) / 10 : 0;

  const duracionesResMs = [];
  let conFirma = 0;

  lista.forEach(r => {
    if (r.estado === 'resuelto') {
      if (r.tieneFirma) conFirma++;
      if (r.fechaResolucion) {
        const diff = calcularDuracionMs(r.fecha, r.fechaResolucion, Boolean(r.esTecnologico));
        duracionesResMs.push(diff);
      }
    }
  });

  const mttrHoras = duracionesResMs.length > 0
    ? Math.round((calcularMediana(duracionesResMs) / HORA_MS) * 10) / 10
    : 0;
  const pctFirma = resueltos > 0 ? Math.round((conFirma / resueltos) * 100) : 0;

  return { total, resueltos, tasa, mttrHoras, pctFirma };
}

async function obtenerEstadisticas(filtroTiempo = 'todo', modulo = 'todos', rangoOpciones = {}) {
  const moduloNormalizado = ['todos', 'oficina', 'semaforo', 'infraestructura'].includes(modulo)
    ? modulo
    : 'todos';

  const ahora = new Date();
  const { actual: rangoActual, anterior: rangoAnterior, etiquetaAnterior } = construirRangoFechas(
    filtroTiempo,
    rangoOpciones
  );

  const whereOficina = rangoActual ? { createdAt: rangoActual } : {};
  const whereSemaforo = rangoActual ? { createdAt: rangoActual } : {};

  const whereOficinaPrev = rangoAnterior ? { createdAt: rangoAnterior } : null;
  const whereSemaforoPrev = rangoAnterior ? { createdAt: rangoAnterior } : null;

  const [
    reportesOficinaList,
    reportesSemaforoList,
    historialList,
    equiposTecnologicosTotal,
    equiposTecnologicosActivos,
    controladoresSemaforoTotal,
    existenciasList,
    mobiliarioTotal,
    resguardosList,
    piezasOficinaList,
    piezasSemaforoCount,
    reemplazosEquipoList,
    prevOficinaList,
    prevSemaforoList
  ] = await Promise.all([
    prisma.reporteOficina.findMany({
      where: whereOficina,
      include: {
        categoria: true,
        cargo: true,
        area: true,
        sede: true,
        atendidoPor: { select: { id: true, nombre: true, username: true, rol: true } }
      }
    }),
    prisma.reporteSemaforo.findMany({
      where: whereSemaforo,
      include: {
        tipoFalla: true,
        crucero: true,
        estacion: true,
        atendidoPor: { select: { id: true, nombre: true, username: true, rol: true } }
      }
    }),
    prisma.historialReporte.findMany({
      orderBy: { fecha: 'asc' },
      select: { reporteId: true, tipoReporte: true, estadoNuevo: true, fecha: true }
    }),
    prisma.equipoTecnologico.count(),
    prisma.equipoTecnologico.count({ where: { estatus: 'Activo' } }),
    prisma.controladorSemaforo.count(),
    prisma.existenciaComponente.findMany({ select: { cantidad: true, tipoInventario: true } }),
    prisma.inventarioMobiliario.count(),
    prisma.resguardo.findMany({ select: { estado: true, archivoFirmado: true, tipoInventario: true } }),
    prisma.reporteOficinaPieza.findMany({
      where: rangoActual ? { createdAt: rangoActual } : {},
      select: { reporteOficinaId: true }
    }),
    prisma.reporteSemaforoPieza.count({ where: rangoActual ? { createdAt: rangoActual } : {} }),
    prisma.reporteOficinaEquipo.findMany({
      where: rangoActual ? { createdAt: rangoActual } : {},
      select: { reporteOficinaId: true }
    }),
    whereOficinaPrev
      ? prisma.reporteOficina.findMany({
          where: whereOficinaPrev,
          include: { categoria: true }
        })
      : Promise.resolve([]),
    whereSemaforoPrev
      ? prisma.reporteSemaforo.findMany({
          where: whereSemaforoPrev
        })
      : Promise.resolve([])
  ]);

  // Separar Oficina (Tecnológicos) vs Infraestructura
  const soloTecnologicos = [];
  const soloInfraestructura = [];
  const idsInfra = new Set();

  reportesOficinaList.forEach(r => {
    if (esReporteInfraestructura(r)) {
      soloInfraestructura.push(r);
      idsInfra.add(r.id);
    } else {
      soloTecnologicos.push(r);
    }
  });

  const contarEstados = (arr) => ({
    total: arr.length,
    abierto: arr.filter(r => r.estado === 'abierto').length,
    en_proceso: arr.filter(r => r.estado === 'en_proceso').length,
    resuelto: arr.filter(r => r.estado === 'resuelto').length
  });

  const statsTec = contarEstados(soloTecnologicos);
  const statsInfra = contarEstados(soloInfraestructura);
  const statsSem = contarEstados(reportesSemaforoList);

  const obtenerNombreTecnico = (r) => {
    const manual = String(r.tecnicoAtendio || '').trim();
    if (manual) return formatearNombrePorApellido(manual);
    const usuario = String(r.atendidoPor?.nombre || r.atendidoPor?.username || '').trim();
    return usuario ? formatearNombrePorApellido(usuario) : null;
  };

  const mapTec = soloTecnologicos.map(r => ({
    id: r.id,
    tipo: 'Oficina',
    tipoEtiqueta: 'Tecnológicos',
    folio: r.folio || `RT-${r.id}`,
    solicitante: r.solicitante ? formatearNombrePorApellido(r.solicitante) : '',
    categoria: r.categoria?.nombre || 'Soporte General',
    categoriaDetalle: formatearCategoriaOtro(r.categoria?.nombre, r.descripcion, 'Soporte General', 65),
    descripcion: r.descripcion || '',
    cargo: r.cargo?.nombre || 'No especificado',
    sede: r.sede?.nombre || 'N/A',
    area: r.area?.nombre || 'N/A',
    equipo: r.equipo || null,
    numeroSerie: r.numeroSerie || null,
    prioridad: r.prioridad || 'media',
    estado: r.estado,
    fecha: r.createdAt,
    updatedAt: r.updatedAt,
    fechaResolucion: r.fechaResolucion,
    tieneFirma: Boolean(r.firmaSatisfaccion),
    tecnicoNombre: obtenerNombreTecnico(r)
  }));

  const mapInfra = soloInfraestructura.map(r => ({
    id: r.id,
    tipo: 'Infraestructura',
    tipoEtiqueta: 'Infraestructura',
    folio: r.folio || `RI-${r.id}`,
    solicitante: r.solicitante ? formatearNombrePorApellido(r.solicitante) : '',
    categoria: r.categoria?.nombre || 'Infraestructura',
    categoriaDetalle: formatearCategoriaOtro(r.categoria?.nombre, r.descripcion, 'Infraestructura', 65),
    descripcion: r.descripcion || '',
    cargo: r.cargo?.nombre || 'No especificado',
    sede: r.sede?.nombre || 'N/A',
    area: r.area?.nombre || 'N/A',
    equipo: r.equipo || null,
    numeroSerie: r.numeroSerie || null,
    prioridad: r.prioridad || 'media',
    estado: r.estado,
    fecha: r.createdAt,
    updatedAt: r.updatedAt,
    fechaResolucion: r.fechaResolucion,
    tieneFirma: Boolean(r.firmaSatisfaccion),
    tecnicoNombre: obtenerNombreTecnico(r)
  }));

  const mapSem = reportesSemaforoList.map(r => ({
    id: r.id,
    tipo: 'Semáforo',
    tipoEtiqueta: 'Semáforos',
    folio: r.folio || `RS-${r.id}`,
    solicitante: r.jefeTurno ? formatearNombrePorApellido(r.jefeTurno) : '',
    notas: r.descripcion,
    descripcion: r.descripcion || '',
    crucero: r.crucero?.nombre || 'N/A',
    estacion: r.estacion?.nombre || 'N/A',
    tipoFalla: r.tipoFalla?.nombre || 'Falla Vial',
    categoria: r.tipoFalla?.nombre || 'Falla Vial',
    categoriaDetalle: formatearCategoriaOtro(r.tipoFalla?.nombre, r.descripcion, 'Falla Vial', 65),
    prioridad: r.prioridad || 'alta',
    estado: r.estado,
    fecha: r.createdAt,
    updatedAt: r.updatedAt,
    fechaResolucion: r.fechaResolucion,
    horaDano: r.horaDano,
    tieneFirma: Boolean(r.firmaSatisfaccion),
    tecnicoNombre: obtenerNombreTecnico(r)
  }));

  let reportesActivos = [];
  if (moduloNormalizado === 'oficina') {
    reportesActivos = mapTec;
  } else if (moduloNormalizado === 'semaforo') {
    reportesActivos = mapSem;
  } else if (moduloNormalizado === 'infraestructura') {
    reportesActivos = mapInfra;
  } else {
    reportesActivos = [...mapTec, ...mapInfra, ...mapSem];
  }
  reportesActivos.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

  const totalActivo = reportesActivos.length;
  const abiertosActivo = reportesActivos.filter(r => r.estado === 'abierto').length;
  const enProcesoActivo = reportesActivos.filter(r => r.estado === 'en_proceso').length;
  const resueltosActivo = reportesActivos.filter(r => r.estado === 'resuelto').length;

  const tasaResolucion = totalActivo > 0
    ? Math.round((resueltosActivo / totalActivo) * 1000) / 10
    : 0;

  // Tiempo de resolución (Mediana) y Cumplimiento de tiempo:
  // - Tecnológicos (Oficina): horas hábiles L-V 09:00-17:00, meta <= 16 hrs hábiles (2 días laborales)
  // - Semáforos e Infraestructura: horas corridas 24/7, meta <= 48 hrs
  const SLA_TEC_MS = SLA_TECNOLOGICOS_HRS * HORA_MS;
  const SLA_CORRIDO_MS = SLA_CORRIDO_HRS * HORA_MS;
  const duracionesResolucionMs = [];
  let slaDentro = 0;
  let slaFuera = 0;
  let resueltosConFirma = 0;
  const fueraDeTiempoLista = [];

  reportesActivos.forEach(r => {
    r.tiempoResolucionHoras = null;
    r.fueraDeTiempo = false;
    const esTec = r.tipo === 'Oficina';
    const limiteSlaMs = esTec ? SLA_TEC_MS : SLA_CORRIDO_MS;
    if (r.estado === 'resuelto') {
      if (r.tieneFirma) resueltosConFirma++;
      const fechaCierre = r.fechaResolucion || r.updatedAt;
      if (fechaCierre) {
        const diff = calcularDuracionMs(r.fecha, fechaCierre, esTec);
        const horas = Math.round((diff / HORA_MS) * 10) / 10;
        r.tiempoResolucionHoras = horas;
        if (r.fechaResolucion) {
          duracionesResolucionMs.push(diff);
        }
        if (diff <= limiteSlaMs) {
          slaDentro++;
        } else {
          slaFuera++;
          r.fueraDeTiempo = true;
          fueraDeTiempoLista.push({
            id: r.id,
            folio: r.folio,
            tipo: r.tipoEtiqueta || r.tipo,
            solicitante: r.solicitante || '—',
            ubicacion: r.tipo === 'Semáforo' ? (r.crucero || '—') : `${r.area || '—'} / ${r.sede || '—'}`,
            categoria: r.categoria || '—',
            horas,
            esHabil: esTec,
            fecha: r.fecha,
            fechaResolucion: fechaCierre
          });
        }
      }
    }
  });

  fueraDeTiempoLista.sort((a, b) => b.horas - a.horas);

  const MINUTO_MS = 60000;
  const medianaResolucionMs = duracionesResolucionMs.length > 0
    ? calcularMediana(duracionesResolucionMs)
    : 0;
  const tiempoPromedioHoras = medianaResolucionMs > 0
    ? Math.round((medianaResolucionMs / HORA_MS) * 10) / 10
    : 0;
  const tiempoPromedioMin = medianaResolucionMs > 0
    ? Math.max(1, Math.round(medianaResolucionMs / MINUTO_MS))
    : 0;

  const totalEvaluadosSla = slaDentro + slaFuera;
  const cumplimientoSla = totalEvaluadosSla > 0
    ? Math.round((slaDentro / totalEvaluadosSla) * 1000) / 10
    : 0;

  // Primera Respuesta (Mediana, coherente con horas hábiles en Tecnológicos y 24/7 en Semáforos/Infra)
  const primerEventoMap = new Map();
  historialList.forEach(h => {
    const key = `${h.tipoReporte}-${h.reporteId}`;
    if (!primerEventoMap.has(key) && (h.estadoNuevo === 'en_proceso' || h.estadoNuevo === 'resuelto')) {
      primerEventoMap.set(key, h.fecha);
    }
  });

  const duracionesPrimeraRespMs = [];

  reportesActivos.forEach(r => {
    if (r.estado === 'abierto') return;
    const esTec = r.tipo === 'Oficina';
    const tipoKey = r.tipo === 'Semáforo' ? 'semaforo' : 'oficina';
    const key = `${tipoKey}-${r.id}`;
    const primeraFecha = primerEventoMap.get(key);
    const resDiff = r.fechaResolucion ? calcularDuracionMs(r.fecha, r.fechaResolucion, esTec) : 0;

    if (primeraFecha) {
      let diff = calcularDuracionMs(r.fecha, primeraFecha, esTec);
      // Si el primer cambio de estado fue instantáneo (< 1 min al capturar) pero el reporte tiene resolución real >= 1 min,
      // usar el tiempo real para no distorsionar la métrica a 0 min.
      if (diff < MINUTO_MS && resDiff >= MINUTO_MS) {
        diff = resDiff;
      } else if (resDiff > 0) {
        diff = Math.min(diff, resDiff);
      }
      duracionesPrimeraRespMs.push(diff);
    } else if (r.estado === 'resuelto' && r.fechaResolucion) {
      duracionesPrimeraRespMs.push(resDiff);
    }
  });

  const medianaPrimeraRespMs = duracionesPrimeraRespMs.length > 0
    ? calcularMediana(duracionesPrimeraRespMs)
    : 0;
  let primeraRespuestaMin = medianaPrimeraRespMs > 0
    ? Math.max(1, Math.round(medianaPrimeraRespMs / MINUTO_MS))
    : 0;

  // Garantizar coherencia visual/matemática cuando ambos existen
  if (tiempoPromedioMin > 0 && primeraRespuestaMin > tiempoPromedioMin) {
    primeraRespuestaMin = tiempoPromedioMin;
  }

  // Comparativa contra periodo anterior
  let comparativa = { tieneComparativa: false, etiquetaAnterior: null };
  if (rangoAnterior) {
    const prevTec = prevOficinaList.filter(r => !esReporteInfraestructura(r)).map(r => ({
      estado: r.estado,
      fecha: r.createdAt,
      fechaResolucion: r.fechaResolucion,
      tieneFirma: Boolean(r.firmaSatisfaccion),
      esTecnologico: true
    }));
    const prevInfra = prevOficinaList.filter(r => esReporteInfraestructura(r)).map(r => ({
      estado: r.estado,
      fecha: r.createdAt,
      fechaResolucion: r.fechaResolucion,
      tieneFirma: Boolean(r.firmaSatisfaccion),
      esTecnologico: false
    }));
    const prevSem = prevSemaforoList.map(r => ({
      estado: r.estado,
      fecha: r.createdAt,
      fechaResolucion: r.fechaResolucion,
      tieneFirma: Boolean(r.firmaSatisfaccion),
      esTecnologico: false
    }));

    const prevActivos = moduloNormalizado === 'oficina'
      ? prevTec
      : moduloNormalizado === 'semaforo'
        ? prevSem
        : moduloNormalizado === 'infraestructura'
          ? prevInfra
          : [...prevTec, ...prevInfra, ...prevSem];

    const mPrev = calcularMetricasBase(prevActivos);
    const pctFirmaActual = resueltosActivo > 0 ? Math.round((resueltosConFirma / resueltosActivo) * 100) : 0;

    const diffTotal = totalActivo - mPrev.total;
    const pctTotal = mPrev.total > 0
      ? Math.round((diffTotal / mPrev.total) * 100)
      : (totalActivo > 0 ? 100 : 0);

    comparativa = {
      tieneComparativa: true,
      etiquetaAnterior,
      anteriorTotal: mPrev.total,
      deltaTotal: diffTotal,
      deltaTotalPct: pctTotal,
      deltaTasa: Math.round((tasaResolucion - mPrev.tasa) * 10) / 10,
      deltaMttr: Math.round((tiempoPromedioHoras - mPrev.mttrHoras) * 10) / 10,
      deltaFirma: pctFirmaActual - mPrev.pctFirma
    };
  }

  // Alertas de reportes rezagados pendientes sin atender ('en_proceso' ya fue atendido y solo espera firma)
  // Tecnológicos: > 16 hrs hábiles (2 días laborales); Semáforos/Infraestructura: > 48 hrs corridas
  const rezagadosLista = reportesActivos
    .filter(r => r.estado === 'abierto')
    .map(r => {
      const esTec = r.tipo === 'Oficina';
      const diffMs = calcularDuracionMs(r.fecha, ahora, esTec);
      const horasAbierto = Math.max(0, Math.round(diffMs / HORA_MS));
      const limiteHoras = esTec ? SLA_TECNOLOGICOS_HRS : SLA_CORRIDO_HRS;
      return {
        id: r.id,
        folio: r.folio,
        tipo: r.tipo,
        tipoEtiqueta: r.tipoEtiqueta,
        ubicacion: r.tipo === 'Semáforo' ? (r.crucero || r.estacion) : `${r.area} · ${r.sede}`,
        categoria: r.categoria,
        prioridad: r.prioridad,
        estado: r.estado,
        esHabil: esTec,
        limiteHoras,
        horasAbierto,
        diasAbierto: esTec ? Math.floor(horasAbierto / 8) : Math.floor(horasAbierto / 24)
      };
    })
    .filter(r => r.horasAbierto > r.limiteHoras)
    .sort((a, b) => b.horasAbierto - a.horasAbierto);

  // Indicador de Reincidencias (equipos o cruceros con >= 2 reportes)
  const mapaReincidencia = new Map();
  reportesActivos.forEach(r => {
    if (r.tipo === 'Semáforo') {
      const crucero = (r.crucero || '').trim();
      if (!crucero || crucero === 'N/A') return;
      const key = `SEM:${crucero.toLowerCase()}`;
      const curr = mapaReincidencia.get(key) || {
        nombre: crucero,
        tipo: 'Crucero semafórico',
        cantidad: 0,
        ultimaFecha: r.fecha,
        fallas: new Set()
      };
      curr.cantidad++;
      if (new Date(r.fecha) > new Date(curr.ultimaFecha)) curr.ultimaFecha = r.fecha;
      if (r.tipoFalla) curr.fallas.add(r.tipoFalla);
      mapaReincidencia.set(key, curr);
    } else {
      const serie = (r.numeroSerie || '').trim();
      const equipo = (r.equipo || '').trim();
      const identificador = serie || equipo;
      if (!identificador || identificador.toLowerCase() === 'n/a') return;
      const key = `EQ:${identificador.toLowerCase()}`;
      const curr = mapaReincidencia.get(key) || {
        nombre: equipo && serie ? `${equipo} (${serie})` : identificador,
        tipo: r.tipo === 'Infraestructura' ? 'Infraestructura' : 'Equipo tecnológico',
        cantidad: 0,
        ultimaFecha: r.fecha,
        fallas: new Set()
      };
      curr.cantidad++;
      if (new Date(r.fecha) > new Date(curr.ultimaFecha)) curr.ultimaFecha = r.fecha;
      if (r.categoria) curr.fallas.add(r.categoria);
      mapaReincidencia.set(key, curr);
    }
  });

  const reincidencias = Array.from(mapaReincidencia.values())
    .filter(item => item.cantidad >= 2)
    .sort((a, b) => b.cantidad - a.cantidad)
    .slice(0, 6)
    .map(item => ({
      nombre: item.nombre,
      tipo: item.tipo,
      cantidad: item.cantidad,
      ultimaFecha: item.ultimaFecha,
      detalle: Array.from(item.fallas).slice(0, 2).join(', ')
    }));

  // Piezas y reemplazos filtrados por módulo
  const piezasSoloTec = piezasOficinaList.filter(p => !idsInfra.has(p.reporteOficinaId)).length;
  const piezasSoloInfra = piezasOficinaList.filter(p => idsInfra.has(p.reporteOficinaId)).length;
  const reemplazosSoloTec = reemplazosEquipoList.filter(e => !idsInfra.has(e.reporteOficinaId)).length;
  const reemplazosSoloInfra = reemplazosEquipoList.filter(e => idsInfra.has(e.reporteOficinaId)).length;

  let refaccionesUtilizadas = piezasSoloTec + piezasSoloInfra + piezasSemaforoCount;
  let reemplazosEquipo = reemplazosSoloTec + reemplazosSoloInfra;
  if (moduloNormalizado === 'oficina') {
    refaccionesUtilizadas = piezasSoloTec;
    reemplazosEquipo = reemplazosSoloTec;
  } else if (moduloNormalizado === 'semaforo') {
    refaccionesUtilizadas = piezasSemaforoCount;
    reemplazosEquipo = 0;
  } else if (moduloNormalizado === 'infraestructura') {
    refaccionesUtilizadas = piezasSoloInfra;
    reemplazosEquipo = reemplazosSoloInfra;
  }

  // Prioridades del módulo activo
  const prioridades = ['alta', 'media', 'baja'];
  const estados = ['resuelto', 'en_proceso', 'abierto'];
  const porPrioridad = {
    alta: reportesActivos.filter(r => r.prioridad === 'alta').length,
    media: reportesActivos.filter(r => r.prioridad === 'media').length,
    baja: reportesActivos.filter(r => r.prioridad === 'baja').length
  };

  // Flujo Sankey contextual según el módulo elegido
  let etiquetaColumnaOrigen = 'Módulo';
  let getGrupoOrigen = (r) => r.tipoEtiqueta;

  if (moduloNormalizado === 'oficina') {
    etiquetaColumnaOrigen = 'Categoría';
    getGrupoOrigen = (r) => r.categoria || 'General';
  } else if (moduloNormalizado === 'semaforo') {
    etiquetaColumnaOrigen = 'Tipo de falla';
    getGrupoOrigen = (r) => r.tipoFalla || 'Falla Vial';
  } else if (moduloNormalizado === 'infraestructura') {
    etiquetaColumnaOrigen = 'Sede';
    getGrupoOrigen = (r) => r.sede || 'General';
  }

  const conteoOrigenes = {};
  reportesActivos.forEach(r => {
    const g = getGrupoOrigen(r);
    conteoOrigenes[g] = (conteoOrigenes[g] || 0) + 1;
  });

  const origenesOrdenados = Object.entries(conteoOrigenes).sort((a, b) => b[1] - a[1]);
  const topOrigenesNombres = new Set(origenesOrdenados.slice(0, 4).map(([k]) => k));
  const agruparOrigenFinal = (r) => {
    const g = getGrupoOrigen(r);
    if (moduloNormalizado === 'todos' || origenesOrdenados.length <= 4) return g;
    return topOrigenesNombres.has(g) ? g : 'Otros';
  };

  const origenesMap = {};
  reportesActivos.forEach(r => {
    const key = agruparOrigenFinal(r);
    origenesMap[key] = (origenesMap[key] || 0) + 1;
  });

  const origenesNodos = Object.entries(origenesMap)
    .sort((a, b) => b[1] - a[1])
    .map(([id, value]) => ({ id, value }));

  const linksOrigenPrioridad = [];
  origenesNodos.forEach(({ id: orig }) => {
    prioridades.forEach(prio => {
      const count = reportesActivos.filter(r => agruparOrigenFinal(r) === orig && r.prioridad === prio).length;
      if (count > 0) linksOrigenPrioridad.push({ from: orig, to: prio, value: count });
    });
  });

  const linksPrioridadEstado = [];
  prioridades.forEach(prio => {
    estados.forEach(est => {
      const count = reportesActivos.filter(r => r.prioridad === prio && r.estado === est).length;
      if (count > 0) linksPrioridadEstado.push({ from: prio, to: est, value: count });
    });
  });

  // Top 5 Incidencias del módulo activo
  const conteoIncidencias = {};
  reportesActivos.forEach(r => {
    const key = r.categoria || 'Sin Clasificar';
    if (!conteoIncidencias[key]) {
      conteoIncidencias[key] = { nombre: key, cantidad: 0, origen: r.tipoEtiqueta };
    }
    conteoIncidencias[key].cantidad++;
  });
  const topIncidencias = Object.values(conteoIncidencias)
    .sort((a, b) => b.cantidad - a.cantidad)
    .slice(0, 5)
    .map(item => ({
      ...item,
      porcentaje: totalActivo > 0 ? Math.round((item.cantidad / totalActivo) * 100) : 0
    }));

  // Top Áreas, Top Sedes y Top Cruceros
  const baseOficinaInfra = moduloNormalizado === 'oficina'
    ? soloTecnologicos
    : moduloNormalizado === 'infraestructura'
      ? soloInfraestructura
      : [...soloTecnologicos, ...soloInfraestructura];

  const conteoAreas = {};
  const conteoSedes = {};
  baseOficinaInfra.forEach(r => {
    const area = r.area?.nombre || 'Dirección General';
    const sede = r.sede?.nombre || 'Instalación General';
    conteoAreas[area] = (conteoAreas[area] || 0) + 1;
    conteoSedes[sede] = (conteoSedes[sede] || 0) + 1;
  });

  const topAreas = Object.entries(conteoAreas)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([nombre, cantidad]) => ({ nombre, cantidad }));

  const topSedes = Object.entries(conteoSedes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([nombre, cantidad]) => ({ nombre, cantidad }));

  const conteoCruceros = {};
  reportesSemaforoList.forEach(r => {
    const nombre = r.crucero?.nombre || 'Vía Pública';
    conteoCruceros[nombre] = (conteoCruceros[nombre] || 0) + 1;
  });
  const topCruceros = Object.entries(conteoCruceros)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([nombre, cantidad]) => ({ nombre, cantidad }));

  // Tendencia últimos 6 meses del módulo activo
  const mesesCortos = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const tendenciaMensual = [];
  for (let i = 5; i >= 0; i--) {
    const ref = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1);
    const y = ref.getFullYear();
    const m = ref.getMonth();
    const delMes = reportesActivos.filter(r => {
      const d = new Date(r.fecha);
      return d.getFullYear() === y && d.getMonth() === m;
    });
    tendenciaMensual.push({
      label: mesesCortos[m],
      recibidos: delMes.length,
      resueltos: delMes.filter(r => r.estado === 'resuelto').length
    });
  }

  // Resumen de Inventarios y Resguardos
  const totalUnidadesExistencias = existenciasList.reduce((acc, e) => acc + (e.cantidad || 0), 0);
  const existenciasBajoStock = existenciasList.filter(e => (e.cantidad || 0) <= 3).length;
  const resguardosActivos = resguardosList.filter(r => (r.estado || '').toLowerCase() === 'activo').length;
  const resguardosFirmados = resguardosList.filter(r => Boolean(r.archivoFirmado)).length;

  // Atención por técnico (solo personal con al menos 1 reporte atendido/resuelto en el periodo)
  const tecnicosMap = new Map();
  reportesActivos.forEach(r => {
    if (r.estado !== 'resuelto' && r.estado !== 'en_proceso') return;
    if (!r.tecnicoNombre) return;
    const clave = r.tecnicoNombre
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clave) return;

    if (!tecnicosMap.has(clave)) {
      tecnicosMap.set(clave, {
        clave,
        nombre: r.tecnicoNombre,
        atendidos: 0,
        resueltos: 0,
        enProceso: 0,
        sumaHoras: 0,
        conHoras: 0,
        porModulo: { oficina: 0, semaforo: 0, infraestructura: 0 }
      });
    }
    const entry = tecnicosMap.get(clave);
    entry.atendidos += 1;
    if (r.estado === 'resuelto') {
      entry.resueltos += 1;
      if (r.tiempoResolucionHoras !== null && r.tiempoResolucionHoras !== undefined) {
        entry.sumaHoras += r.tiempoResolucionHoras;
        entry.conHoras += 1;
      }
    } else {
      entry.enProceso += 1;
    }
    if (r.tipo === 'Oficina') entry.porModulo.oficina += 1;
    else if (r.tipo === 'Semáforo') entry.porModulo.semaforo += 1;
    else if (r.tipo === 'Infraestructura') entry.porModulo.infraestructura += 1;
  });

  const totalAtendidosTecnicos = Array.from(tecnicosMap.values()).reduce((s, t) => s + t.atendidos, 0);
  const tecnicos = Array.from(tecnicosMap.values())
    .map(t => ({
      nombre: t.nombre,
      atendidos: t.atendidos,
      resueltos: t.resueltos,
      enProceso: t.enProceso,
      tasaCierre: t.atendidos > 0 ? Math.round((t.resueltos / t.atendidos) * 100) : 0,
      participacion: totalAtendidosTecnicos > 0 ? Math.round((t.atendidos / totalAtendidosTecnicos) * 100) : 0,
      tiempoPromedioHoras: t.conHoras > 0 ? Math.round((t.sumaHoras / t.conHoras) * 10) / 10 : null,
      porModulo: t.porModulo
    }))
    .sort((a, b) => b.atendidos - a.atendidos || b.resueltos - a.resueltos || a.nombre.localeCompare(b.nombre));

  return {
    modulo: moduloNormalizado,
    totales: {
      total: totalActivo,
      abiertos: abiertosActivo,
      en_proceso: enProcesoActivo,
      resueltos: resueltosActivo,
    },
    totalesGenerales: {
      todos: statsTec.total + statsSem.total + statsInfra.total,
      oficina: statsTec.total,
      semaforo: statsSem.total,
      infraestructura: statsInfra.total
    },
    tiempo_promedio_horas: tiempoPromedioHoras,
    por_mes: tendenciaMensual,
    distribucion: {
      por_tipo: {
        oficina: statsTec.total,
        semaforo: statsSem.total,
        infraestructura: statsInfra.total
      },
      por_estado: {
        abierto: abiertosActivo,
        en_proceso: enProcesoActivo,
        resuelto: resueltosActivo,
      },
      por_prioridad: porPrioridad
    },
    oficina: statsTec,
    infraestructura: statsInfra,
    semaforo: statsSem,
    kpis: {
      tasaResolucion,
      mttrHoras: tiempoPromedioHoras,
      mttrMin: tiempoPromedioMin,
      primeraRespuestaMin,
      cumplimientoSla,
      slaDentro,
      slaFuera,
      slaMetaHoras: moduloNormalizado === 'oficina' ? SLA_TECNOLOGICOS_HRS : SLA_CORRIDO_HRS,
      slaEsHabil: moduloNormalizado === 'oficina',
      resueltosConFirma,
      porcentajeFirma: resueltosActivo > 0 ? Math.round((resueltosConFirma / resueltosActivo) * 100) : 0,
      refaccionesUtilizadas,
      reemplazosEquipo
    },
    comparativa,
    rezagados: {
      total: rezagadosLista.length,
      lista: rezagadosLista.slice(0, 6)
    },
    fueraDeTiempoLista,
    reincidencias,
    flujoSankey: {
      etiquetaColumnaOrigen,
      origenes: origenesNodos,
      prioridades: [
        { id: 'alta', label: 'Alta', value: porPrioridad.alta },
        { id: 'media', label: 'Media', value: porPrioridad.media },
        { id: 'baja', label: 'Baja', value: porPrioridad.baja }
      ],
      estados: [
        { id: 'resuelto', label: 'Resueltos', value: resueltosActivo },
        { id: 'en_proceso', label: 'En Proceso', value: enProcesoActivo },
        { id: 'abierto', label: 'Pendientes', value: abiertosActivo }
      ],
      linksOrigenPrioridad,
      linksPrioridadEstado
    },
    topIncidencias,
    topAreas,
    topSedes,
    topCruceros,
    tecnicos,
    inventarioResumen: {
      equiposTecnologicos: {
        total: equiposTecnologicosTotal,
        activos: equiposTecnologicosActivos
      },
      controladoresSemaforo: {
        total: controladoresSemaforoTotal
      },
      existencias: {
        registros: existenciasList.length,
        totalUnidades: totalUnidadesExistencias,
        bajoStock: existenciasBajoStock
      },
      mobiliario: {
        total: mobiliarioTotal
      },
      resguardos: {
        total: resguardosList.length,
        activos: resguardosActivos,
        firmados: resguardosFirmados
      }
    },
    reportes: reportesActivos
  };
}

module.exports = { obtenerEstadisticas };
