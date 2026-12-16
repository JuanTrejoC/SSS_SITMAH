const { z } = require('zod');
const prisma = require('../config/db');
const { ok, fail } = require('../utils/response');
const { formatearNombrePorApellido } = require('../utils/formatoNombre');
const { generarFolio } = require('../services/folioService');
const { registrarHistorial, obtenerHistorial } = require('../services/historialService');
const {
  enviarConfirmacionReporte,
  enviarNotificacionAdmins,
} = require('../services/mailService');
const {
  buildReporteFilters,
  applyKeywordOficina,
  parsePagination,
} = require('../utils/filters');
const { exportarReportesOficina } = require('../services/excelService');
const { parsearFechaMexico } = require('../utils/fechaUtils');

const crearSchema = z.object({
  solicitante: z.string().min(1),
  area_id: z.coerce.number().int().positive(),
  cargo: z.string().optional(),
  email: z.string().email(),
  telefono: z.string().optional(),
  sede_id: z.coerce.number().int().positive(),
  equipo: z.string().optional(),
  numero_serie: z.string().optional(),
  categoria_id: z.coerce.number().int().positive(),
  prioridad: z.enum(['baja', 'media', 'alta']),
  descripcion: z.string().optional(),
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
  area: true,
  sede: true,
  categoria: true,
  cargo: true,
  atendidoPor: { select: { id: true, nombre: true, username: true } },
  evidencias: true,
  piezasAsignadas: { include: { componente: true } },
  equiposAsignados: { include: { equipoNuevo: true, equipoViejo: true } },
};

// En el listado omitimos firmaSatisfaccion (LongText PNG en Base64) para reducir la respuesta de ~15 MB a ~80 KB;
// la firma completa se carga al abrir el detalle individual (obtener).
const selectListado = {
  id: true,
  folio: true,
  solicitante: true,
  areaId: true,
  cargoId: true,
  email: true,
  telefono: true,
  sedeId: true,
  equipo: true,
  numeroSerie: true,
  categoriaId: true,
  prioridad: true,
  descripcion: true,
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
  const folio = await generarFolio('oficina');

  let cargoId = null;
  if (data.cargo) {
    let cargoObj = await prisma.cargo.findFirst({
      where: { nombre: data.cargo }
    });
    if (!cargoObj) {
      cargoObj = await prisma.cargo.create({
        data: { nombre: data.cargo }
      });
    }
    cargoId = cargoObj.id;
  }

  const reporte = await prisma.reporteOficina.create({
    data: {
      folio,
      solicitante: formatearNombrePorApellido(data.solicitante),
      areaId: data.area_id,
      cargoId: cargoId,
      email: data.email,
      telefono: data.telefono,
      sedeId: data.sede_id,
      equipo: data.equipo,
      numeroSerie: data.numero_serie,
      categoriaId: data.categoria_id,
      prioridad: data.prioridad,
      descripcion: data.descripcion,
    },
  });

  const files = req.files
    ? (Array.isArray(req.files) ? req.files : Object.values(req.files).flat())
    : (req.file ? [req.file] : []);

  for (const file of files) {
    await prisma.evidencia.create({
      data: {
        reporteOficinaId: reporte.id,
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

  const categoria = await prisma.categoria.findUnique({
    where: { id: data.categoria_id },
    select: { nombre: true },
  });
  const categoriaNombre = categoria ? categoria.nombre : 'General';

  const datosReporteCorreo = {
    folio,
    fecha: new Date().toLocaleString('es-MX', { timeZone: 'America/Mexico_City' }),
    tipo: 'oficina',
    solicitante: data.solicitante,
    email: data.email,
    categoria: categoriaNombre,
    prioridad: data.prioridad,
    descripcion: data.descripcion,
    correos: correosAdmin.map((c) => c.correo),
  };

  enviarConfirmacionReporte(datosReporteCorreo).catch((err) => {
    console.error('Error al enviar correo al solicitante en segundo plano:', err.message);
  });
  enviarNotificacionAdmins(datosReporteCorreo).catch((err) => {
    console.error('Error al enviar correos admin en segundo plano:', err.message);
  });

  ok(res, reporte, 201);
}

const filtroExcluirInfra = {
  NOT: {
    OR: [
      { folio: { startsWith: 'RI' } },
      { categoria: { nombre: { contains: 'Infraestructura' } } }
    ]
  }
};

async function resumen(req, res) {
  const [total, abiertos, enProceso, resueltos] = await Promise.all([
    prisma.reporteOficina.count({ where: filtroExcluirInfra }),
    prisma.reporteOficina.count({ where: { ...filtroExcluirInfra, estado: 'abierto' } }),
    prisma.reporteOficina.count({ where: { ...filtroExcluirInfra, estado: 'en_proceso' } }),
    prisma.reporteOficina.count({ where: { ...filtroExcluirInfra, estado: 'resuelto' } }),
  ]);

  ok(res, { total, abiertos, enProceso, resueltos });
}

async function listar(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const { keyword, where, sinFirma } = buildReporteFilters(req.query);
  const whereFinal = {
    ...applyKeywordOficina(where, keyword, sinFirma),
    ...filtroExcluirInfra
  };
  const ordenParam = req.query.orden === 'asc' ? 'asc' : 'desc';

  const [total, reportes, conFirmaRows] = await Promise.all([
    prisma.reporteOficina.count({ where: whereFinal }),
    prisma.reporteOficina.findMany({
      where: whereFinal,
      select: selectListado,
      skip,
      take: limit,
      orderBy: { id: ordenParam },
    }),
    prisma.reporteOficina.findMany({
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
  const reporte = await prisma.reporteOficina.findUnique({
    where: { id },
    include: includeDetalle,
  });
  if (!reporte) return fail(res, 'Reporte no encontrado', 404);

  const historial = await obtenerHistorial('oficina', id);
  ok(res, { ...reporte, historial });
}

async function cambiarEstado(req, res) {
  const id = Number(req.params.id);
  const parsed = estadoSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, parsed.error);

  const actual = await prisma.reporteOficina.findUnique({
    where: { id },
    include: { evidencias: true },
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
        reporteOficinaId: id,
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

  const reporte = await prisma.reporteOficina.update({
    where: { id },
    data,
    include: includeDetalle,
  });

  if (actual.estado !== estado) {
    await registrarHistorial({
      usuarioId: req.usuario.id,
      tipoReporte: 'oficina',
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
  await prisma.reporteOficina.delete({ where: { id } });
  ok(res, { message: 'Reporte eliminado' });
}

async function exportar(req, res) {
  const { keyword, where, sinFirma } = buildReporteFilters(req.query);
  const whereFinal = {
    ...applyKeywordOficina(where, keyword, sinFirma),
    ...filtroExcluirInfra
  };
  const incluirImagenes = req.query.incluirImagenes === 'true';
  const ordenParam = req.query.orden === 'asc' ? 'asc' : 'desc';

  const reportes = await prisma.reporteOficina.findMany({
    where: whereFinal,
    include: { area: true, sede: true, categoria: true, cargo: true, atendidoPor: true, evidencias: true },
    orderBy: { id: ordenParam },
  });

  const buffer = await exportarReportesOficina(reportes, incluirImagenes, req.query);

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename=reportes-oficina.xlsx');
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
  const cantidad = 1; // Solo se puede asignar 1 pieza que es la que se cambia

  // Verificar que el reporte existe
  const reporte = await prisma.reporteOficina.findUnique({ where: { id: reporteId } });
  if (!reporte) return fail(res, 'Reporte no encontrado', 404);

  // Verificar si la pieza ya fue asignada a este reporte
  const yaAsignada = await prisma.reporteOficinaPieza.findFirst({
    where: {
      reporteOficinaId: reporteId,
      componenteId: componente_id
    }
  });
  if (yaAsignada) {
    return fail(res, 'Esta pieza o componente ya fue asignado a este reporte. No se pueden asignar piezas duplicadas a una misma persona.', 400);
  }

  // Verificar que el componente existe y tiene stock
  const componente = await prisma.existenciaComponente.findUnique({ where: { id: componente_id } });
  if (!componente) return fail(res, 'Componente no encontrado', 404);

  if (componente.cantidad < cantidad) {
    return fail(res, `Stock insuficiente. Disponible: ${componente.cantidad}, Solicitado: ${cantidad}`);
  }

  // Transacción para descontar stock y asignar pieza
  const result = await prisma.$transaction(async (tx) => {
    // Descontar stock
    await tx.existenciaComponente.update({
      where: { id: componente_id },
      data: { cantidad: { decrement: cantidad } }
    });

    const estadoFisicoVieja = (estado_pieza_reemplazada === 'danada' || estado_pieza_reemplazada === 'baja') ? 'Baja' : 'Mantenimiento';

    // Registrar la pieza retirada/vieja en ExistenciaComponente para que figure en el inventario
    const piezaViejaExistencia = await tx.existenciaComponente.create({
      data: {
        nombre: `${componente.nombre} (Pieza Reemplazada)`,
        categoria: componente.categoria || 'componente',
        cantidad: 1,
        estadoFisico: estadoFisicoVieja,
        marca: componente.marca || null,
        modelo: componente.modelo || null,
        numeroInventario: componente.numeroInventario ? `${componente.numeroInventario}-RET` : null,
        tipoInventario: 'tecnologico',
      }
    });

    // Crear asignación
    return tx.reporteOficinaPieza.create({
      data: {
        reporteOficinaId: reporteId,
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

  const asignacion = await prisma.reporteOficinaPieza.findUnique({
    where: { id: piezaId }
  });
  if (!asignacion) return fail(res, 'Asignación no encontrada', 404);

  // Transacción para restaurar stock y eliminar asignación
  await prisma.$transaction(async (tx) => {
    // Restaurar stock
    await tx.existenciaComponente.update({
      where: { id: asignacion.componenteId },
      data: { cantidad: { increment: asignacion.cantidad } }
    });

    // Si se creó el registro de la pieza reemplazada en existencias, eliminarlo
    if (asignacion.piezaReemplazadaExistenciaId) {
      await tx.existenciaComponente.deleteMany({
        where: { id: asignacion.piezaReemplazadaExistenciaId }
      });
    }

    // Eliminar asignación
    await tx.reporteOficinaPieza.delete({
      where: { id: piezaId }
    });
  });

  ok(res, { message: 'Pieza desasignada y stock restaurado' });
}

async function actualizarEstadoPiezaReemplazada(req, res) {
  const piezaId = Number(req.params.piezaId);
  const parsed = actualizarEstadoPiezaSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, parsed.error);

  const asignacion = await prisma.reporteOficinaPieza.findUnique({
    where: { id: piezaId }
  });
  if (!asignacion) return fail(res, 'Asignación no encontrada', 404);

  const estadoFisicoNuevo = parsed.data.estado_pieza_reemplazada === 'danada' ? 'Dañado' : 'Por Reparar';

  const actualizada = await prisma.reporteOficinaPieza.update({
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
  solicitante: z.string().min(1).optional(),
  area_id: z.coerce.number().int().positive().optional(),
  cargo_id: z.coerce.number().int().positive().optional().nullable(),
  cargo: z.string().optional(),
  email: z.string().email().optional(),
  telefono: z.string().optional(),
  sede_id: z.coerce.number().int().positive().optional(),
  equipo: z.string().optional(),
  numero_serie: z.string().optional(),
  categoria_id: z.coerce.number().int().positive().optional(),
  prioridad: z.enum(['baja', 'media', 'alta']).optional(),
  descripcion: z.string().optional(),
  tecnico_atendio: z.string().optional(),
  diagnostico_solucion: z.string().optional(),
  fecha_resolucion: z.string().optional(),
  firma_satisfaccion: z.string().optional().nullable(),
});

async function modificarResuelto(req, res) {
  const id = Number(req.params.id);
  const actual = await prisma.reporteOficina.findUnique({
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
    solicitante,
    area_id,
    cargo_id,
    cargo,
    email,
    telefono,
    sede_id,
    equipo,
    numero_serie,
    categoria_id,
    prioridad,
    descripcion,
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
        reporteOficinaId: id,
        filename: file.originalname,
        filepath: file.filename,
        mimetype: file.mimetype,
        sizeBytes: file.size,
        tipo: 'solucion',
      },
    });
  }

  let finalCargoId = cargo_id;
  if (cargo && !finalCargoId) {
    let cargoDb = await prisma.cargo.findFirst({ where: { nombre: cargo.trim() } });
    if (!cargoDb) {
      cargoDb = await prisma.cargo.create({ data: { nombre: cargo.trim() } });
    }
    finalCargoId = cargoDb.id;
  }

  const data = {
    modificado: true,
    vecesModificado: (actual.vecesModificado || 0) + 1,
    modificadoAt: new Date(),
  };

  if (solicitante !== undefined) data.solicitante = solicitante.trim().replace(/\s+/g, ' ').toUpperCase();
  if (area_id !== undefined) data.areaId = area_id;
  if (finalCargoId !== undefined) data.cargoId = finalCargoId;
  if (email !== undefined) data.email = email;
  if (telefono !== undefined) data.telefono = telefono;
  if (sede_id !== undefined) data.sedeId = sede_id;
  if (equipo !== undefined) data.equipo = equipo;
  if (numero_serie !== undefined) data.numeroSerie = numero_serie;
  if (categoria_id !== undefined) data.categoriaId = categoria_id;
  if (prioridad !== undefined) data.prioridad = prioridad;
  if (descripcion !== undefined) data.descripcion = descripcion;
  if (tecnico_atendio !== undefined) data.tecnicoAtendio = tecnico_atendio ? formatearNombrePorApellido(tecnico_atendio) : tecnico_atendio;
  if (diagnostico_solucion !== undefined) data.diagnosticoSolucion = diagnostico_solucion;
  if (fecha_resolucion !== undefined) {
    const parsedFecha = parsearFechaMexico(fecha_resolucion);
    if (parsedFecha) data.fechaResolucion = parsedFecha;
  }
  if (firma_satisfaccion !== undefined) data.firmaSatisfaccion = firma_satisfaccion;

  const reporte = await prisma.reporteOficina.update({
    where: { id },
    data,
    include: includeDetalle
  });

  await registrarHistorial({
    usuarioId: req.usuario.id,
    tipoReporte: 'oficina',
    reporteId: id,
    estadoAnterior: 'resuelto',
    estadoNuevo: 'resuelto',
    comentario: `Modificación única de reporte resuelto realizada por ${req.usuario.nombre || req.usuario.username}`,
  });

  ok(res, reporte);
}

async function asignarEquipoTecnologico(req, res) {
  const reporteId = Number(req.params.id);
  const { equipoNuevoId, responsable, cargoResponsable, areaUbicacion, direccion, equipoPrincipalId } = req.body;

  if (!equipoNuevoId) return fail(res, 'Falta el equipo a asignar');

  const reporte = await prisma.reporteOficina.findUnique({
    where: { id: reporteId }
  });
  if (!reporte) return fail(res, 'Reporte no encontrado', 404);

  const equipoNuevo = await prisma.equipoTecnologico.findUnique({
    where: { id: Number(equipoNuevoId) }
  });
  if (!equipoNuevo || equipoNuevo.estatus !== 'Stock') {
    return fail(res, 'El equipo a asignar no está disponible o no está en Stock');
  }

  const responsableNorm = typeof responsable === 'string' && responsable.trim()
    ? responsable.trim().replace(/\s+/g, ' ').toUpperCase()
    : null;

  await prisma.$transaction(async (tx) => {
    await tx.equipoTecnologico.update({
      where: { id: equipoNuevo.id },
      data: {
        estatus: 'Activo',
        responsable: responsableNorm,
        cargoResponsable: cargoResponsable || null,
        areaUbicacion: areaUbicacion || null,
        direccion: direccion || null,
        equipoPrincipalId: equipoPrincipalId ? Number(equipoPrincipalId) : null,
      }
    });

    await tx.historialReporte.create({
      data: {
        usuarioId: req.usuario.id,
        tipoReporte: 'oficina',
        reporteId: reporteId,
        estadoAnterior: reporte.estado,
        estadoNuevo: reporte.estado,
        comentario: `Se asignó el equipo tecnológico (Inv: ${equipoNuevo.numeroInventario || 'S/N'}, Serie: ${equipoNuevo.numeroSerie || 'S/N'}) a ${responsableNorm || 'N/A'}.`
      }
    });

    await tx.reporteOficinaEquipo.create({
      data: {
        reporteOficinaId: reporteId,
        equipoNuevoId: equipoNuevo.id,
        tipoOperacion: 'asignacion'
      }
    });
  });

  ok(res, { message: 'Equipo asignado correctamente' });
}

async function reemplazarEquipoTecnologico(req, res) {
  const reporteId = Number(req.params.id);
  const { equipoViejoId, equipoNuevoId, estadoViejo, observacionesBaja } = req.body;

  if (!equipoViejoId || !equipoNuevoId) return fail(res, 'Faltan equipos para el reemplazo');

  const reporte = await prisma.reporteOficina.findUnique({
    where: { id: reporteId }
  });
  if (!reporte) return fail(res, 'Reporte no encontrado', 404);

  const equipoViejo = await prisma.equipoTecnologico.findUnique({
    where: { id: Number(equipoViejoId) }
  });
  
  const equipoNuevo = await prisma.equipoTecnologico.findUnique({
    where: { id: Number(equipoNuevoId) }
  });

  if (!equipoViejo) return fail(res, 'El equipo a reemplazar no existe');
  if (!equipoNuevo || equipoNuevo.estatus !== 'Stock') return fail(res, 'El equipo nuevo no está disponible o no está en Stock');

  await prisma.$transaction(async (tx) => {
    await tx.equipoTecnologico.update({
      where: { id: equipoNuevo.id },
      data: {
        estatus: 'Activo',
        responsable: equipoViejo.responsable,
        cargoResponsable: equipoViejo.cargoResponsable,
        areaUbicacion: equipoViejo.areaUbicacion,
        direccion: equipoViejo.direccion,
        equipoPrincipalId: equipoViejo.equipoPrincipalId
      }
    });

    const nuevosDetallesViejo = typeof equipoViejo.detalles === 'object' && equipoViejo.detalles !== null 
      ? { ...equipoViejo.detalles } : {};
      
    if (estadoViejo === 'Baja' || estadoViejo === 'Refacciones') {
      nuevosDetallesViejo.motivoBaja = 'Reemplazo';
      if (observacionesBaja) nuevosDetallesViejo.observacionesBaja = observacionesBaja;
    }

    await tx.equipoTecnologico.update({
      where: { id: equipoViejo.id },
      data: {
        estatus: estadoViejo || 'Baja',
        equipoPrincipalId: null,
        detalles: nuevosDetallesViejo
      }
    });

    await tx.historialReporte.create({
      data: {
        usuarioId: req.usuario.id,
        tipoReporte: 'oficina',
        reporteId: reporteId,
        estadoAnterior: reporte.estado,
        estadoNuevo: reporte.estado,
        comentario: `Se reemplazó el equipo (Inv: ${equipoViejo.numeroInventario || 'S/N'}) por el equipo nuevo (Inv: ${equipoNuevo.numeroInventario || 'S/N'}). El equipo viejo pasó a estado: ${estadoViejo}.`
      }
    });

    await tx.reporteOficinaEquipo.create({
      data: {
        reporteOficinaId: reporteId,
        equipoNuevoId: equipoNuevo.id,
        equipoViejoId: equipoViejo.id,
        tipoOperacion: 'reemplazo',
        estadoViejo: estadoViejo || 'Baja',
        equipoViejoPrincipalId: equipoViejo.equipoPrincipalId
      }
    });
  });

  ok(res, { message: 'Reemplazo de equipo realizado correctamente' });
}


async function desasignarEquipoTecnologico(req, res) {
  const reporteId = Number(req.params.id);
  const operacionId = Number(req.params.operacionId);

  const operacion = await prisma.reporteOficinaEquipo.findUnique({
    where: { id: operacionId },
    include: { equipoNuevo: true, equipoViejo: true }
  });

  if (!operacion || operacion.reporteOficinaId !== reporteId) {
    return fail(res, 'Operación no encontrada', 404);
  }

  await prisma.$transaction(async (tx) => {
    await tx.equipoTecnologico.update({
      where: { id: operacion.equipoNuevoId },
      data: {
        estatus: 'Stock',
        responsable: null,
        cargoResponsable: null,
        areaUbicacion: null,
        direccion: null,
        equipoPrincipalId: null
      }
    });

    if (operacion.tipoOperacion === 'reemplazo' && operacion.equipoViejoId) {
      const viejosDetalles = typeof operacion.equipoViejo.detalles === 'object' && operacion.equipoViejo.detalles !== null 
        ? { ...operacion.equipoViejo.detalles } : {};
      
      delete viejosDetalles.motivoBaja;
      delete viejosDetalles.observacionesBaja;

      await tx.equipoTecnologico.update({
        where: { id: operacion.equipoViejoId },
        data: {
          estatus: 'Activo',
          equipoPrincipalId: operacion.equipoViejoPrincipalId,
          detalles: viejosDetalles
        }
      });
    }

    await tx.reporteOficinaEquipo.delete({
      where: { id: operacion.id }
    });

    await tx.historialReporte.create({
      data: {
        usuarioId: req.usuario.id,
        tipoReporte: 'oficina',
        reporteId: reporteId,
        estadoAnterior: 'en_proceso',
        estadoNuevo: 'en_proceso',
        comentario: `Se revirtió la operación de ${operacion.tipoOperacion} del equipo (Inv: ${operacion.equipoNuevo.numeroInventario || 'S/N'}).`
      }
    });
  });

  ok(res, { message: 'Operación revertida exitosamente' });
}

async function agregarFirma(req, res) {
  const id = Number(req.params.id);
  const firma = typeof req.body?.firma_satisfaccion === 'string' ? req.body.firma_satisfaccion.trim() : '';
  if (!firma) {
    return fail(res, 'Debes capturar una firma de conformidad válida.', 400);
  }

  const actual = await prisma.reporteOficina.findUnique({ where: { id } });
  if (!actual) return fail(res, 'Reporte no encontrado', 404);
  if (actual.firmaSatisfaccion && actual.firmaSatisfaccion.trim()) {
    return fail(res, 'Este reporte ya cuenta con firma de conformidad registrada.', 400);
  }

  const reporte = await prisma.reporteOficina.update({
    where: { id },
    data: { firmaSatisfaccion: firma },
    include: includeDetalle
  });

  await registrarHistorial({
    usuarioId: req.usuario.id,
    tipoReporte: 'oficina',
    reporteId: id,
    estadoAnterior: actual.estado,
    estadoNuevo: actual.estado,
    comentario: `Firma de conformidad agregada por ${req.usuario.nombre || req.usuario.username}`,
  });

  ok(res, reporte);
}

module.exports = {
  desasignarEquipoTecnologico,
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
  asignarEquipoTecnologico,
  reemplazarEquipoTecnologico,
};