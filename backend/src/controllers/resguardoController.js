const path = require('path');
const fs = require('fs');
const prisma = require('../config/db');
const { ok, fail } = require('../utils/response');
const { formatearNombrePorApellido } = require('../utils/formatoNombre');

const uploadsDir = path.join(__dirname, '../../uploads');

function borrarArchivo(nombre) {
  if (!nombre) return;
  const ruta = path.join(uploadsDir, path.basename(nombre));
  fs.promises.unlink(ruta).catch(() => {});
}

// Solo borra el archivo físico si ningún otro resguardo sigue haciendo referencia a él (PDFs consolidados compartidos)
async function borrarArchivoSiNoReferenciado(nombre) {
  if (!nombre) return;
  const usos = await prisma.resguardo.count({ where: { archivoFirmado: nombre } });
  if (usos === 0) {
    borrarArchivo(nombre);
  }
}

const normalizarNombreMayus = (val) =>
  typeof val === 'string' ? formatearNombrePorApellido(val) : '';

const recortar = (val, maxLen) => {
  if (val === null || val === undefined) return val;
  const s = String(val);
  return s.length > maxLen ? s.slice(0, maxLen) : s;
};

// Construye numero_serie_pdf respetando el límite VARCHAR(100) sin partir líneas a la mitad
const construirSerieSegura = (seriesArr = [], fallback = 'S/S', maxLen = 100) => {
  if (!Array.isArray(seriesArr) || seriesArr.length === 0) {
    return recortar(String(fallback || 'S/S').trim() || 'S/S', maxLen);
  }
  const completo = seriesArr.join('\n');
  if (completo.length <= maxLen) return completo;

  const caben = [];
  let largo = 0;
  for (const linea of seriesArr) {
    const extra = (caben.length > 0 ? 1 : 0) + linea.length;
    if (largo + extra <= maxLen) {
      caben.push(linea);
      largo += extra;
    } else {
      break;
    }
  }
  if (caben.length > 0) return caben.join('\n');
  return recortar(seriesArr[0], maxLen);
};

const TITULOS_PERSONA = new Set(['ing', 'lic', 'arq', 'mtro', 'mtra', 'dr', 'dra', 'c', 'cp', 'tec']);

const normalizarClaveIdentidad = (val) => {
  const palabras = String(val || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  while (palabras.length > 1 && TITULOS_PERSONA.has(palabras[0])) {
    palabras.shift();
  }
  return palabras.sort().join(' ');
};

// Cierra (si está firmado) o elimina (si está sin firmar) resguardos activos sobrantes para evitar que un mismo bien tenga 2 responsables activos
async function depurarResguardosSobrantes(lista = []) {
  for (const r of lista) {
    if (r.archivoFirmado) {
      await prisma.resguardo.update({
        where: { id: r.id },
        data: { estado: 'Devuelto', fechaDevolucion: new Date() }
      });
    } else {
      await prisma.resguardo.delete({ where: { id: r.id } });
    }
  }
}

let syncEnProgreso = null;

async function ejecutarSincronizacionResguardos() {
  try {
    // 1. Limpiar/archivar resguardos activos de equipos que ya no están activos o son periféricos vinculados
    await Promise.all([
      prisma.resguardo.deleteMany({
        where: {
          tipoInventario: 'tecnologico',
          estado: 'Activo',
          archivoFirmado: null,
          equipoTecnologico: {
            estatus: { notIn: ['Activo', 'Operando'] }
          }
        }
      }),
      prisma.resguardo.updateMany({
        where: {
          tipoInventario: 'tecnologico',
          estado: 'Activo',
          archivoFirmado: { not: null },
          equipoTecnologico: {
            estatus: { notIn: ['Activo', 'Operando'] }
          }
        },
        data: {
          estado: 'Devuelto',
          fechaDevolucion: new Date()
        }
      }),
      prisma.resguardo.deleteMany({
        where: {
          tipoInventario: 'tecnologico',
          archivoFirmado: null,
          equipoTecnologico: {
            equipoPrincipalId: { not: null }
          }
        }
      })
    ]);

    // 2. Cargar inventarios y resguardos activos en 3 consultas paralelas (elimina N+1 de +1,000 consultas)
    const [mobiliarios, equipos, resguardosActivos] = await Promise.all([
      prisma.inventarioMobiliario.findMany(),
      prisma.equipoTecnologico.findMany({
        where: {
          OR: [
            { estatus: { in: ['Activo', 'Operando'] } },
            { estatus: null }
          ],
          equipoPrincipalId: null
        },
        include: {
          componentes: {
            where: {
              estatus: { notIn: ['Baja', 'baja', 'Desincorporado', 'desincorporado'] }
            }
          }
        }
      }),
      prisma.resguardo.findMany({
        where: { estado: 'Activo' },
        orderBy: [{ createdAt: 'desc' }]
      })
    ]);

    // Indexar en memoria por mobiliarioId y equipoTecnologicoId
    const porMobiliario = new Map();
    const porEquipo = new Map();
    for (const r of resguardosActivos) {
      if (r.mobiliarioId != null) {
        if (!porMobiliario.has(r.mobiliarioId)) porMobiliario.set(r.mobiliarioId, []);
        porMobiliario.get(r.mobiliarioId).push(r);
      }
      if (r.equipoTecnologicoId != null) {
        if (!porEquipo.has(r.equipoTecnologicoId)) porEquipo.set(r.equipoTecnologicoId, []);
        porEquipo.get(r.equipoTecnologicoId).push(r);
      }
    }

    // 3. Sincronizar Mobiliario (solo escribe en BD cuando realmente hay diferencias)
    for (const m of mobiliarios) {
      try {
      const resp = recortar(normalizarNombreMayus(m.nombreResguardante), 150);
      const activosMob = porMobiliario.get(m.id) || [];

      if (!resp || resp === 'N/A') {
        const sinFirma = activosMob.filter(r => !r.archivoFirmado);
        if (sinFirma.length > 0) await depurarResguardosSobrantes(sinFirma);
        continue;
      }

      const tituloBien = (m.bien || 'MOBILIARIO').toUpperCase();
      const lineas = [];
      if (m.marca || m.modelo) lineas.push(`MARCA ${m.marca || 'S/M'}, MODELO ${m.modelo || 'S/M'}`);
      if (m.numeroInventario) lineas.push(`No. de Inventario: ${m.numeroInventario}`);
      if (m.descripcion) lineas.push(m.descripcion);
      const descripcionFinal = `${tituloBien}\n\n${lineas.join('\n')}`;
      const serieFinal = recortar(m.numeroSerie || 'S/S', 100);

      const claveResp = normalizarClaveIdentidad(resp);
      const delActual = activosMob.filter(r => normalizarClaveIdentidad(r.nombreResguardante) === claveResp);

      if (delActual.length > 0) {
        const principal = delActual.find(r => !!r.archivoFirmado) || delActual[0];
        const sobrantes = activosMob.filter(r => r.id !== principal.id);
        if (sobrantes.length > 0) await depurarResguardosSobrantes(sobrantes);

        if (!principal.archivoFirmado) {
          const mobUpdatedMs = m.updatedAt ? new Date(m.updatedAt).getTime() : 0;
          const resgUpdatedMs = principal.updatedAt ? new Date(principal.updatedAt).getTime() : 0;
          const fuenteMasReciente = mobUpdatedMs > resgUpdatedMs + 2000;

          const cargoNuevo = recortar(m.cargo || principal.cargo || '', 150);
          const dirNueva = recortar(m.direccion || principal.direccion || '', 150);
          const areaNueva = recortar(m.direccion || principal.area || '', 150);
          const descSinc = (principal.descripcionPdf && !fuenteMasReciente)
            ? principal.descripcionPdf
            : descripcionFinal;
          const serieSinc = (principal.numeroSeriePdf && !fuenteMasReciente)
            ? principal.numeroSeriePdf
            : serieFinal;

          const cambio =
            principal.nombreResguardante !== resp ||
            (principal.cargo || '') !== cargoNuevo ||
            (principal.direccion || '') !== dirNueva ||
            (principal.area || '') !== areaNueva ||
            (principal.descripcionPdf || '') !== descSinc ||
            (principal.numeroSeriePdf || '') !== serieSinc;

          if (cambio) {
            await prisma.resguardo.update({
              where: { id: principal.id },
              data: {
                nombreResguardante: resp,
                cargo: cargoNuevo,
                direccion: dirNueva,
                area: areaNueva,
                descripcionPdf: descSinc,
                numeroSeriePdf: serieSinc
              }
            });
          }
        }
      } else {
        const firmadosAnteriores = activosMob.filter(r => !!r.archivoFirmado);
        const sinFirmaAnteriores = activosMob.filter(r => !r.archivoFirmado);
        if (firmadosAnteriores.length > 0) await depurarResguardosSobrantes(firmadosAnteriores);

        if (sinFirmaAnteriores.length > 0) {
          const reutilizar = sinFirmaAnteriores[0];
          if (sinFirmaAnteriores.length > 1) await depurarResguardosSobrantes(sinFirmaAnteriores.slice(1));
          await prisma.resguardo.update({
            where: { id: reutilizar.id },
            data: {
              nombreResguardante: resp,
              cargo: recortar(m.cargo || '', 150),
              direccion: recortar(m.direccion || '', 150),
              area: recortar(m.direccion || '', 150),
              descripcionPdf: descripcionFinal,
              numeroSeriePdf: serieFinal
            }
          });
        } else {
          await prisma.resguardo.create({
            data: {
              tipoInventario: 'mobiliario',
              mobiliarioId: m.id,
              nombreResguardante: resp,
              cargo: recortar(m.cargo || '', 150),
              direccion: recortar(m.direccion || '', 150),
              area: recortar(m.direccion || '', 150),
              descripcionPdf: descripcionFinal,
              numeroSeriePdf: serieFinal,
              fechaPrestamo: m.createdAt || new Date(),
              estado: 'Activo'
            }
          });
        }
      }
      } catch (mobErr) {
        console.warn(`Advertencia sincronizando mobiliario id=${m.id}:`, mobErr.message || mobErr);
      }
    }

    // 4. Sincronizar Equipos Tecnológicos principales (solo escribe en BD cuando hay diferencias)
    for (const eq of equipos) {
      try {
      const resp = normalizarNombreMayus(eq.responsable);
      const nombreResp = recortar(
        (resp && resp !== 'N/A' && !resp.toLowerCase().includes('área tecnológica'))
          ? resp
          : (eq.areaUbicacion ? normalizarNombreMayus(`RESPONSABLE ${eq.areaUbicacion}`) : 'POR ASIGNAR'),
        150
      );

      const tipoLabel = eq.tipo ? eq.tipo.replace(/_/g, ' ').toUpperCase() : 'EQUIPO TECNOLÓGICO';
      const titulo = `${tipoLabel} ${eq.marca || ''} ${eq.modelo || ''}`.trim();
      const lineas = [];
      lineas.push(`${tipoLabel} MARCA ${eq.marca || 'S/M'}, MODELO ${eq.modelo || 'S/M'}`);
      if (eq.numeroInventario) lineas.push(`No. Inventario: ${eq.numeroInventario}`);
      if (eq.areaUbicacion) lineas.push(`Ubicación: ${eq.areaUbicacion}`);

      if (eq.componentes && eq.componentes.length > 0) {
        lineas.push('');
        lineas.push('Accesorios y componentes vinculados (Kit de Cómputo):');
        eq.componentes.forEach(c => {
          const cTipo = (c.tipo || 'Periférico').replace(/_/g, ' ').toUpperCase();
          const cMarcaMod = [c.marca, c.modelo].filter(Boolean).join(' ');
          const cInv = c.numeroInventario ? ` | No. Inv: ${c.numeroInventario}` : '';
          const cSerie = (c.numeroSerie && c.numeroSerie !== 'S/S' && c.numeroSerie !== 'N/A') ? ` | Serie: ${c.numeroSerie}` : '';
          lineas.push(`• ${cTipo}${cMarcaMod ? ` ${cMarcaMod}` : ''}${cInv}${cSerie}`);
        });
      }

      const seriesArr = [];
      if (eq.numeroSerie && eq.numeroSerie !== 'S/S' && eq.numeroSerie !== 'N/A') {
        seriesArr.push(`${tipoLabel}: ${eq.numeroSerie}`);
      }
      if (eq.componentes && eq.componentes.length > 0) {
        eq.componentes.forEach(c => {
          if (c.numeroSerie && c.numeroSerie !== 'S/S' && c.numeroSerie !== 'N/A') {
            const cTipo = (c.tipo || 'Comp').replace(/_/g, ' ').toUpperCase();
            seriesArr.push(`${cTipo}: ${c.numeroSerie}`);
          }
        });
      }
      const numeroSerieFinal = construirSerieSegura(seriesArr, eq.numeroSerie || 'S/S', 100);
      const descripcionFinal = `${titulo}\n\n${lineas.join('\n')}`;

      const activosEq = porEquipo.get(eq.id) || [];
      const claveResp = normalizarClaveIdentidad(nombreResp);
      const delActual = activosEq.filter(r => normalizarClaveIdentidad(r.nombreResguardante) === claveResp);

      if (delActual.length > 0) {
        const principal = delActual.find(r => !!r.archivoFirmado) || delActual[0];
        const sobrantes = activosEq.filter(r => r.id !== principal.id);
        if (sobrantes.length > 0) await depurarResguardosSobrantes(sobrantes);

        if (!principal.archivoFirmado) {
          const eqUpdatedMs = Math.max(
            eq.updatedAt ? new Date(eq.updatedAt).getTime() : 0,
            ...((eq.componentes || []).map(c => (c.updatedAt ? new Date(c.updatedAt).getTime() : 0)))
          );
          const resgUpdatedMs = principal.updatedAt ? new Date(principal.updatedAt).getTime() : 0;
          const fuenteMasReciente = eqUpdatedMs > resgUpdatedMs + 2000;

          const cargoNuevo = recortar(eq.cargoResponsable || principal.cargo || '', 150);
          const dirNueva = recortar(eq.direccion || principal.direccion || '', 150);
          const areaNueva = recortar(eq.direccion || principal.area || '', 150);
          const descSinc = (principal.descripcionPdf && !fuenteMasReciente)
            ? principal.descripcionPdf
            : descripcionFinal;
          const serieSinc = (principal.numeroSeriePdf && !fuenteMasReciente)
            ? principal.numeroSeriePdf
            : numeroSerieFinal;

          const cambio =
            principal.nombreResguardante !== nombreResp ||
            (principal.cargo || '') !== cargoNuevo ||
            (principal.direccion || '') !== dirNueva ||
            (principal.area || '') !== areaNueva ||
            (principal.descripcionPdf || '') !== descSinc ||
            (principal.numeroSeriePdf || '') !== serieSinc;

          if (cambio) {
            await prisma.resguardo.update({
              where: { id: principal.id },
              data: {
                descripcionPdf: descSinc,
                numeroSeriePdf: serieSinc,
                nombreResguardante: nombreResp,
                cargo: cargoNuevo,
                direccion: dirNueva,
                area: areaNueva
              }
            });
          }
        }
      } else {
        const firmadosAnteriores = activosEq.filter(r => !!r.archivoFirmado);
        const sinFirmaAnteriores = activosEq.filter(r => !r.archivoFirmado);
        if (firmadosAnteriores.length > 0) await depurarResguardosSobrantes(firmadosAnteriores);

        if (sinFirmaAnteriores.length > 0) {
          const reutilizar = sinFirmaAnteriores[0];
          if (sinFirmaAnteriores.length > 1) await depurarResguardosSobrantes(sinFirmaAnteriores.slice(1));
          await prisma.resguardo.update({
            where: { id: reutilizar.id },
            data: {
              descripcionPdf: descripcionFinal,
              numeroSeriePdf: numeroSerieFinal,
              nombreResguardante: nombreResp,
              cargo: recortar(eq.cargoResponsable || (eq.areaUbicacion ? 'Responsable de Ubicación' : ''), 150),
              direccion: recortar(eq.direccion || eq.areaUbicacion || 'Operación SITRAC-H', 150),
              area: recortar(eq.direccion || eq.areaUbicacion || 'Operación SITRAC-H', 150)
            }
          });
        } else {
          await prisma.resguardo.create({
            data: {
              tipoInventario: 'tecnologico',
              equipoTecnologicoId: eq.id,
              nombreResguardante: nombreResp,
              cargo: recortar(eq.cargoResponsable || (eq.areaUbicacion ? 'Responsable de Ubicación' : ''), 150),
              direccion: recortar(eq.direccion || eq.areaUbicacion || 'Operación SITRAC-H', 150),
              area: recortar(eq.direccion || eq.areaUbicacion || 'Operación SITRAC-H', 150),
              descripcionPdf: descripcionFinal,
              numeroSeriePdf: numeroSerieFinal,
              fechaPrestamo: new Date(),
              estado: 'Activo'
            }
          });
        }
      }
      } catch (eqErr) {
        console.warn(`Advertencia sincronizando equipo id=${eq.id}:`, eqErr.message || eqErr);
      }
    }
  } catch (err) {
    console.warn('Advertencia al sincronizar resguardos automáticos:', err);
  }
}

let ultimaSyncResguardos = 0;
const COOLDOWN_SYNC_RESGUARDOS_MS = 60 * 1000;

async function sincronizarResguardosPendientes(forzar = false) {
  const ahora = Date.now();
  if (!forzar && ultimaSyncResguardos > 0 && ahora - ultimaSyncResguardos < COOLDOWN_SYNC_RESGUARDOS_MS) {
    return;
  }
  if (syncEnProgreso) return syncEnProgreso;
  syncEnProgreso = ejecutarSincronizacionResguardos()
    .then(() => {
      ultimaSyncResguardos = Date.now();
    })
    .finally(() => {
      syncEnProgreso = null;
    });
  return syncEnProgreso;
}

async function listar(req, res) {
  try {
    const forzar = req.query.forzarSync === '1' || req.query.forzarSync === 'true';
    await sincronizarResguardosPendientes(forzar);
    const resguardos = await prisma.resguardo.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        mobiliario: true,
        equipoTecnologico: {
          include: {
            componentes: true
          }
        },
        existencia: true,
        controladorSemaforo: true
      }
    });
    ok(res, resguardos);
  } catch (error) {
    console.error('Error al listar resguardos:', error);
    fail(res, 'Error interno del servidor', 500);
  }
}

async function crear(req, res) {
  try {
    const { tipoInventario, itemId, nombreResguardante, cargo, direccion, area, observaciones, descripcionPdf, numeroSeriePdf } = req.body;
    const nombreResguardanteNorm = normalizarNombreMayus(nombreResguardante);
    
    if (!tipoInventario || !itemId || !nombreResguardanteNorm) {
      return fail(res, 'Datos incompletos', 400);
    }

    const data = {
      tipoInventario,
      nombreResguardante: recortar(nombreResguardanteNorm, 150),
      cargo: cargo ? recortar(cargo, 150) : null,
      direccion: direccion ? recortar(direccion, 150) : null,
      area: recortar(area || direccion || '', 150),
      observaciones,
      descripcionPdf,
      numeroSeriePdf: numeroSeriePdf ? recortar(numeroSeriePdf, 100) : numeroSeriePdf
    };

    if (tipoInventario === 'mobiliario') {
      data.mobiliarioId = Number(itemId);
    } else if (tipoInventario === 'tecnologico') {
      data.equipoTecnologicoId = Number(itemId);
    } else if (tipoInventario === 'herramienta' || tipoInventario === 'existencia') {
      data.existenciaId = Number(itemId);
    } else if (tipoInventario === 'semaforos') {
      data.controladorSemaforoId = Number(itemId);
    } else {
      return fail(res, 'Tipo de inventario no válido', 400);
    }

    const campoItem = {
      mobiliario: 'mobiliarioId',
      tecnologico: 'equipoTecnologicoId',
      herramienta: 'existenciaId',
      existencia: 'existenciaId',
      semaforos: 'controladorSemaforoId'
    }[tipoInventario];

    // Garantizar que un mismo bien nunca quede con 2 responsables activos al mismo tiempo
    const claveNueva = normalizarClaveIdentidad(nombreResguardanteNorm);
    const activosDelBien = await prisma.resguardo.findMany({
      where: { [campoItem]: Number(itemId), estado: 'Activo' },
      orderBy: [{ createdAt: 'desc' }],
      include: {
        mobiliario: true,
        equipoTecnologico: { include: { componentes: true } },
        existencia: true,
        controladorSemaforo: true
      }
    });

    const delMismo = activosDelBien.filter(r => normalizarClaveIdentidad(r.nombreResguardante) === claveNueva);
    const deOtros = activosDelBien.filter(r => normalizarClaveIdentidad(r.nombreResguardante) !== claveNueva);

    if (deOtros.length > 0) {
      await depurarResguardosSobrantes(deOtros);
    }

    // Mantener alineado el responsable en el inventario origen
    if (tipoInventario === 'tecnologico') {
      const updateEq = { responsable: nombreResguardanteNorm, estatus: 'Activo' };
      if (cargo) updateEq.cargoResponsable = cargo;
      if (direccion) updateEq.direccion = direccion;
      await prisma.equipoTecnologico.update({
        where: { id: Number(itemId) },
        data: updateEq
      }).catch(err => console.warn('Aviso sincronizando responsable en equipoTecnologico:', err));
    } else if (tipoInventario === 'mobiliario') {
      const updateMob = { nombreResguardante: nombreResguardanteNorm };
      if (cargo) updateMob.cargo = cargo;
      if (direccion) updateMob.direccion = direccion;
      await prisma.inventarioMobiliario.update({
        where: { id: Number(itemId) },
        data: updateMob
      }).catch(err => console.warn('Aviso sincronizando resguardante en inventarioMobiliario:', err));
    }

    if (delMismo.length > 0) {
      const principal = delMismo.find(r => !!r.archivoFirmado) || delMismo[0];
      if (delMismo.length > 1) {
        await depurarResguardosSobrantes(delMismo.filter(r => r.id !== principal.id));
      }
      return ok(res, principal, 200);
    }

    const nuevoResguardo = await prisma.resguardo.create({
      data,
      include: {
        mobiliario: true,
        equipoTecnologico: { include: { componentes: true } },
        existencia: true,
        controladorSemaforo: true
      }
    });

    ok(res, nuevoResguardo, 201);
  } catch (error) {
    console.error('Error al crear resguardo:', error);
    fail(res, 'Error interno del servidor', 500);
  }
}

async function actualizar(req, res) {
  try {
    const idNum = Number(req.params.id);
    const actual = await prisma.resguardo.findUnique({ where: { id: idNum } });
    if (!actual) {
      return fail(res, 'Resguardo no encontrado', 404);
    }

    const {
      estado,
      observaciones,
      fechaDevolucion,
      fechaPrestamo,
      nombreResguardante,
      cargo,
      direccion,
      area,
      descripcionPdf,
      numeroSeriePdf
    } = req.body;

    const data = {};
    if (estado !== undefined) data.estado = estado;
    if (observaciones !== undefined) {
      const obsTrim = observaciones === null ? null : String(observaciones).trim();
      data.observaciones = obsTrim || null;
    }

    if (estado === 'Devuelto') {
      data.fechaDevolucion = fechaDevolucion ? new Date(fechaDevolucion) : new Date();
    } else if (fechaDevolucion) {
      data.fechaDevolucion = new Date(fechaDevolucion);
    }

    if (fechaPrestamo !== undefined && fechaPrestamo !== null && String(fechaPrestamo).trim() !== '') {
      const fpStr = String(fechaPrestamo).trim();
      const parsed = /^\d{4}-\d{2}-\d{2}$/.test(fpStr)
        ? new Date(`${fpStr}T12:00:00Z`)
        : new Date(fpStr);
      if (!Number.isNaN(parsed.getTime())) {
        data.fechaPrestamo = parsed;
      }
    }

    let nombreNorm = null;
    if (nombreResguardante !== undefined) {
      nombreNorm = normalizarNombreMayus(nombreResguardante);
      if (!nombreNorm) {
        return fail(res, 'El nombre del resguardante no puede quedar vacío', 400);
      }
      data.nombreResguardante = recortar(nombreNorm, 150);
    }

    if (cargo !== undefined) {
      data.cargo = cargo ? recortar(String(cargo).trim(), 150) : null;
    }
    if (direccion !== undefined) {
      data.direccion = direccion ? recortar(String(direccion).trim(), 150) : null;
    }
    if (area !== undefined) {
      data.area = area ? recortar(String(area).trim(), 150) : null;
    } else if (direccion !== undefined) {
      data.area = data.direccion;
    }

    if (descripcionPdf !== undefined) {
      data.descripcionPdf = descripcionPdf === null ? null : String(descripcionPdf);
    }
    if (numeroSeriePdf !== undefined) {
      const snTrim = numeroSeriePdf === null ? '' : String(numeroSeriePdf).trim();
      data.numeroSeriePdf = snTrim ? recortar(snTrim, 100) : null;
    }

    // Sincronizar cambios de resguardante/cargo/dirección hacia el inventario origen ANTES de actualizar el resguardo
    // para que resguardo.updatedAt quede >= equipo/mobiliario.updatedAt y no se sobreescriban ediciones manuales del Word.
    const esDevolucion = estado === 'Devuelto';
    if (!esDevolucion && actual.estado === 'Activo' && (nombreNorm !== null || cargo !== undefined || direccion !== undefined)) {
      if (actual.equipoTecnologicoId) {
        const updateEq = {};
        if (nombreNorm !== null) updateEq.responsable = recortar(nombreNorm, 100);
        if (cargo !== undefined) updateEq.cargoResponsable = cargo ? recortar(String(cargo).trim(), 100) : null;
        if (direccion !== undefined) updateEq.direccion = direccion ? recortar(String(direccion).trim(), 150) : null;

        if (Object.keys(updateEq).length > 0) {
          await prisma.equipoTecnologico.update({
            where: { id: actual.equipoTecnologicoId },
            data: updateEq
          }).catch(err => console.warn('Aviso sincronizando edición hacia equipoTecnologico:', err));

          // Mantener alineados también los periféricos vinculados del kit
          await prisma.equipoTecnologico.updateMany({
            where: { equipoPrincipalId: actual.equipoTecnologicoId },
            data: updateEq
          }).catch(err => console.warn('Aviso sincronizando edición hacia periféricos:', err));
        }
      }
      if (actual.mobiliarioId) {
        const updateMob = {};
        if (nombreNorm !== null) updateMob.nombreResguardante = recortar(nombreNorm, 150);
        if (cargo !== undefined) updateMob.cargo = cargo ? recortar(String(cargo).trim(), 150) : null;
        if (direccion !== undefined) updateMob.direccion = direccion ? recortar(String(direccion).trim(), 150) : null;

        if (Object.keys(updateMob).length > 0) {
          await prisma.inventarioMobiliario.update({
            where: { id: actual.mobiliarioId },
            data: updateMob
          }).catch(err => console.warn('Aviso sincronizando edición hacia inventarioMobiliario:', err));
        }
      }
    }

    data.updatedAt = new Date();

    const resguardoActualizado = await prisma.resguardo.update({
      where: { id: idNum },
      data,
      include: {
        mobiliario: true,
        equipoTecnologico: { include: { componentes: true } },
        existencia: true,
        controladorSemaforo: true
      }
    });

    // Si se marca como Devuelto, regresar el equipo tecnológico a Stock y quitar el responsable
    if (estado === 'Devuelto') {
      if (resguardoActualizado.equipoTecnologicoId) {
        await prisma.equipoTecnologico.update({
          where: { id: resguardoActualizado.equipoTecnologicoId },
          data: {
            estatus: 'Stock',
            responsable: null,
            cargoResponsable: null
          }
        }).catch(err => console.warn('Error regresando equipo a Stock:', err));

        // Regresar también los periféricos vinculados a Stock y limpiar su responsable
        await prisma.equipoTecnologico.updateMany({
          where: { equipoPrincipalId: resguardoActualizado.equipoTecnologicoId },
          data: {
            estatus: 'Stock',
            responsable: null,
            cargoResponsable: null
          }
        }).catch(err => console.warn('Error regresando periféricos a Stock:', err));
      }
      if (resguardoActualizado.mobiliarioId) {
        await prisma.inventarioMobiliario.update({
          where: { id: resguardoActualizado.mobiliarioId },
          data: {
            nombreResguardante: null,
            cargo: null
          }
        }).catch(err => console.warn('Error regresando mobiliario:', err));
      }
    }

    ok(res, resguardoActualizado);
  } catch (error) {
    console.error('Error al actualizar resguardo:', error);
    fail(res, 'Error interno del servidor', 500);
  }
}

async function subirFirmado(req, res) {
  try {
    const id = Number(req.params.id);
    if (!req.file) return fail(res, 'Selecciona un archivo PDF del resguardo firmado', 400);

    const actual = await prisma.resguardo.findUnique({ where: { id } });
    if (!actual) {
      borrarArchivo(req.file.filename);
      return fail(res, 'Resguardo no encontrado', 404);
    }

    const actualizado = await prisma.resguardo.update({
      where: { id },
      data: {
        archivoFirmado: req.file.filename,
        archivoFirmadoMime: 'application/pdf',
        fechaFirmado: new Date()
      },
      include: {
        mobiliario: true,
        equipoTecnologico: { include: { componentes: true } },
        existencia: true,
        controladorSemaforo: true
      }
    });

    await borrarArchivoSiNoReferenciado(actual.archivoFirmado);
    ok(res, actualizado);
  } catch (error) {
    console.error('Error al subir resguardo firmado:', error);
    fail(res, 'Error interno del servidor', 500);
  }
}

// Sube UN SOLO archivo PDF consolidado y lo vincula a múltiples resguardos sin duplicar archivos en disco
async function subirFirmadoLote(req, res) {
  try {
    if (!req.file) return fail(res, 'Selecciona un archivo PDF del resguardo firmado', 400);

    let ids = [];
    try {
      const rawIds = req.body.ids;
      if (Array.isArray(rawIds)) {
        ids = rawIds.map(Number).filter(n => Number.isInteger(n) && n > 0);
      } else if (typeof rawIds === 'string' && rawIds.trim()) {
        const parsed = rawIds.trim().startsWith('[') ? JSON.parse(rawIds) : rawIds.split(',');
        ids = parsed.map(Number).filter(n => Number.isInteger(n) && n > 0);
      }
    } catch {
      ids = [];
    }

    ids = [...new Set(ids)];
    if (ids.length === 0) {
      borrarArchivo(req.file.filename);
      return fail(res, 'Debes indicar al menos un resguardo para asociar el PDF', 400);
    }

    const existentes = await prisma.resguardo.findMany({
      where: { id: { in: ids } },
      select: { id: true, archivoFirmado: true }
    });

    if (existentes.length === 0) {
      borrarArchivo(req.file.filename);
      return fail(res, 'No se encontraron resguardos válidos', 404);
    }

    const idsValidos = existentes.map(r => r.id);
    const archivosAnteriores = [...new Set(existentes.map(r => r.archivoFirmado).filter(Boolean))];
    const fechaAhora = new Date();

    await prisma.resguardo.updateMany({
      where: { id: { in: idsValidos } },
      data: {
        archivoFirmado: req.file.filename,
        archivoFirmadoMime: 'application/pdf',
        fechaFirmado: fechaAhora
      }
    });

    const actualizados = await prisma.resguardo.findMany({
      where: { id: { in: idsValidos } },
      include: {
        mobiliario: true,
        equipoTecnologico: { include: { componentes: true } },
        existencia: true,
        controladorSemaforo: true
      }
    });

    for (const anterior of archivosAnteriores) {
      if (anterior !== req.file.filename) {
        await borrarArchivoSiNoReferenciado(anterior);
      }
    }

    ok(res, actualizados);
  } catch (error) {
    console.error('Error al subir resguardo firmado en lote:', error);
    if (req.file?.filename) borrarArchivo(req.file.filename);
    fail(res, 'Error interno del servidor', 500);
  }
}

async function obtenerFirmado(req, res) {
  try {
    const resguardo = await prisma.resguardo.findUnique({ where: { id: Number(req.params.id) } });
    if (!resguardo || !resguardo.archivoFirmado) return fail(res, 'Sin archivo firmado', 404);

    const ruta = path.join(uploadsDir, path.basename(resguardo.archivoFirmado));
    if (!fs.existsSync(ruta)) return fail(res, 'Archivo no encontrado', 404);

    res.removeHeader('X-Frame-Options');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Content-Type', 'application/pdf');
    const nombreLimpio = `Resguardo_Firmado_${(resguardo.nombreResguardante || 'sitrach').replace(/\s+/g, '_')}.pdf`;

    if (req.query.download === '1') {
      res.download(ruta, nombreLimpio);
      return;
    }

    res.setHeader('Content-Disposition', `attachment; filename="${nombreLimpio}"`);
    res.sendFile(ruta);
  } catch (error) {
    console.error('Error al obtener resguardo firmado:', error);
    fail(res, 'Error interno del servidor', 500);
  }
}

async function eliminarFirmado(req, res) {
  try {
    const id = Number(req.params.id);
    const actual = await prisma.resguardo.findUnique({ where: { id } });
    if (!actual) return fail(res, 'Resguardo no encontrado', 404);

    const actualizado = await prisma.resguardo.update({
      where: { id },
      data: { archivoFirmado: null, archivoFirmadoMime: null, fechaFirmado: null },
      include: {
        mobiliario: true,
        equipoTecnologico: { include: { componentes: true } },
        existencia: true,
        controladorSemaforo: true
      }
    });
    await borrarArchivoSiNoReferenciado(actual.archivoFirmado);
    ok(res, actualizado);
  } catch (error) {
    console.error('Error al eliminar resguardo firmado:', error);
    fail(res, 'Error interno del servidor', 500);
  }
}

async function eliminarFirmadoLote(req, res) {
  try {
    const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const ids = [...new Set(rawIds.map(Number).filter(n => Number.isInteger(n) && n > 0))];
    if (ids.length === 0) return fail(res, 'Debes indicar al menos un resguardo', 400);

    const existentes = await prisma.resguardo.findMany({
      where: { id: { in: ids } },
      select: { id: true, archivoFirmado: true }
    });
    const archivosAnteriores = [...new Set(existentes.map(r => r.archivoFirmado).filter(Boolean))];

    await prisma.resguardo.updateMany({
      where: { id: { in: ids } },
      data: { archivoFirmado: null, archivoFirmadoMime: null, fechaFirmado: null }
    });

    const actualizados = await prisma.resguardo.findMany({
      where: { id: { in: ids } },
      include: {
        mobiliario: true,
        equipoTecnologico: { include: { componentes: true } },
        existencia: true,
        controladorSemaforo: true
      }
    });

    for (const anterior of archivosAnteriores) {
      await borrarArchivoSiNoReferenciado(anterior);
    }

    ok(res, actualizados);
  } catch (error) {
    console.error('Error al eliminar resguardos firmados en lote:', error);
    fail(res, 'Error interno del servidor', 500);
  }
}

async function generarPDF(req, res) {
  // Placeholder pending the user's PDF base
  fail(res, 'Generación de PDF en desarrollo', 501);
}

module.exports = {
  listar,
  crear,
  actualizar,
  subirFirmado,
  subirFirmadoLote,
  obtenerFirmado,
  eliminarFirmado,
  eliminarFirmadoLote,
  generarPDF
};
