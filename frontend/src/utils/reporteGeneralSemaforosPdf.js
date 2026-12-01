import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import logoSitrachSrc from '../assets/logoSSS.png'
import escudoHidalgoSrc from '../assets/escudo_hidalgo.png'

const VINO = [105, 27, 49]
const DORADO = [188, 149, 91]
const GRIS_TEXTO = [51, 65, 85]
const GRIS_SUAVE = [100, 116, 139]

const normalizarTexto = (val) =>
  String(val || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

const esEstadoNegativo = (val) => {
  const s = normalizarTexto(val)
  if (!s) return false

  // Valores explícitamente positivos o neutrales que nunca representan daño/falla
  if ([
    'no aplica',
    'n/a',
    'na',
    'sin registrar',
    'ninguno',
    'si',
    'buena',
    'bueno',
    'correcto',
    'correcta',
    'operando',
    'operativo',
    'operativa',
    'funciona',
    'si, funciona',
    'instalada',
    'instalado',
    'presente',
    'conectado',
    'conectada',
    'sin fallas',
    'sin falla'
  ].includes(s)) {
    return false
  }

  if (s === 'no') return true

  return [
    'danado',
    'danada',
    'faltante',
    'fuera de servicio',
    'inoperativo',
    'inoperativa',
    'sin operar',
    'falla',
    'desconectado',
    'desconectada',
    'no tiene',
    'no funciona',
    'incompleta',
    'incompleto',
    'mal estado',
    'mala',
    'malo',
    'sin tapa',
    'rota',
    'roto',
    'falsa',
    'floja',
    'flojo'
  ].some((k) => s === k || s.includes(k))
}

const cargarImagenBase64 = (src) =>
  new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'Anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0)
        resolve(canvas.toDataURL('image/png'))
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = src
  })

const dibujarEncabezadoOficial = (doc, { logoSitrach, logoHidalgo, alcanceTexto, usuario }) => {
  const pageWidth = doc.internal.pageSize.getWidth()

  // Franjas superiores institucionales
  doc.setFillColor(...VINO)
  doc.rect(0, 0, pageWidth, 4, 'F')
  doc.setFillColor(...DORADO)
  doc.rect(0, 4, pageWidth, 0.8, 'F')

  // Logos laterales sobre fondo blanco
  if (logoSitrach) doc.addImage(logoSitrach, 'PNG', 14, 7.5, 14, 14)
  if (logoHidalgo) doc.addImage(logoHidalgo, 'PNG', pageWidth - 26, 7.5, 12, 14)

  // Título y subtítulo centrados
  doc.setTextColor(...VINO)
  doc.setFontSize(13)
  doc.setFont(undefined, 'bold')
  doc.text('REPORTE GENERAL DE INVENTARIO Y DIAGNÓSTICO SEMAFÓRICO', pageWidth / 2, 13.5, { align: 'center' })

  doc.setTextColor(...DORADO)
  doc.setFontSize(7.5)
  doc.setFont(undefined, 'normal')
  doc.text('SITRAC-H — SISTEMA INTELIGENTE DE TRÁNSITO, RESGUARDO Y AUTOMATIZACIÓN DE CONTROL', pageWidth / 2, 18.5, { align: 'center' })

  // Tarjeta de metadatos en 3 columnas (proporciones optimizadas para 1 línea)
  const cardY = 22.5
  const cardH = 13
  const cardW = pageWidth - 28
  doc.setFillColor(248, 250, 252)
  doc.setDrawColor(203, 213, 225)
  doc.setLineWidth(0.3)
  doc.roundedRect(14, cardY, cardW, cardH, 2, 2, 'FD')

  const fechaTexto = new Date().toLocaleString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })

  const bloques = [
    { label: 'ALCANCE DEL DIAGNÓSTICO', valor: alcanceTexto, ratio: 0.44 },
    { label: 'FECHA Y HORA DE EMISIÓN', valor: fechaTexto, ratio: 0.30 },
    { label: 'EMITIDO POR', valor: usuario || 'Administrador SITRAC-H', ratio: 0.26 }
  ]

  let cursorX = 14
  bloques.forEach((b, idx) => {
    const colW = cardW * b.ratio
    const x = cursorX + 3.5
    if (idx > 0) {
      doc.setDrawColor(226, 232, 240)
      doc.line(cursorX, cardY + 2.2, cursorX, cardY + cardH - 2.2)
    }
    doc.setFontSize(6.3)
    doc.setFont(undefined, 'bold')
    doc.setTextColor(...GRIS_SUAVE)
    doc.text(b.label, x, cardY + 4.7)

    doc.setFontSize(8)
    doc.setFont(undefined, 'bold')
    doc.setTextColor(15, 23, 42)
    doc.text(String(b.valor || '—'), x, cardY + 9.8, { maxWidth: colW - 7 })
    cursorX += colW
  })

  return cardY + cardH + 4.5
}

const dibujarBarraSeccion = (doc, y, titulo, detalleDerecha = '') => {
  const pageWidth = doc.internal.pageSize.getWidth()
  const barW = pageWidth - 28
  const barH = 6.8

  doc.setFillColor(...VINO)
  doc.rect(14, y, barW, barH, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFontSize(8.5)
  doc.setFont(undefined, 'bold')
  doc.text(titulo, 17, y + 4.7)

  if (detalleDerecha) {
    doc.setFontSize(7.4)
    doc.setFont(undefined, 'normal')
    doc.setTextColor(245, 236, 220)
    doc.text(detalleDerecha, 14 + barW - 3, y + 4.6, { align: 'right' })
  }

  return y + barH + 2.8
}

const asegurarEspacio = (doc, currentY, requeridoMm) => {
  const pageHeight = doc.internal.pageSize.getHeight()
  if (currentY + requeridoMm > pageHeight - 15) {
    doc.addPage()
    return 11
  }
  return currentY
}

const agregarPiesDePagina = (doc) => {
  const totalPaginas = doc.internal.getNumberOfPages()
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()

  for (let i = 1; i <= totalPaginas; i++) {
    doc.setPage(i)

    // Franja superior institucional también en páginas 2..N (incluidas las creadas por autoTable)
    if (i >= 2) {
      doc.setFillColor(...VINO)
      doc.rect(0, 0, pageWidth, 3, 'F')
      doc.setFillColor(...DORADO)
      doc.rect(0, 3, pageWidth, 0.7, 'F')
    }

    doc.setFillColor(...DORADO)
    doc.rect(0, pageHeight - 7.5, pageWidth, 0.6, 'F')
    doc.setFillColor(...VINO)
    doc.rect(0, pageHeight - 6.9, pageWidth, 6.9, 'F')

    doc.setTextColor(255, 255, 255)
    doc.setFontSize(7.2)
    doc.setFont(undefined, 'normal')
    doc.text('SITRAC-H · Reporte General de Inventario y Diagnóstico Semafórico (Clasificación Técnica)', 14, pageHeight - 2.5)
    doc.setFont(undefined, 'bold')
    doc.text(`Página ${i} de ${totalPaginas}`, pageWidth - 14, pageHeight - 2.5, { align: 'right' })
  }
}

/**
 * Calcula existencias disponibles en almacén de semáforos (excluyendo dañadas / reemplazadas)
 */
const calcularStockDisponible = (existencias = []) => {
  const disponibles = (existencias || []).filter((item) => {
    const nombre = normalizarTexto(item?.nombre)
    const estado = normalizarTexto(item?.estadoFisico)
    const cant = Number(item?.cantidad) || 0
    if (cant <= 0) return false
    if (nombre.includes('reemplazada') || nombre.includes('reemplazado')) return false
    if (['danado', 'danada', 'reparacion', 'en reparacion', 'mal estado'].includes(estado)) return false
    return true
  })

  const sumarPor = (predicado) =>
    disponibles.reduce((acc, item) => {
      const texto = normalizarTexto(`${item.nombre || ''} ${item.modelo || ''} ${item.categoria || ''}`)
      return predicado(texto, normalizarTexto(item.nombre)) ? acc + (Number(item.cantidad) || 0) : acc
    }, 0)

  const esLedEspecial = (n) =>
    n.includes('flecha') || n.includes('bici') || n.includes('bus') || n.includes('reloj') || n.includes('pantalla')

  return {
    obtenerPorConcepto: (claveConcepto) => {
      const k = normalizarTexto(claveConcepto)

      // LEDs básicos
      if (k === 'led rojo') {
        return sumarPor((_, n) => n.includes('led') && (n.includes('rojo') || n.includes('roja')) && !esLedEspecial(n))
      }
      if (k === 'led amarillo' || k === 'led ambar') {
        return sumarPor((_, n) => n.includes('led') && (n.includes('amarill') || n.includes('ambar')) && !esLedEspecial(n))
      }
      if (k === 'led verde') {
        return sumarPor((_, n) => n.includes('led') && n.includes('verd') && !esLedEspecial(n))
      }

      // LEDs flechas
      if (k === 'led flecha verde') {
        return sumarPor((_, n) => n.includes('flecha') && n.includes('verd'))
      }
      if (k === 'led flecha roja') {
        return sumarPor((_, n) => n.includes('flecha') && (n.includes('roj')))
      }
      if (k === 'led flecha ambar') {
        return sumarPor((_, n) => n.includes('flecha') && (n.includes('ambar') || n.includes('amarill')))
      }

      // Otros LEDs especiales (bicicleta, bus, reloj)
      if (k.startsWith('led bicicleta')) {
        const col = k.includes('verd') ? 'verd' : k.includes('roj') ? 'roj' : 'amarill'
        return sumarPor((_, n) => n.includes('bici') && n.includes(col))
      }
      if (k.startsWith('led bus')) {
        const col = k.includes('verd') ? 'verd' : k.includes('roj') ? 'roj' : 'amarill'
        return sumarPor((_, n) => n.includes('bus') && n.includes(col))
      }
      if (k.startsWith('led reloj')) {
        const col = k.includes('verd') ? 'verd' : k.includes('roj') ? 'roj' : 'amarill'
        return sumarPor((_, n) => n.includes('reloj') && n.includes(col))
      }

      // Equipos y componentes
      if (k === 'pantalla led') return sumarPor((_, n) => n.includes('pantalla'))
      if (k === 'modulo peatonal') return sumarPor((_, n) => n.includes('peatonal'))
      if (k === 'modulo audible') return sumarPor((_, n) => n.includes('audible'))
      if (k === 'tarjeta de conflictos') return sumarPor((_, n) => n.includes('conflicto'))
      if (k === 'fuente de poder / supresor') return sumarPor((_, n) => n.includes('fuente') || n.includes('supresor'))
      if (k === 'switch de fibra') return sumarPor((_, n) => n.includes('switch'))
      if (k === 'receptor / cable de fibra optica') return sumarPor((_, n) => n.includes('fibra'))
      if (k === 'modulo / antena gps') return sumarPor((_, n) => n.includes('gps'))
      if (k === 'interruptor principal') return sumarPor((_, n) => n.includes('interruptor'))
      if (k === 'tapa de registro de poste') return sumarPor((_, n) => n.includes('tapa') && n.includes('registro'))
      if (k === 'tapa de cableado de gabinete') return sumarPor((_, n) => n.includes('tapa') && n.includes('cable'))
      if (k === 'tornilleria de base') return sumarPor((_, n) => n.includes('tornill'))

      // Obra civil / estructura (no manejado en almacén de refacciones)
      return 0
    }
  }
}

export const generarReporteGeneralSemaforosPDF = async ({
  controladores = [],
  existencias = [],
  normalizarPostesDetalle,
  obtenerConfigColorLed,
  filtroTexto = '',
  usuario = ''
}) => {
  const stock = calcularStockDisponible(existencias)

  // Acumuladores globales
  const modelosControladorSet = new Set()
  const postesPorModelo = {} // { modelo: { modelo, vehiculares, peatonales, total, buenEstado, conDetalle } }
  const cabezalesPorModelo = {} // { modelo: { modelo, luces3, luces4, pantallas, total, conFalla } }
  const ledsPorColor = {} // { label: { label, instalados, funcionando, fundidos } }

  const ledsFundidosDetalle = [] // [{ crucero, poste, ubicacion, cabezal, led, concepto }]
  const otrosDefectosDetalle = [] // [{ crucero, elemento, ubicacion, tipoAtencion, concepto }]
  const demandaMateriales = {} // { concepto: { concepto, esObra, requeridas, cruceros: Set } }
  const mantenimientoInterno = {} // { concepto: { concepto, cantidad, cruceros: Set } }
  const resumenPorCrucero = []

  let totalPostes = 0
  let totalPostesVehiculares = 0
  let totalPostesPeatonales = 0
  let totalCabezales3L = 0
  let totalCabezales4L = 0
  let totalPantallas = 0
  let totalLedsInstalados = 0
  let totalLedsFuncionando = 0
  let totalLedsFundidos = 0
  let totalPeatonales = 0
  let totalAudibles = 0
  let totalVideodetectoras = 0
  let totalRegistrosDanados = 0

  const registrarMaterial = (concepto, crucero, esObra = false, cantidad = 1) => {
    if (!demandaMateriales[concepto]) {
      demandaMateriales[concepto] = { concepto, esObra, requeridas: 0, cruceros: new Set() }
    }
    demandaMateriales[concepto].requeridas += cantidad
    if (crucero) demandaMateriales[concepto].cruceros.add(crucero)
  }

  const registrarMantenimientoInterno = (concepto, crucero, cantidad = 1) => {
    if (!mantenimientoInterno[concepto]) {
      mantenimientoInterno[concepto] = { concepto, cantidad: 0, cruceros: new Set() }
    }
    mantenimientoInterno[concepto].cantidad += cantidad
    if (crucero) mantenimientoInterno[concepto].cruceros.add(crucero)
  }

  const registrarLed = (colorLabel, funciona) => {
    if (!ledsPorColor[colorLabel]) {
      ledsPorColor[colorLabel] = { label: colorLabel, instalados: 0, funcionando: 0, fundidos: 0 }
    }
    ledsPorColor[colorLabel].instalados += 1
    totalLedsInstalados += 1
    if (funciona) {
      ledsPorColor[colorLabel].funcionando += 1
      totalLedsFuncionando += 1
    } else {
      ledsPorColor[colorLabel].fundidos += 1
      totalLedsFundidos += 1
    }
  }

  const registrarCabezal = (modelo, tipo, tieneFalla) => {
    const mod = String(modelo || (tipo === 'pantalla' ? 'Semáforo de pantalla LED' : 'Sin modelo')).trim()
    if (!cabezalesPorModelo[mod]) {
      cabezalesPorModelo[mod] = { modelo: mod, luces3: 0, luces4: 0, pantallas: 0, total: 0, conFalla: 0 }
    }
    if (tipo === '3L') cabezalesPorModelo[mod].luces3 += 1
    else if (tipo === '4L') cabezalesPorModelo[mod].luces4 += 1
    else if (tipo === 'pantalla') cabezalesPorModelo[mod].pantallas += 1
    cabezalesPorModelo[mod].total += 1
    if (tieneFalla) cabezalesPorModelo[mod].conFalla += 1
  }

  controladores.forEach((ctrl) => {
    const cruceroNombre = ctrl.crucero?.nombre || `Crucero #${ctrl.cruceroId || ctrl.id}`
    if (ctrl.modelo) modelosControladorSet.add(ctrl.modelo)

    const postes = normalizarPostesDetalle(ctrl.postesDetalle, ctrl)

    let cPostes = 0
    let cCabezales = 0
    let cLedsTot = 0
    let cLedsOp = 0
    let cFallas = 0

    postes.forEach((poste, pIdx) => {
      cPostes += 1
      totalPostes += 1

      const esPeatonal = poste.tipoPoste === 'peatonal'
      if (esPeatonal) totalPostesPeatonales += 1
      else totalPostesVehiculares += 1

      const modeloPoste = String(poste.modeloPoste || (esPeatonal ? 'MP-01' : 'Sin modelo')).trim()
      if (!postesPorModelo[modeloPoste]) {
        postesPorModelo[modeloPoste] = {
          modelo: modeloPoste,
          vehiculares: 0,
          peatonales: 0,
          total: 0,
          buenEstado: 0,
          conDetalle: 0,
          tapaFaltante: 0,
          tapaDanada: 0,
          cimentacion: 0
        }
      }
      postesPorModelo[modeloPoste].total += 1
      if (esPeatonal) postesPorModelo[modeloPoste].peatonales += 1
      else postesPorModelo[modeloPoste].vehiculares += 1

      const ubicPoste = [poste.ubicacionPoste, poste.coordenadas && poste.coordenadas !== poste.ubicacionPoste ? poste.coordenadas : '']
        .filter(Boolean)
        .join(' · ') || 'Sin ubicación registrada'
      const etiquetaPoste = `Poste #${poste.id || pIdx + 1} (${modeloPoste})`

      // Revisión física del poste
      let posteTieneDetalle = false
      const tapaReg = poste.tapaRegistro || poste.estadoTapaRegistro
      if (esEstadoNegativo(tapaReg)) {
        posteTieneDetalle = true
        cFallas += 1
        const tapaNorm = normalizarTexto(tapaReg)
        if (tapaNorm.includes('faltante') || tapaNorm.includes('sin tapa') || tapaNorm === 'no') {
          postesPorModelo[modeloPoste].tapaFaltante += 1
        } else {
          postesPorModelo[modeloPoste].tapaDanada += 1
        }
        const concepto = 'Tapa de Registro de Poste'
        registrarMaterial(concepto, cruceroNombre, false, 1)
        otrosDefectosDetalle.push({
          crucero: cruceroNombre,
          elemento: `Tapa de registro (${tapaReg})`,
          ubicacion: `${etiquetaPoste} — ${ubicPoste}`,
          concepto,
          esInterno: false
        })
      }

      if (esEstadoNegativo(poste.cimientoCompleto)) {
        posteTieneDetalle = true
        cFallas += 1
        postesPorModelo[modeloPoste].cimentacion += 1
        const concepto = 'Cimentación / Espárragos de Poste'
        const detalleEsp = poste.cimientoCuantosEsparragos ? ` (${poste.cimientoCuantosEsparragos})` : ''
        registrarMaterial(concepto, cruceroNombre, true, 1)
        otrosDefectosDetalle.push({
          crucero: cruceroNombre,
          elemento: `Cimentación incompleta${detalleEsp}`,
          ubicacion: `${etiquetaPoste} — ${ubicPoste}`,
          concepto,
          esInterno: false
        })
      }

      if (posteTieneDetalle) postesPorModelo[modeloPoste].conDetalle += 1
      else postesPorModelo[modeloPoste].buenEstado += 1

      // Cabezales vehiculares (LED o Pantalla LED)
      if (!esPeatonal) {
        const tipoCab = poste.tipoCabezal || 'LED'
        if (tipoCab === 'LED') {
          const grupos = Array.isArray(poste.cabezalesGrupos) ? poste.cabezalesGrupos : []
          grupos.forEach((grupo, gIdx) => {
            const numLeds = Math.max(0, Number(grupo.numLeds) || 0)
            if (numLeds === 0) return

            cCabezales += 1
            if (numLeds === 3) totalCabezales3L += 1
            else if (numLeds === 4) totalCabezales4L += 1

            const leds = Array.isArray(grupo.leds) ? grupo.leds.slice(0, numLeds) : []
            let cabTieneFalla = false

            leds.forEach((led, lIdx) => {
              const cfg = obtenerConfigColorLed(led?.color)
              if (cfg.valor === 'Ninguno') return

              const funciona = !esEstadoNegativo(led?.estado || 'Funciona')
              registrarLed(cfg.label, funciona)
              cLedsTot += 1
              if (funciona) {
                cLedsOp += 1
              } else {
                cabTieneFalla = true
                cFallas += 1
                const concepto = `LED ${cfg.label}`
                registrarMaterial(concepto, cruceroNombre, false, 1)
                ledsFundidosDetalle.push({
                  crucero: cruceroNombre,
                  poste: etiquetaPoste,
                  ubicacion: ubicPoste,
                  cabezal: `Cabezal #${gIdx + 1} (${grupo.modelo || 'LV-1'} · ${numLeds} luces)`,
                  led: `Luz ${led?.numero || lIdx + 1}: ${cfg.label}`,
                  concepto
                })
              }
            })

            const tipoKey = numLeds === 3 ? '3L' : (numLeds === 4 ? '4L' : `${numLeds}L`)
            registrarCabezal(grupo.modelo || (numLeds === 3 ? 'LV-1' : 'LV-6'), tipoKey, cabTieneFalla)
          })
        } else if (tipoCab === 'Pantalla LED') {
          const pantallas = Array.isArray(poste.pantallasLista) ? poste.pantallasLista : []
          pantallas.forEach((pz, pzIdx) => {
            cCabezales += 1
            totalPantallas += 1
            const falla = esEstadoNegativo(pz?.estado || 'Funciona')
            registrarCabezal('Semáforo de pantalla LED', 'pantalla', falla)
            if (falla) {
              cFallas += 1
              const concepto = 'Pantalla LED'
              registrarMaterial(concepto, cruceroNombre, false, 1)
              otrosDefectosDetalle.push({
                crucero: cruceroNombre,
                elemento: `Pantalla LED #${pz?.numero || pzIdx + 1} (No funciona)`,
                ubicacion: `${etiquetaPoste} — ${ubicPoste}`,
                concepto,
                esInterno: false
              })
            }
          })
        }
      }

      // Peatonales
      if (poste.tienePeatonal) {
        const pLista = Array.isArray(poste.peatonalesLista) ? poste.peatonalesLista : []
        pLista.forEach((pt, ptIdx) => {
          totalPeatonales += 1
          if (esEstadoNegativo(pt?.estado)) {
            cFallas += 1
            const concepto = 'Módulo Peatonal'
            registrarMaterial(concepto, cruceroNombre, false, 1)
            otrosDefectosDetalle.push({
              crucero: cruceroNombre,
              elemento: `Peatonal #${ptIdx + 1} (${pt.estado})`,
              ubicacion: `${etiquetaPoste} · ${pt.sentido || ubicPoste}`,
              concepto,
              esInterno: false
            })
          }
        })
      }

      // Audibles (usar audiblesLista ya sincronizada por normalizarPostesDetalle para evitar duplicados)
      if (poste.tieneAudible) {
        const aLista = Array.isArray(poste.audiblesLista) ? poste.audiblesLista : []
        aLista.forEach((au, auIdx) => {
          totalAudibles += 1
          if (esEstadoNegativo(au?.estado)) {
            cFallas += 1
            const concepto = 'Módulo Audible'
            registrarMaterial(concepto, cruceroNombre, false, 1)
            otrosDefectosDetalle.push({
              crucero: cruceroNombre,
              elemento: `Audible #${auIdx + 1} (${au.estado})`,
              ubicacion: `${etiquetaPoste} · ${au.sentido || ubicPoste}`,
              concepto,
              esInterno: false
            })
          }
        })
      }

      // Videodetectoras
      if (poste.tieneCamara) {
        const cantCam = Math.max(1, parseInt(poste.camaraCantidad, 10) || 1)
        totalVideodetectoras += cantCam
      }
    })

    // Si el controlador no tenía postes en postesDetalle pero sí conteos legacy
    if (postes.length === 0) {
      const s3 = Number(ctrl.semaforos3Luces) || 0
      const s4 = Number(ctrl.semaforos4Luces) || 0
      totalCabezales3L += s3
      totalCabezales4L += s4
      cCabezales += s3 + s4
      if (s3 > 0) {
        for (let i = 0; i < s3; i++) registrarCabezal('LV-1 (Legacy)', '3L', false)
      }
      if (s4 > 0) {
        for (let i = 0; i < s4; i++) registrarCabezal('LV-6 (Legacy)', '4L', false)
      }
      const lv = Number(ctrl.totalLedsVerdes) || 0
      const lr = Number(ctrl.totalLedsRojos) || 0
      const la = Number(ctrl.totalLedsAmarillos) || 0
      const fv = Number(ctrl.totalFlechasVerdes) || 0
      const fr = Number(ctrl.totalFlechasRojas) || 0
      for (let i = 0; i < lv; i++) { registrarLed('Verde', true); cLedsTot++; cLedsOp++ }
      for (let i = 0; i < lr; i++) { registrarLed('Rojo', true); cLedsTot++; cLedsOp++ }
      for (let i = 0; i < la; i++) { registrarLed('Amarillo', true); cLedsTot++; cLedsOp++ }
      for (let i = 0; i < fv; i++) { registrarLed('Flecha Verde', true); cLedsTot++; cLedsOp++ }
      for (let i = 0; i < fr; i++) { registrarLed('Flecha Roja', true); cLedsTot++; cLedsOp++ }
    }

    // Registros de piso dañados
    const regDanados = Number(ctrl.registrosPisoDanados) || 0
    if (regDanados > 0) {
      totalRegistrosDanados += regDanados
      cFallas += regDanados
      const concepto = 'Registro de Piso Dañado'
      registrarMaterial(concepto, cruceroNombre, true, regDanados)
      let coordsList = []
      if (Array.isArray(ctrl.registrosPisoCoordenadas)) coordsList = ctrl.registrosPisoCoordenadas
      else if (typeof ctrl.registrosPisoCoordenadas === 'string') {
        try { coordsList = JSON.parse(ctrl.registrosPisoCoordenadas) } catch { coordsList = [] }
      }
      const coordsTxt = coordsList
        .map((c) => (typeof c === 'string' ? c : c?.coordenadas))
        .filter(Boolean)
        .join(' | ')
      otrosDefectosDetalle.push({
        crucero: cruceroNombre,
        elemento: `Registros de piso dañados (${regDanados})`,
        ubicacion: coordsTxt || 'Sin coordenadas registradas',
        concepto,
        esInterno: false
      })
    }

    // Inspección exterior del gabinete
    if (esEstadoNegativo(ctrl.cimientoCompleto)) {
      cFallas += 1
      const concepto = 'Cimentación de Gabinete'
      registrarMaterial(concepto, cruceroNombre, true, 1)
      otrosDefectosDetalle.push({
        crucero: cruceroNombre,
        elemento: 'Cimentación de gabinete incompleta',
        ubicacion: ctrl.cimientoCuantosDados ? `Dados: ${ctrl.cimientoCuantosDados}` : 'Base del controlador',
        concepto,
        esInterno: false
      })
    }
    if (esEstadoNegativo(ctrl.tapaCableado)) {
      cFallas += 1
      const concepto = 'Tapa de Cableado de Gabinete'
      registrarMaterial(concepto, cruceroNombre, false, 1)
      otrosDefectosDetalle.push({
        crucero: cruceroNombre,
        elemento: 'Tapa de cableado faltante / dañada',
        ubicacion: 'Gabinete del controlador',
        concepto,
        esInterno: false
      })
    }
    if (esEstadoNegativo(ctrl.tornilleriaBaseCompleta)) {
      cFallas += 1
      const concepto = 'Tornillería de Base'
      registrarMaterial(concepto, cruceroNombre, false, 1)
      otrosDefectosDetalle.push({
        crucero: cruceroNombre,
        elemento: 'Tornillería de base incompleta',
        ubicacion: ctrl.tornilleriaCuantosTornillos ? `Detalle: ${ctrl.tornilleriaCuantosTornillos}` : 'Base del controlador',
        concepto,
        esInterno: false
      })
    }

    // Electrónica interna y energía
    const checksElectronica = [
      { val: ctrl.tarjetaConflictosEstado, nombre: 'Tarjeta de Conflictos', concepto: 'Tarjeta de Conflictos' },
      { val: ctrl.switchFibraFuentePoder, nombre: 'Fuente de Poder (Switch)', concepto: 'Fuente de Poder / Supresor' },
      { val: ctrl.fuentePoderSupresorPicos, nombre: 'Supresor de Picos / Fuente', concepto: 'Fuente de Poder / Supresor' },
      { val: ctrl.receptorFibraDispositivo, nombre: 'Receptor de Fibra Óptica', concepto: 'Receptor / Cable de Fibra Óptica' },
      { val: ctrl.receptorFibraCable, nombre: 'Cable de Fibra Óptica', concepto: 'Receptor / Cable de Fibra Óptica' },
      { val: ctrl.interruptorPrincipal, nombre: 'Interruptor Principal', concepto: 'Interruptor Principal' },
      { val: ctrl.gpsComponenteFisico, nombre: 'Módulo GPS', concepto: 'Módulo / Antena GPS' },
      { val: ctrl.gpsAntenaExterior, nombre: 'Antena Exterior GPS', concepto: 'Módulo / Antena GPS' }
    ]

    const limpiarEstadoFalla = (val) => {
      const s = normalizarTexto(val)
      if (s.includes('danad')) return 'Dañado'
      if (s.includes('no funciona')) return 'No funciona'
      if (s.includes('faltante')) return 'Faltante'
      if (s.includes('fuera de servicio')) return 'Fuera de servicio'
      if (s.includes('desconect')) return 'Desconectado'
      if (s.includes('falla')) return 'Con falla'
      return String(val || 'Con falla').trim()
    }

    checksElectronica.forEach((chk) => {
      if (esEstadoNegativo(chk.val)) {
        cFallas += 1
        registrarMaterial(chk.concepto, cruceroNombre, false, 1)
        otrosDefectosDetalle.push({
          crucero: cruceroNombre,
          elemento: `${chk.nombre} (${limpiarEstadoFalla(chk.val)})`,
          ubicacion: `Gabinete ${ctrl.numeroGabinete || ctrl.modelo || ''}`.trim(),
          concepto: chk.concepto,
          esInterno: false
        })
      }
    })

    // Mantenimiento interno sin gasto de refacción (mano de obra / configuración)
    if (esEstadoNegativo(ctrl.conexionesTarjetaMadre)) {
      cFallas += 1
      registrarMantenimientoInterno('Revisión / ajuste de conexiones de tarjeta madre', cruceroNombre, 1)
      otrosDefectosDetalle.push({
        crucero: cruceroNombre,
        elemento: `Conexiones tarjeta madre (${ctrl.conexionesTarjetaMadre})`,
        ubicacion: `Gabinete ${ctrl.numeroGabinete || ''}`.trim() || 'Gabinete',
        concepto: 'Revisión / ajuste de conexiones de tarjeta madre',
        esInterno: true
      })
    }
    if (esEstadoNegativo(ctrl.respaldoProgramacionUsb)) {
      registrarMantenimientoInterno('Generar respaldo USB de programación', cruceroNombre, 1)
    }

    resumenPorCrucero.push({
      crucero: cruceroNombre,
      modelo: ctrl.modelo || '—',
      postes: cPostes,
      cabezales: cCabezales,
      ledsOp: cLedsOp,
      ledsTot: cLedsTot,
      fallas: cFallas
    })
  })

  // Calcular cruce contra stock para cada concepto demandado
  const planAtencionRows = Object.values(demandaMateriales)
    .map((item) => {
      const enStock = item.esObra ? 0 : stock.obtenerPorConcepto(item.concepto)
      const cambioStock = Math.min(item.requeridas, enStock)
      const necesitaCompra = Math.max(0, item.requeridas - enStock)
      let dictamen = 'Cambio (en stock)'
      let estadoTag = 'stock'
      if (necesitaCompra > 0 && cambioStock > 0) {
        dictamen = `Parcial (comprar ${necesitaCompra})`
        estadoTag = 'parcial'
      } else if (necesitaCompra > 0) {
        dictamen = item.esObra ? 'Necesita compra / obra' : 'Necesita compra'
        estadoTag = 'compra'
      }
      return {
        ...item,
        enStock,
        cambioStock,
        necesitaCompra,
        dictamen,
        estadoTag
      }
    })
    .sort((a, b) => b.necesitaCompra - a.necesitaCompra || b.requeridas - a.requeridas)

  const planPorConcepto = {}
  planAtencionRows.forEach((r) => { planPorConcepto[r.concepto] = r })

  const totalCambioStock = planAtencionRows.reduce((s, r) => s + r.cambioStock, 0)
  const totalNecesitaCompra = planAtencionRows.reduce((s, r) => s + r.necesitaCompra, 0)
  const totalMantenimientoInterno = Object.values(mantenimientoInterno).reduce((s, r) => s + r.cantidad, 0)
  const totalFallasMateriales = planAtencionRows.reduce((s, r) => s + r.requeridas, 0)
  const totalCabezales = totalCabezales3L + totalCabezales4L + totalPantallas
  const pctOperativoLeds = totalLedsInstalados > 0
    ? ((totalLedsFuncionando / totalLedsInstalados) * 100).toFixed(1)
    : '100.0'

  // ========================================================
  // CONSTRUCCIÓN DEL PDF
  // ========================================================
  const doc = new jsPDF('portrait', 'mm', 'letter')
  const pageWidth = doc.internal.pageSize.getWidth()

  const [logoSitrach, logoHidalgo] = await Promise.all([
    cargarImagenBase64(logoSitrachSrc),
    cargarImagenBase64(escudoHidalgoSrc)
  ])

  const alcanceTexto = filtroTexto
    ? `${filtroTexto} (${controladores.length} cruceros)`
    : `Red Completa (${controladores.length} cruceros)`

  let y = dibujarEncabezadoOficial(doc, {
    logoSitrach,
    logoHidalgo,
    alcanceTexto,
    usuario
  })

  // ========================================================
  // SECCIÓN I. RESUMEN EJECUTIVO DE LA RED
  // ========================================================
  y = dibujarBarraSeccion(doc, y, 'I. RESUMEN EJECUTIVO DE LA RED SEMAFÓRICA', `${controladores.length} controladores`)

  const pctOpNum = Number(pctOperativoLeds)
  const colorSubLeds = pctOpNum >= 95 ? [21, 128, 61] : pctOpNum >= 80 ? [180, 83, 9] : [185, 28, 28]

  const kpis = [
    { label: 'CONTROLADORES', valor: String(controladores.length), sub: `${modelosControladorSet.size} ${modelosControladorSet.size === 1 ? 'modelo' : 'modelos'}`, color: VINO },
    { label: 'POSTES TOTALES', valor: String(totalPostes), sub: `${totalPostesVehiculares} vehic. · ${totalPostesPeatonales} peat.`, color: VINO },
    { label: 'CABEZALES', valor: String(totalCabezales), sub: `${totalCabezales3L} de 3L · ${totalCabezales4L} de 4L${totalPantallas > 0 ? ` · ${totalPantallas} pant.` : ''}`, color: VINO },
    { label: 'LEDS INSTALADOS', valor: String(totalLedsInstalados), sub: `${pctOperativoLeds}% funcionando`, color: VINO, subColor: colorSubLeds },
    { label: 'FALLAS ACTIVAS', valor: String(totalFallasMateriales), sub: `${totalCambioStock} en stock · ${totalNecesitaCompra} compra`, color: totalNecesitaCompra > 0 ? [220, 38, 38] : [22, 163, 74] }
  ]

  const gap = 2.5
  const cardW = (pageWidth - 28 - gap * (kpis.length - 1)) / kpis.length
  const cardH = 19.5

  kpis.forEach((k, idx) => {
    const x = 14 + idx * (cardW + gap)
    doc.setFillColor(255, 255, 255)
    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.3)
    doc.roundedRect(x, y, cardW, cardH, 1.5, 1.5, 'FD')

    // Franja superior delgada vino
    doc.setFillColor(...VINO)
    doc.rect(x, y, cardW, 1.1, 'F')

    doc.setFontSize(6.2)
    doc.setFont(undefined, 'bold')
    doc.setTextColor(...GRIS_SUAVE)
    doc.text(k.label, x + cardW / 2, y + 5, { align: 'center' })

    doc.setFontSize(13.5)
    doc.setFont(undefined, 'bold')
    doc.setTextColor(...k.color)
    doc.text(k.valor, x + cardW / 2, y + 12.2, { align: 'center' })

    doc.setFontSize(6.4)
    doc.setFont(undefined, k.subColor ? 'bold' : 'normal')
    doc.setTextColor(...(k.subColor || GRIS_TEXTO))
    doc.text(k.sub, x + cardW / 2, y + 17, { align: 'center', maxWidth: cardW - 2 })
  })

  y += cardH + 2.5

  // Franja de resumen complementario
  doc.setFillColor(248, 250, 252)
  doc.setDrawColor(226, 232, 240)
  doc.roundedRect(14, y, pageWidth - 28, 7, 1.2, 1.2, 'FD')
  doc.setFontSize(7.3)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...GRIS_TEXTO)
  const resumenLinea = `LEDs operando: ${totalLedsFuncionando}   |   LEDs fundidos: ${totalLedsFundidos}   |   Peatonales: ${totalPeatonales}   |   Audibles: ${totalAudibles}   |   Videodetectoras: ${totalVideodetectoras}   |   Registros dañados: ${totalRegistrosDanados}`
  doc.text(resumenLinea, pageWidth / 2, y + 4.6, { align: 'center', maxWidth: pageWidth - 34 })
  y += 10

  // ========================================================
  // SECCIÓN II. INVENTARIO DE POSTES POR MODELO
  // ========================================================
  y = asegurarEspacio(doc, y, 36)
  y = dibujarBarraSeccion(doc, y, 'II. INVENTARIO DE POSTES POR MODELO', `${totalPostes} postes`)

  const filasPostes = Object.values(postesPorModelo).sort((a, b) => b.total - a.total)
  const formatearDanoPoste = (tFalt, tDan, cim) => {
    const partes = []
    if (tFalt > 0) partes.push(`${tFalt} tapa faltante`)
    if (tDan > 0) partes.push(`${tDan} tapa dañada`)
    if (cim > 0) partes.push(`${cim} cimentación`)
    return partes.length > 0 ? partes.join(' · ') : 'Sin daño'
  }
  const totalTapaFalt = filasPostes.reduce((s, p) => s + p.tapaFaltante, 0)
  const totalTapaDan = filasPostes.reduce((s, p) => s + p.tapaDanada, 0)
  const totalCimPoste = filasPostes.reduce((s, p) => s + p.cimentacion, 0)

  if (filasPostes.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { top: 11, bottom: 14, left: 14, right: 14 },
      head: [['Modelo de Poste', 'Tipo', 'Vehic.', 'Peat.', 'Total', '%', 'Daño Físico (Detalle)']],
      body: [
        ...filasPostes.map((p) => {
          const tipoTxt = p.vehiculares > 0 && p.peatonales > 0
            ? 'Mixto y Peatonal'
            : p.peatonales > 0
              ? 'Peatonal'
              : 'Vehicular / Mixto'
          const pct = totalPostes > 0 ? `${((p.total / totalPostes) * 100).toFixed(1)}%` : '0%'
          return [
            p.modelo,
            tipoTxt,
            p.vehiculares,
            p.peatonales,
            p.total,
            pct,
            formatearDanoPoste(p.tapaFaltante, p.tapaDanada, p.cimentacion)
          ]
        }),
        [
          'TOTAL GENERAL',
          '—',
          totalPostesVehiculares,
          totalPostesPeatonales,
          totalPostes,
          '100%',
          formatearDanoPoste(totalTapaFalt, totalTapaDan, totalCimPoste)
        ]
      ],
      theme: 'grid',
      styles: { fontSize: 7.4, cellPadding: 1.65, textColor: GRIS_TEXTO, lineColor: [226, 232, 240], lineWidth: 0.2 },
      headStyles: { fillColor: [241, 245, 249], textColor: VINO, fontStyle: 'bold', halign: 'center' },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: [15, 23, 42], cellWidth: 25 },
        1: { halign: 'center', cellWidth: 28 },
        2: { halign: 'center', cellWidth: 14 },
        3: { halign: 'center', cellWidth: 14 },
        4: { halign: 'center', fontStyle: 'bold', textColor: VINO, cellWidth: 14 },
        5: { halign: 'center', cellWidth: 15 },
        6: { halign: 'left', fontStyle: 'bold', cellWidth: 78 }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.index === filasPostes.length) {
          data.cell.styles.fillColor = [248, 250, 252]
          data.cell.styles.fontStyle = 'bold'
          data.cell.styles.textColor = VINO
          return
        }
        if (data.section === 'body' && data.column.index === 6 && data.row.index < filasPostes.length) {
          const val = String(data.cell.raw || '')
          if (val !== 'Sin daño') {
            data.cell.styles.textColor = [185, 28, 28]
            data.cell.styles.fillColor = [254, 242, 242]
          } else {
            data.cell.styles.textColor = [6, 95, 70]
            data.cell.styles.fontStyle = 'normal'
          }
        }
      }
    })
    y = doc.lastAutoTable.finalY + 3.2
    doc.setFontSize(6.6)
    doc.setFont(undefined, 'italic')
    doc.setTextColor(...GRIS_SUAVE)
    doc.text('* Daño Físico detalla tapas de registro faltantes/dañadas y cimentaciones incompletas (los postes con tapa "No aplica" no cuentan como daño).', 14, y)
    doc.setFont(undefined, 'normal')
    y += 4
  } else {
    doc.setFontSize(8)
    doc.setTextColor(...GRIS_SUAVE)
    doc.text('No se encontraron postes registrados en el detalle de los controladores.', 16, y + 3)
    y += 9
  }

  // ========================================================
  // SECCIÓN III. CABEZALES Y TOTAL DE LEDS
  // ========================================================
  y = asegurarEspacio(doc, y, 40)
  y = dibujarBarraSeccion(doc, y, 'III. CABEZALES VEHICULARES Y DESGLOSE DE LEDS', `${totalCabezales} cabezales · ${totalLedsInstalados} LEDs`)

  const filasCab = Object.values(cabezalesPorModelo).sort((a, b) => b.total - a.total)
  if (filasCab.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { top: 11, bottom: 14, left: 14, right: 14 },
      head: [['Modelo de Cabezal', '3 Luces', '4 Luces', 'Pantallas LED', 'Total Cabezales', 'Con Fallas']],
      body: [
        ...filasCab.map((c) => [c.modelo, c.luces3, c.luces4, c.pantallas, c.total, c.conFalla]),
        ['TOTAL CABEZALES', totalCabezales3L, totalCabezales4L, totalPantallas, totalCabezales, filasCab.reduce((s, c) => s + c.conFalla, 0)]
      ],
      theme: 'grid',
      styles: { fontSize: 7.6, cellPadding: 1.65, textColor: GRIS_TEXTO, lineColor: [226, 232, 240], lineWidth: 0.2 },
      headStyles: { fillColor: [241, 245, 249], textColor: VINO, fontStyle: 'bold', halign: 'center' },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: [15, 23, 42] },
        1: { halign: 'center' },
        2: { halign: 'center' },
        3: { halign: 'center' },
        4: { halign: 'center', fontStyle: 'bold', textColor: VINO },
        5: { halign: 'center', fontStyle: 'bold' }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.index === filasCab.length) {
          data.cell.styles.fillColor = [248, 250, 252]
          data.cell.styles.fontStyle = 'bold'
          data.cell.styles.textColor = VINO
        }
        if (data.section === 'body' && data.column.index === 5 && Number(data.cell.raw) > 0 && data.row.index < filasCab.length) {
          data.cell.styles.textColor = [185, 28, 28]
          data.cell.styles.fillColor = [254, 242, 242]
        }
      }
    })
    y = doc.lastAutoTable.finalY + 3.5
  }

  // Tabla III-B: LEDs totales por color/tipo
  const filasLeds = Object.values(ledsPorColor).sort((a, b) => b.instalados - a.instalados)
  if (filasLeds.length > 0) {
    y = asegurarEspacio(doc, y, 28)
    autoTable(doc, {
      startY: y,
      margin: { top: 11, bottom: 14, left: 14, right: 14 },
      head: [['Color / Tipo de LED', 'Total Instalados', 'Funcionando', 'Fundidos', '% Funcionando']],
      body: [
        ...filasLeds.map((l) => {
          const pct = l.instalados > 0 ? `${((l.funcionando / l.instalados) * 100).toFixed(1)}%` : '100%'
          return [l.label, l.instalados, l.funcionando, l.fundidos, pct]
        }),
        ['TOTAL LEDS', totalLedsInstalados, totalLedsFuncionando, totalLedsFundidos, `${pctOperativoLeds}%`]
      ],
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 1.6, textColor: GRIS_TEXTO, lineColor: [226, 232, 240], lineWidth: 0.2 },
      headStyles: { fillColor: [241, 245, 249], textColor: VINO, fontStyle: 'bold', halign: 'center' },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: [15, 23, 42] },
        1: { halign: 'center', fontStyle: 'bold' },
        2: { halign: 'center', textColor: [6, 95, 70], fontStyle: 'bold' },
        3: { halign: 'center', fontStyle: 'bold' },
        4: { halign: 'center', fontStyle: 'bold' }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.index === filasLeds.length) {
          data.cell.styles.fillColor = [248, 250, 252]
          data.cell.styles.fontStyle = 'bold'
          data.cell.styles.textColor = VINO
        }
        if (data.section === 'body' && data.column.index === 3 && data.row.index < filasLeds.length) {
          if (Number(data.cell.raw) > 0) {
            data.cell.styles.textColor = [185, 28, 28]
            data.cell.styles.fillColor = [254, 242, 242]
          } else {
            data.cell.styles.textColor = [6, 95, 70]
          }
        }
      }
    })
    y = doc.lastAutoTable.finalY + 6
  }

  // ========================================================
  // SECCIÓN IV. PLAN DE ATENCIÓN: CAMBIO (STOCK) VS. NECESITA COMPRA
  // ========================================================
  y = asegurarEspacio(doc, y, 42)
  y = dibujarBarraSeccion(doc, y, 'IV. DIAGNÓSTICO DE ATENCIÓN: CAMBIO (STOCK) VS. NECESITA COMPRA', 'Clasificación técnica')

  // Resumen técnico sobrio en formato tabla institucional (sin tarjetas pastel)
  autoTable(doc, {
    startY: y,
    margin: { top: 11, bottom: 14, left: 14, right: 14 },
    head: [['Cambio en Stock (Sin compra)', 'Necesita Compra / Obra', 'Mantenimiento Interno (Sin refacción)']],
    body: [[
        `${totalCambioStock} ${totalCambioStock === 1 ? 'pieza cubierta' : 'piezas cubiertas'} con almacén`,
      `${totalNecesitaCompra} ${totalNecesitaCompra === 1 ? 'pieza / trabajo' : 'piezas / trabajos'} por adquirir`,
      `${totalMantenimientoInterno} ${totalMantenimientoInterno === 1 ? 'acción' : 'acciones'} de mano de obra`
    ]],
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2.3, halign: 'center', fontStyle: 'bold', textColor: [15, 23, 42], lineColor: [203, 213, 225], lineWidth: 0.25 },
    headStyles: { fillColor: [248, 250, 252], textColor: VINO, fontSize: 7.4, fontStyle: 'bold', halign: 'center' },
    columnStyles: {
      0: { textColor: [6, 95, 70] },
      1: { textColor: totalNecesitaCompra > 0 ? [185, 28, 28] : [6, 95, 70] },
      2: { textColor: GRIS_TEXTO }
    }
  })

  y = doc.lastAutoTable.finalY + 3.5

  if (planAtencionRows.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { top: 11, bottom: 14, left: 14, right: 14 },
      head: [['Concepto / Refacción', 'Fallas', 'En Stock', 'Cambio (Stock)', 'Necesita Compra', 'Dictamen']],
      body: [
        ...planAtencionRows.map((r) => [
          r.concepto,
          r.requeridas,
          r.esObra ? '—' : r.enStock,
          r.cambioStock,
          r.necesitaCompra,
          r.dictamen
        ]),
        ['TOTAL GENERAL', totalFallasMateriales, '—', totalCambioStock, totalNecesitaCompra, totalNecesitaCompra > 0 ? `${totalNecesitaCompra} por adquirir` : 'Cubierto al 100%']
      ],
      theme: 'grid',
      styles: { fontSize: 7.7, cellPadding: 2.1, textColor: GRIS_TEXTO, lineColor: [226, 232, 240], lineWidth: 0.2 },
      headStyles: { fillColor: [241, 245, 249], textColor: VINO, fontStyle: 'bold', halign: 'center' },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: [15, 23, 42] },
        1: { halign: 'center', fontStyle: 'bold' },
        2: { halign: 'center' },
        3: { halign: 'center', fontStyle: 'bold', textColor: [21, 128, 61] },
        4: { halign: 'center', fontStyle: 'bold' },
        5: { halign: 'center', fontStyle: 'bold' }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.index === planAtencionRows.length) {
          data.cell.styles.fillColor = [248, 250, 252]
          data.cell.styles.fontStyle = 'bold'
          data.cell.styles.textColor = VINO
          return
        }
        if (data.section === 'body' && data.row.index < planAtencionRows.length) {
          const row = planAtencionRows[data.row.index]
          if (data.column.index === 4) {
            data.cell.styles.textColor = row.necesitaCompra > 0 ? [185, 28, 28] : [100, 116, 139]
          }
          if (data.column.index === 5) {
            if (row.estadoTag === 'stock') {
              data.cell.styles.fillColor = [236, 253, 245]
              data.cell.styles.textColor = [6, 95, 70]
            } else if (row.estadoTag === 'parcial') {
              data.cell.styles.fillColor = [254, 249, 195]
              data.cell.styles.textColor = [146, 64, 14]
            } else {
              data.cell.styles.fillColor = [254, 242, 242]
              data.cell.styles.textColor = [185, 28, 28]
            }
          }
        }
      }
    })
    y = doc.lastAutoTable.finalY + 5
  } else {
    doc.setFillColor(240, 253, 244)
    doc.setDrawColor(187, 247, 208)
    doc.roundedRect(14, y, pageWidth - 28, 9, 1.5, 1.5, 'FD')
    doc.setFontSize(8.2)
    doc.setFont(undefined, 'bold')
    doc.setTextColor(21, 128, 61)
    doc.text('Sin fallas que requieran refacciones ni compras: toda la red analizada se encuentra operando.', pageWidth / 2, y + 5.7, { align: 'center' })
    y += 13
  }

  // Subtabla de mantenimiento interno si existe
  const filasInterno = Object.values(mantenimientoInterno)
  if (filasInterno.length > 0) {
    y = asegurarEspacio(doc, y, 24)
    autoTable(doc, {
      startY: y,
      margin: { top: 11, bottom: 14, left: 14, right: 14 },
      head: [['Mantenimiento Interno (Sin Gasto de Refacción)', 'Casos', 'Cruceros Detectados', 'Dictamen']],
      body: filasInterno.map((m) => [
        m.concepto,
        m.cantidad,
        Array.from(m.cruceros).slice(0, 4).join(', ') + (m.cruceros.size > 4 ? ` (+${m.cruceros.size - 4} más)` : ''),
        'Mano de obra interna'
      ]),
      theme: 'grid',
      styles: { fontSize: 7.4, cellPadding: 1.9, textColor: GRIS_TEXTO, lineColor: [226, 232, 240], lineWidth: 0.2 },
      headStyles: { fillColor: [239, 246, 255], textColor: [30, 64, 175], fontStyle: 'bold' },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 62 },
        1: { halign: 'center', fontStyle: 'bold', cellWidth: 14 },
        2: { cellWidth: 74 },
        3: { halign: 'center', fontStyle: 'bold', textColor: [30, 64, 175], cellWidth: 38 }
      }
    })
    y = doc.lastAutoTable.finalY + 7
  } else {
    y += 2
  }

  // ========================================================
  // SECCIÓN V. UBICACIÓN EXACTA DE LEDS FUNDIDOS
  // ========================================================
  y = asegurarEspacio(doc, y, 36)
  y = dibujarBarraSeccion(doc, y, 'V. RELACIÓN DE LEDS VEHICULARES FUNDIDOS Y SU UBICACIÓN', `${ledsFundidosDetalle.length} ${ledsFundidosDetalle.length === 1 ? 'LED' : 'LEDs'}`)

  if (ledsFundidosDetalle.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { top: 11, bottom: 14, left: 14, right: 14 },
      head: [['Crucero', 'Poste', 'Ubicación / Coordenadas', 'Cabezal', 'LED Fundido', 'Atención']],
      body: ledsFundidosDetalle.map((d) => {
        const plan = planPorConcepto[d.concepto]
        const etiqueta = !plan
          ? 'Necesita compra'
          : plan.estadoTag === 'stock'
            ? 'Cambio (stock)'
            : plan.estadoTag === 'parcial'
              ? 'Stock parcial'
              : 'Necesita compra'
        return [d.crucero, d.poste, d.ubicacion, d.cabezal, d.led, etiqueta]
      }),
      theme: 'grid',
      styles: { fontSize: 7.1, cellPadding: 1.8, textColor: GRIS_TEXTO, lineColor: [226, 232, 240], lineWidth: 0.2, overflow: 'linebreak' },
      headStyles: { fillColor: [241, 245, 249], textColor: VINO, fontStyle: 'bold', halign: 'center' },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: [15, 23, 42], cellWidth: 37 },
        1: { cellWidth: 25 },
        2: { cellWidth: 42 },
        3: { cellWidth: 30 },
        4: { fontStyle: 'bold', textColor: [185, 28, 28], cellWidth: 26 },
        5: { halign: 'center', fontStyle: 'bold', cellWidth: 28 }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 5) {
          const val = normalizarTexto(data.cell.raw)
          if (val.includes('cambio')) {
            data.cell.styles.fillColor = [236, 253, 245]
            data.cell.styles.textColor = [6, 95, 70]
          } else if (val.includes('parcial')) {
            data.cell.styles.fillColor = [254, 249, 195]
            data.cell.styles.textColor = [146, 64, 14]
          } else {
            data.cell.styles.fillColor = [254, 242, 242]
            data.cell.styles.textColor = [185, 28, 28]
          }
        }
      }
    })
    y = doc.lastAutoTable.finalY + 7
  } else {
    doc.setFillColor(240, 253, 244)
    doc.setDrawColor(187, 247, 208)
    doc.roundedRect(14, y, pageWidth - 28, 8.5, 1.5, 1.5, 'FD')
    doc.setFontSize(8)
    doc.setFont(undefined, 'bold')
    doc.setTextColor(21, 128, 61)
    doc.text('No se registran LEDs fundidos en los controladores evaluados.', pageWidth / 2, y + 5.4, { align: 'center' })
    y += 12
  }

  // ========================================================
  // SECCIÓN VI. OTROS EQUIPOS, ESTRUCTURA Y REGISTROS CON FALLA
  // ========================================================
  if (otrosDefectosDetalle.length > 0) {
    y = asegurarEspacio(doc, y, otrosDefectosDetalle.length >= 4 ? 54 : 34)
    y = dibujarBarraSeccion(doc, y, 'VI. EQUIPOS COMPLEMENTARIOS, ELECTRÓNICA Y OBRA CON FALLA', `${otrosDefectosDetalle.length} ${otrosDefectosDetalle.length === 1 ? 'detalle' : 'detalles'}`)

    autoTable(doc, {
      startY: y,
      margin: { top: 11, bottom: 14, left: 14, right: 14 },
      head: [['Crucero', 'Elemento / Falla Detectada', 'Ubicación / Detalle', 'Atención']],
      body: otrosDefectosDetalle.map((o) => {
        let etiqueta = 'Mano de obra interna'
        if (!o.esInterno) {
          const plan = planPorConcepto[o.concepto]
          if (!plan || plan.estadoTag === 'compra') {
            etiqueta = plan?.esObra ? 'Necesita compra / obra' : 'Necesita compra'
          } else if (plan.estadoTag === 'parcial') {
            etiqueta = 'Stock parcial'
          } else {
            etiqueta = 'Cambio (stock)'
          }
        }
        return [o.crucero, o.elemento, o.ubicacion, etiqueta]
      }),
      theme: 'grid',
      styles: { fontSize: 7.3, cellPadding: 1.9, textColor: GRIS_TEXTO, lineColor: [226, 232, 240], lineWidth: 0.2, overflow: 'linebreak' },
      headStyles: { fillColor: [241, 245, 249], textColor: VINO, fontStyle: 'bold', halign: 'center' },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: [15, 23, 42], cellWidth: 42 },
        1: { fontStyle: 'bold', cellWidth: 54 },
        2: { cellWidth: 56 },
        3: { halign: 'center', fontStyle: 'bold', cellWidth: 36 }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 3) {
          const val = normalizarTexto(data.cell.raw)
          if (val.includes('cambio')) {
            data.cell.styles.fillColor = [236, 253, 245]
            data.cell.styles.textColor = [6, 95, 70]
          } else if (val.includes('mano de obra')) {
            data.cell.styles.fillColor = [239, 246, 255]
            data.cell.styles.textColor = [30, 64, 175]
          } else if (val.includes('parcial')) {
            data.cell.styles.fillColor = [254, 249, 195]
            data.cell.styles.textColor = [146, 64, 14]
          } else {
            data.cell.styles.fillColor = [254, 242, 242]
            data.cell.styles.textColor = [185, 28, 28]
          }
        }
      }
    })
    y = doc.lastAutoTable.finalY + 7
  }

  // ========================================================
  // SECCIÓN FINAL. SEMÁFORO DE SALUD POR CRUCERO
  // ========================================================
  const seccionSaludNum = otrosDefectosDetalle.length > 0 ? 'VII' : 'VI'
  y = asegurarEspacio(doc, y, 36)
  y = dibujarBarraSeccion(doc, y, `${seccionSaludNum}. RESUMEN OPERATIVO POR CRUCERO`, `${resumenPorCrucero.length} cruceros`)

  const filasSalud = [...resumenPorCrucero].sort((a, b) => b.fallas - a.fallas || a.crucero.localeCompare(b.crucero))

  autoTable(doc, {
    startY: y,
    margin: { top: 11, bottom: 14, left: 14, right: 14 },
    head: [['Crucero', 'Modelo', 'Postes', 'Cabezales', 'LEDs Funcionando', 'Fallas', 'Estado']],
    body: filasSalud.map((r) => {
      const estado = r.fallas === 0
        ? '100% Operativo'
        : r.fallas <= 2
          ? 'Atención menor'
          : 'Prioritario'
      const ledsTexto = r.ledsTot > 0
        ? (r.ledsOp < r.ledsTot ? `${r.ledsOp} de ${r.ledsTot}` : `${r.ledsOp} de ${r.ledsTot}`)
        : 'Sin registro'
      return [
        r.crucero,
        r.modelo,
        r.postes,
        r.cabezales,
        ledsTexto,
        r.fallas,
        estado
      ]
    }),
    theme: 'grid',
    styles: { fontSize: 7.3, cellPadding: 1.8, textColor: GRIS_TEXTO, lineColor: [226, 232, 240], lineWidth: 0.2 },
    headStyles: { fillColor: [241, 245, 249], textColor: VINO, fontStyle: 'bold', halign: 'center' },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: [15, 23, 42] },
      1: { halign: 'center', cellWidth: 34 },
      2: { halign: 'center', cellWidth: 13 },
      3: { halign: 'center', cellWidth: 16 },
      4: { halign: 'center', cellWidth: 26, fontStyle: 'bold' },
      5: { halign: 'center', fontStyle: 'bold', cellWidth: 13 },
      6: { halign: 'center', fontStyle: 'bold', cellWidth: 27 }
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 4) {
        const row = filasSalud[data.row.index]
        if (row && row.ledsTot > 0) {
          data.cell.styles.textColor = row.ledsOp < row.ledsTot ? [185, 28, 28] : [6, 95, 70]
        } else {
          data.cell.styles.textColor = [148, 163, 184]
          data.cell.styles.fontStyle = 'italic'
        }
      }
      if (data.section === 'body' && data.column.index === 6) {
        const val = normalizarTexto(data.cell.raw)
        if (val.includes('100%')) {
          data.cell.styles.fillColor = [236, 253, 245]
          data.cell.styles.textColor = [6, 95, 70]
        } else if (val.includes('menor')) {
          data.cell.styles.fillColor = [254, 249, 195]
          data.cell.styles.textColor = [146, 64, 14]
        } else {
          data.cell.styles.fillColor = [254, 242, 242]
          data.cell.styles.textColor = [185, 28, 28]
        }
      }
    }
  })

  const leyendaY = doc.lastAutoTable.finalY + 3.5
  if (leyendaY < doc.internal.pageSize.getHeight() - 12) {
    doc.setFontSize(6.7)
    doc.setFont(undefined, 'italic')
    doc.setTextColor(...GRIS_SUAVE)
    doc.text(
      '* Criterio de estado: 100% Operativo (0 fallas) · Atención menor (1 a 2 fallas) · Prioritario (3 o más fallas). Incluye LEDs fundidos, equipos y daños físicos.',
      14,
      leyendaY
    )
    doc.setFont(undefined, 'normal')
  }

  agregarPiesDePagina(doc)

  const fechaArchivo = new Date().toISOString().slice(0, 10)
  doc.save(`Reporte_General_Semaforos_SITRAC-H_${fechaArchivo}.pdf`)
}
