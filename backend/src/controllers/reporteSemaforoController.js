const { z } = require('zod');
const prisma = require('../config/db');
const { ok, fail } = require('../utils/response');
const { formatearNombrePorApellido } = require('../utils/formatoNombre');
const { generarFolio } = require('../services/folioService');
const { registrarHistorial, obtenerHistorial } = require('../services/historialService');
const { enviarNotificacionAdmins } = require('../services/mailService');
const {
  buildReporteFilters,
  applyKeywordSemaforo,
  parsePagination,
} = require('../utils/filters');
const { exportarReportesSemaforo } = require('../services/excelService');
const { parsearFechaMexico } = require('../utils/fechaUtils');

const crearSchema = z.object({
  jefe_turno: z.string().min(1),
  origen: z.string().optional().nullable(),
  estacion_id: z.coerce.number().int().positive().optional().nullable(),
  crucero_id: z.coerce.number().int().positive(),
  tipo_falla_id: z.coerce.number().int().positive(),
  hora_dano: z.string().min(1),
  descripcion: z.string().max(250).optional().nullable(),
});

const estadoSchema = z.object({
  estado: z.enum(['abierto', 'en_proceso', 'resuelto']),
  comentario: z.string().optional(),
  tecnico_atendio: z.string().optional().nullable(),
  firma_satisfaccion: z.string().optional().nullable(),
  diagnostico_solucion: z.string().optional().nullable(),
  fecha_resolucion: z.string().optional().nullable(),
});

const includeDetalle = {
  estacion: true,
  crucero: true,
  tipoFalla: true,
  atendidoPor: { select: { id: true, nombre: true, username: true } },
  evidencias: true,
  piezasAsignadas: {
    include: {
      componente: true,
    },
  },
};

const selectListado = {
  id: true,
  folio: true,
  jefeTurno: true,
  origen: true,
  estacionId: true,
  cruceroId: true,
  tipoFallaId: true,
  descripcion: true,
  horaDano: true,
  prioridad: true,
  estado: true,
  atendidoPorId: true,
  tecnicoAtendio: true,
  diagnosticoSolucion: true,
  fechaResolucion: true,
  modificado: true,
  vecesModificado: true,
  modificadoAt: true,
  createdAt: true,
  updatedAt: true,
  ...includeDetalle,
};

async function crear(req, res) {
  const parsed = crearSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, parsed.error);

  const data = parsed.data;
  const folio = await generarFolio('semaforo');

  let resolvedEstacionId = data.estacion_id || null;
  if (!resolvedEstacionId && data.crucero_id) {
    const ec = await prisma.estacionCrucero.findFirst({
      where: { cruceroId: data.crucero_id },
    });
    if (ec) resolvedEstacionId = ec.estacionId;
  }

  const reporte = await prisma.reporteSemaforo.create({
    data: {
      folio,
      jefeTurno: formatearNombrePorApellido(data.jefe_turno),
      origen: data.origen || null,
      estacionId: resolvedEstacionId,
      cruceroId: data.crucero_id,
      tipoFallaId: data.tipo_falla_id,
      horaDano: new Date(data.hora_dano),
      descripcion: data.descripcion || null,
      prioridad: 'alta',
    },
  });

  const files = req.files
    ? (Array.isArray(req.files) ? req.files : Object.values(req.files).flat())
    : (req.file ? [req.file] : []);

  for (const file of files) {
    await prisma.evidencia.create({
      data: {
        reporteSemaforoId: reporte.id,
        filename: file.originalname,
        filepath: file.filename,
        mimetype: file.mimetype,
        sizeBytes: file.size,
        tipo: 'inicial',
      },
    });
  }

  const correosAdmin = await prisma.correoNotificacion.findMany({
    where: { activo: true },
    select: { correo: true },
  });

  const tipoFalla = await prisma.tipoFalla.findUnique({
    where: { id: data.tipo_falla_id },
    select: { nombre: true }
  });
  const fallaNombre = tipoFalla ? tipoFalla.nombre : 'Falla en semáforo';

  // Enviar correos en segundo plano para no demorar la respuesta del servidor
  enviarNotificacionAdmins({
    folio,
    fecha: new Date().toLocaleString('es-MX', { timeZone: 'America/Mexico_City' }),
    tipo: 'semaforo',
    prioridad: 'alta',
    falla: fallaNombre,
    descripcion: data.descripcion,
    solicitante: data.jefe_turno,
    correos: correosAdmin.map((c) => c.correo),
  }).catch((err) => {
    console.error('Error al enviar correos en segundo plano:', err.message);
  });

  ok(res, reporte, 201);
}

async function resumen(req, res) {
  const [total, abiertos, enProceso, resueltos] = await Promise.all([
    prisma.reporteSemaforo.count(),
    prisma.reporteSemaforo.count({ where: { estado: 'abierto' } }),
    prisma.reporteSemaforo.count({ where: { estado: 'en_proceso' } }),
    prisma.reporteSemaforo.count({ where: { estado: 'resuelto' } }),
  ]);

  const [porCrucero, porFalla] = await Promise.all([
    prisma.reporteSemaforo.groupBy({
      by: ['cruceroId'],
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 5,
    }),
    prisma.reporteSemaforo.groupBy({
      by: ['tipoFallaId'],
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 5,
    }),
  ]);

  ok(res, {
    total,
    abiertos,
    enProceso,
    resueltos,
    topCruceros: porCrucero,
    topFallas: porFalla,
  });
}

async function listar(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const { keyword, where } = buildReporteFilters(req.query);
  const whereFinal = applyKeywordSemaforo(where, keyword);
  const ordenParam = req.query.orden === 'asc' ? 'asc' : 'desc';

  const [total, reportes, conFirmaRows] = await Promise.all([
    prisma.reporteSemaforo.count({ where: whereFinal }),
    prisma.reporteSemaforo.findMany({
      where: whereFinal,
      select: selectListado,
      skip,
      take: limit,
      orderBy: { id: ordenParam },
    }),
    prisma.reporteSemaforo.findMany({
      where: {
        ...whereFinal,
        AND: [
          ...(whereFinal.AND || []),
          { firmaSatisfaccion: { not: null } },
          { NOT: { firmaSatisfaccion: '' } },
        ],
      },
      select: { id: true },
    }),
  ]);

  const idsConFirma = new Set(conFirmaRows.map((r) => r.id));
  const items = reportes.map((r) => ({
    ...r,
    tieneFirma: idsConFirma.has(r.id),
  }));

  ok(res, {
    items,
    total,
    page,
    limit,
    paginacion: {
      total,
      pagina: page,
      limite: limit,
      totalPaginas: Math.ceil(total / limit),
    },
  });
}

async function obtener(req, res) {
  const id = Number(req.params.id);
  const reporte = await prisma.reporteSemaforo.findUnique({
    where: { id },
    include: includeDetalle,
  });
  if (!reporte) return fail(res, 'Reporte no encontrado', 404);

  const historial = await obtenerHistorial('semaforo', id);
  ok(res, { ...reporte, historial });
}

async function cambiarEstado(req, res) {
  const id = Number(req.params.id);
  const parsed = estadoSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, parsed.error);

  const actual = await prisma.reporteSemaforo.findUnique({
    where: { id },
    include: { evidencias: true }
  });
  if (!actual) return fail(res, 'Reporte no encontrado', 404);

  const { estado, comentario, tecnico_atendio, firma_satisfaccion, diagnostico_solucion, fecha_resolucion } = parsed.data;

  const files = req.files
    ? (Array.isArray(req.files) ? req.files : Object.values(req.files).flat())
    : (req.file ? [req.file] : []);

  // Permitir guardar en 'en_proceso' sin evidencia fotográfica; exigir fotografía de solución obligatoria al cerrar como 'resuelto'
  if (estado === 'resuelto') {
    const tieneEvidenciaSolucionPrevia = (actual.evidencias || []).some(e => e.tipo === 'solucion');
    const tieneNuevaEvidencia = files.length > 0;
    if (!tieneEvidenciaSolucionPrevia && !tieneNuevaEvidencia) {
      return fail(
        res,
        'Para cerrar el reporte como Resuelto es obligatorio adjuntar al menos una fotografía de evidencia de la solución.',
        400
      );
    }
  }

  // Si se subieron nuevos archivos de evidencia al atender o resolver
  for (const file of files) {
    await prisma.evidencia.create({
      data: {
        reporteSemaforoId: id,
        filename: file.originalname,
        filepath: file.filename,
        mimetype: file.mimetype,
        sizeBytes: file.size,
        tipo: 'solucion',
      },
    });
  }

  const data = {
    estado,
    atendidoPorId: req.usuario.id,
  };

  if (tecnico_atendio !== undefined) data.tecnicoAtendio = tecnico_atendio ? formatearNombrePorApellido(tecnico_atendio) : tecnico_atendio;
  if (firma_satisfaccion !== undefined) data.firmaSatisfaccion = firma_satisfaccion;
  if (diagnostico_solucion !== undefined) data.diagnosticoSolucion = diagnostico_solucion;
  if (estado === 'resuelto') {
    data.fechaResolucion = parsearFechaMexico(fecha_resolucion) || actual.fechaResolucion || new Date();
  } else if (estado === 'en_proceso' && fecha_resolucion) {
    const parsedFecha = parsearFechaMexico(fecha_resolucion);
    if (parsedFecha) data.fechaResolucion = parsedFecha;
  }

  const reporte = await prisma.reporteSemaforo.update({
    where: { id },
    data,
    include: includeDetalle
  });

  if (actual.estado !== estado) {
    await registrarHistorial({
      usuarioId: req.usuario.id,
      tipoReporte: 'semaforo',
      reporteId: id,
      estadoAnterior: actual.estado,
      estadoNuevo: estado,
      comentario: comentario || diagnostico_solucion || 'Estado actualizado',
    });
  }

  ok(res, reporte);
}

async function eliminar(req, res) {
  const id = Number(req.params.id);
  await prisma.reporteSemaforo.delete({ where: { id } });
  ok(res, { message: 'Reporte eliminado' });
}

async function exportar(req, res) {
  const { keyword, where } = buildReporteFilters(req.query);
  const whereFinal = applyKeywordSemaforo(where, keyword);
  const incluirImagenes = req.query.incluirImagenes === 'true';
  const ordenParam = req.query.orden === 'asc' ? 'asc' : 'desc';

  const reportes = await prisma.reporteSemaforo.findMany({
    where: whereFinal,
    include: { estacion: true, crucero: true, tipoFalla: true, atendidoPor: true, evidencias: true },
    orderBy: { id: ordenParam },
  });

  const buffer = await exportarReportesSemaforo(reportes, incluirImagenes, req.query);

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename=reportes-semaforo.xlsx');
  res.send(buffer);
}

const asignarPiezaSchema = z.object({
  componente_id: z.coerce.number().int().positive(),
  cantidad: z.coerce.number().int().positive().max(1, 'Solo se puede asignar 1 pieza por solicitud').optional().default(1),
  estado_pieza_reemplazada: z.enum(['reparacion', 'danada']).optional().default('reparacion'),
});

const actualizarEstadoPiezaSchema = z.object({
  estado_pieza_reemplazada: z.enum(['reparacion', 'danada']),
});

async function asignarPieza(req, res) {
  const reporteId = Number(req.params.id);
  const parsed = asignarPiezaSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, parsed.error);

  const { componente_id, estado_pieza_reemplazada } = parsed.data;
  const cantidad = 1; // Solo 1 pieza para el reemplazo

  // Verify report exists
  const reporte = await prisma.reporteSemaforo.findUnique({ where: { id: reporteId } });
  if (!reporte) return fail(res, 'Reporte no encontrado', 404);

  // Check if component already assigned to this report
  const yaAsignada = await prisma.reporteSemaforoPieza.findFirst({
    where: {
      reporteSemaforoId: reporteId,
      componenteId: componente_id
    }
  });
  if (yaAsignada) {
    return fail(res, 'Esta pieza o refacción ya fue asignada a este reporte. No se pueden asignar refacciones duplicadas en el mismo reporte.', 400);
  }

  // Verify component stock
  const componente = await prisma.existenciaComponente.findUnique({ where: { id: componente_id } });
  if (!componente) return fail(res, 'Componente no encontrado', 404);

  if (componente.cantidad < cantidad) {
    return fail(res, `Stock insuficiente. Disponible: ${componente.cantidad}, Solicitado: ${cantidad}`);
  }

  // Transaction to deduct stock and assign piece
  const result = await prisma.$transaction(async (tx) => {
    // Decrement stock
    await tx.existenciaComponente.update({
      where: { id: componente_id },
      data: {
        cantidad: { decrement: cantidad }
      }
    });

    const estadoFisicoVieja = (estado_pieza_reemplazada === 'danada' || estado_pieza_reemplazada === 'baja') ? 'Baja' : 'Mantenimiento';

    // Registrar la refacción retirada/vieja en ExistenciaComponente para que figure en el inventario
    const piezaViejaExistencia = await tx.existenciaComponente.create({
      data: {
        nombre: `${componente.nombre} (Refacción Reemplazada)`,
        categoria: componente.categoria || 'componente',
        cantidad: 1,
        estadoFisico: estadoFisicoVieja,
        marca: componente.marca || null,
        modelo: componente.modelo || null,
        numeroInventario: componente.numeroInventario ? `${componente.numeroInventario}-RET` : null,
        tipoInventario: 'semaforos',
      }
    });

    // Create assignment
    return tx.reporteSemaforoPieza.create({
      data: {
        reporteSemaforoId: reporteId,
        componenteId: componente_id,
        cantidad,
        estadoPiezaReemplazada: estado_pieza_reemplazada || 'reparacion',
        piezaReemplazadaExistenciaId: piezaViejaExistencia.id,
      },
      include: {
        componente: true
      }
    });
  });

  ok(res, result, 201);
}

async function desasignarPieza(req, res) {
  const piezaId = Number(req.params.piezaId);

  const asignacion = await prisma.reporteSemaforoPieza.findUnique({
    where: { id: piezaId }
  });
  if (!asignacion) return fail(res, 'Asignación no encontrada', 404);

  // Transaction to restore stock and delete assignment
  await prisma.$transaction(async (tx) => {
    // Restore stock
    await tx.existenciaComponente.update({
      where: { id: asignacion.componenteId },
      data: {
        cantidad: { increment: asignacion.cantidad }
      }
    });

    // Si se creó el registro de la pieza reemplazada en existencias, eliminarlo
    if (asignacion.piezaReemplazadaExistenciaId) {
      await tx.existenciaComponente.deleteMany({
        where: { id: asignacion.piezaReemplazadaExistenciaId }
      });
    }

    // Delete assignment
    await tx.reporteSemaforoPieza.delete({
      where: { id: piezaId }
    });
  });

  ok(res, { message: 'Pieza desasignada y stock restaurado' });
}

async function actualizarEstadoPiezaReemplazada(req, res) {
  const piezaId = Number(req.params.piezaId);
  const parsed = actualizarEstadoPiezaSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, parsed.error);

  const asignacion = await prisma.reporteSemaforoPieza.findUnique({
    where: { id: piezaId }
  });
  if (!asignacion) return fail(res, 'Asignación no encontrada', 404);

  const estadoFisicoNuevo = parsed.data.estado_pieza_reemplazada === 'danada' ? 'Dañado' : 'Por Reparar';

  const actualizada = await prisma.reporteSemaforoPieza.update({
    where: { id: piezaId },
    data: {
      estadoPiezaReemplazada: parsed.data.estado_pieza_reemplazada
    },
    include: {
      componente: true
    }
  });

  // Si existe el registro en existenciaComponente, actualizar su estado físico
  if (asignacion.piezaReemplazadaExistenciaId) {
    await prisma.existenciaComponente.updateMany({
      where: { id: asignacion.piezaReemplazadaExistenciaId },
      data: { estadoFisico: estadoFisicoNuevo }
    });
  }

  ok(res, actualizada);
}

const modificarResueltoSchema = z.object({
  jefe_turno: z.string().min(1).optional(),
  origen: z.string().optional(),
  crucero_id: z.coerce.number().int().positive().optional(),
  tipo_falla_id: z.coerce.number().int().positive().optional(),
  descripcion: z.string().optional(),
  hora_dano: z.string().optional(),
  tecnico_atendio: z.string().optional(),
  diagnostico_solucion: z.string().optional(),
  fecha_resolucion: z.string().optional(),
  firma_satisfaccion: z.string().optional().nullable(),
});

async function modificarResuelto(req, res) {
  const id = Number(req.params.id);
  const actual = await prisma.reporteSemaforo.findUnique({
    where: { id },
    include: { evidencias: true }
  });
  if (!actual) return fail(res, 'Reporte no encontrado', 404);

  if (actual.estado !== 'resuelto') {
    return fail(res, 'Solo se pueden modificar reportes en estado resuelto.', 400);
  }

  if (actual.modificado || (actual.vecesModificado && actual.vecesModificado >= 1)) {
    return fail(res, 'Este reporte ya fue modificado una vez. No se permite modificarlo nuevamente.', 400);
  }

  const parsed = modificarResueltoSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, parsed.error);

  const {
    jefe_turno,
    origen,
    crucero_id,
    tipo_falla_id,
    descripcion,
    hora_dano,
    tecnico_atendio,
    diagnostico_solucion,
    fecha_resolucion,
    firma_satisfaccion
  } = parsed.data;

  const files = req.files
    ? (Array.isArray(req.files) ? req.files : Object.values(req.files).flat())
    : (req.file ? [req.file] : []);

  for (const file of files) {
    await prisma.evidencia.create({
      data: {
        reporteSemaforoId: id,
        filename: file.originalname,
        filepath: file.filename,
        mimetype: file.mimetype,
        sizeBytes: file.size,
        tipo: 'solucion',
      },
    });
  }

  const data = {
    modificado: true,
    vecesModificado: (actual.vecesModificado || 0) + 1,
    modificadoAt: new Date(),
  };

  if (jefe_turno !== undefined) data.jefeTurno = jefe_turno.trim().replace(/\s+/g, ' ').toUpperCase();
  if (origen !== undefined) data.origen = origen;
  if (crucero_id !== undefined) data.cruceroId = crucero_id;
  if (tipo_falla_id !== undefined) data.tipoFallaId = tipo_falla_id;
  if (descripcion !== undefined) data.descripcion = descripcion;
  if (hora_dano !== undefined) data.horaDano = new Date(hora_dano);
  if (tecnico_atendio !== undefined) data.tecnicoAtendio = tecnico_atendio ? formatearNombrePorApellido(tecnico_atendio) : tecnico_atendio;
  if (diagnostico_solucion !== undefined) data.diagnosticoSolucion = diagnostico_solucion;
  if (fecha_resolucion !== undefined) {
    const parsedFecha = parsearFechaMexico(fecha_resolucion);
    if (parsedFecha) data.fechaResolucion = parsedFecha;
  }
  if (firma_satisfaccion !== undefined) data.firmaSatisfaccion = firma_satisfaccion;

  const reporte = await prisma.reporteSemaforo.update({
    where: { id },
    data,
    include: includeDetalle
  });

  await registrarHistorial({
    usuarioId: req.usuario.id,
    tipoReporte: 'semaforo',
    reporteId: id,
    estadoAnterior: 'resuelto',
    estadoNuevo: 'resuelto',
    comentario: `Modificación única de reporte resuelto realizada por ${req.usuario.nombre || req.usuario.username}`,
  });

  ok(res, reporte);
}

async function agregarFirma(req, res) {
  const id = Number(req.params.id);
  const firma = typeof req.body?.firma_satisfaccion === 'string' ? req.body.firma_satisfaccion.trim() : '';
  if (!firma) {
    return fail(res, 'Debes capturar una firma de conformidad válida.', 400);
  }

  const actual = await prisma.reporteSemaforo.findUnique({ where: { id } });
  if (!actual) return fail(res, 'Reporte no encontrado', 404);
  if (actual.firmaSatisfaccion && actual.firmaSatisfaccion.trim()) {
    return fail(res, 'Este reporte ya cuenta con firma de conformidad registrada.', 400);
  }

  const reporte = await prisma.reporteSemaforo.update({
    where: { id },
    data: { firmaSatisfaccion: firma },
    include: includeDetalle
  });

  await registrarHistorial({
    usuarioId: req.usuario.id,
    tipoReporte: 'semaforo',
    reporteId: id,
    estadoAnterior: actual.estado,
    estadoNuevo: actual.estado,
    comentario: `Firma de conformidad agregada por ${req.usuario.nombre || req.usuario.username}`,
  });

  ok(res, reporte);
}

module.exports = {
  crear,
  resumen,
  listar,
  obtener,
  cambiarEstado,
  modificarResuelto,
  agregarFirma,
  eliminar,
  exportar,
  asignarPieza,
  desasignarPieza,
  actualizarEstadoPiezaReemplazada,
};
