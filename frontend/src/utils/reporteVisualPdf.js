// src/utils/reporteVisualPdf.js
// Generador independiente de Reporte Visual Horizontal (2 hojas, Carta apaisado)
// No modifica ni interfiere con reporteEjecutivoPdf.js
import { jsPDF } from 'jspdf'
import logoSitrachSrc from '../assets/logoSSS_hd.png'
import escudoHidalgoSrc from '../assets/escudo_hidalgo.png'
import { obtenerRangoSemanaTexto } from './dateUtils'
import { abrirVistaPreviaPdf } from './visorPdf'
import { leerVedaElectoralCacheada } from './temaGlobal'

const C = {
  guinda: [105, 27, 49],       // #691B31
  guindaSuave: [253, 242, 244],
  dorado: [188, 149, 91],      // #BC955B
  doradoOscuro: [154, 116, 59],
  verde: [22, 163, 74],        // #16A34A
  verdeOscuro: [22, 101, 52],  // #166534
  verdeFondo: [240, 253, 244], // #F0FDF4
  verdeBorde: [187, 247, 208], // #BBF7D0
  naranja: [217, 119, 6],      // #D97706
  rojo: [220, 38, 38],         // #DC2626
  rojoFondo: [254, 242, 242],  // #FEF2F2
  rojoBorde: [254, 202, 202],  // #FECACA
  grisOscuro: [15, 23, 42],    // #0F172A
  grisTexto: [51, 65, 85],     // #334155
  grisMuted: [100, 116, 139],  // #64748B
  grisTrack: [241, 245, 249],  // #F1F5F9
  borde: [226, 232, 240],      // #E2E8F0
  fondoPagina: [248, 250, 252],// #F8FAFC
  blanco: [255, 255, 255]
}

function loadImg(src) {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function formatearPeriodoVisual(tipoFiltro, diaFiltro, semanaFiltro, mesFiltro, anioFiltro) {
  const mesesNombres = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ]
  if (tipoFiltro === 'dia' && diaFiltro) {
    const [y, m, d] = String(diaFiltro).split('-')
    const mesNombre = mesesNombres[(parseInt(m, 10) || 1) - 1] || m
    return `Día ${parseInt(d, 10)} de ${mesNombre} de ${y}`
  }
  if (tipoFiltro === 'semana' && semanaFiltro) {
    return obtenerRangoSemanaTexto(semanaFiltro) || `Semana ${semanaFiltro}`
  }
  if (tipoFiltro === 'mes') {
    const mesNombre = mesesNombres[(parseInt(mesFiltro, 10) || 1) - 1] || mesFiltro
    return `${mesNombre} de ${anioFiltro || new Date().getFullYear()}`
  }
  if (tipoFiltro === 'año') {
    return `Año ${anioFiltro || new Date().getFullYear()}`
  }
  return 'Histórico Completo (Todo el Tiempo)'
}

function formatearDuracion(minutos, esHabil = false) {
  const sufMin = esHabil ? 'min háb.' : 'min'
  const sufHrs = esHabil ? 'hrs háb.' : 'hrs'
  if (!minutos || minutos <= 0) return { valor: '0', unidad: sufMin }
  if (minutos < 60) return { valor: String(minutos), unidad: sufMin }
  const horas = Math.round((minutos / 60) * 10) / 10
  return { valor: String(horas), unidad: sufHrs }
}

function truncarTexto(doc, texto, maxWidth) {
  const str = String(texto || '')
  if (doc.getTextWidth(str) <= maxWidth) return str
  let s = str
  while (s.length > 1 && doc.getTextWidth(`${s}…`) > maxWidth) {
    s = s.slice(0, -1)
  }
  return `${s.trim()}…`
}

/**
 * Renderiza el diagrama Sankey (Módulo/Categoría -> Prioridad -> Estatus) en Canvas 3x de alta nitidez
 * sin texto de tooltip interactivo.
 */
function renderSankeyCanvasBase64(flujo, total) {
  if (!flujo || !total || total <= 0) return null

  const scale = 3
  const W = 640
  const H = 445
  const canvas = document.createElement('canvas')
  canvas.width = W * scale
  canvas.height = H * scale
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)

  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, W, H)

  const headerY = 22
  const topY = 48
  const padBot = 24
  const colX = [178, 332, 486]
  const nodeW = 18
  const gap = 18

  const paletaOrigen = ['#691B31', '#BC955B', '#4B5563', '#8C2D46', '#9A743B']
  const colColors = {
    'Tecnológicos': '#691B31',
    'Semáforos': '#BC955B',
    'Infraestructura': '#4B5563',
    'alta': '#DC2626',
    'media': '#D97706',
    'baja': '#2563EB',
    'resuelto': '#16A34A',
    'en_proceso': '#D97706',
    'abierto': '#DC2626'
  }
  const colLabels = {
    'Tecnológicos': 'Tecnológicos',
    'Semáforos': 'Semáforos',
    'Infraestructura': 'Infraestructura',
    'alta': 'Alta',
    'media': 'Media',
    'baja': 'Baja',
    'resuelto': 'Resueltos',
    'en_proceso': 'En Proceso',
    'abierto': 'Pendientes'
  }

  const drawRoundedRect = (x, y, w, h, r) => {
    const rad = Math.min(r, w / 2, h / 2)
    ctx.beginPath()
    ctx.moveTo(x + rad, y)
    ctx.lineTo(x + w - rad, y)
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
    ctx.lineTo(x + w, y + h - rad)
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
    ctx.lineTo(x + rad, y + h)
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
    ctx.lineTo(x, y + rad)
    ctx.quadraticCurveTo(x, y, x + rad, y)
    ctx.closePath()
  }

  const layoutCol = (items, x, usarPaletaDinamica = false) => {
    const activos = (items || []).filter(i => i.value > 0)
    const usableH = H - topY - padBot - Math.max(activos.length - 1, 0) * gap
    const sum = activos.reduce((a, b) => a + b.value, 0) || 1
    const minH = Math.min(38, usableH / Math.max(activos.length, 1))

    const heights = activos.map(item => Math.max(minH, (item.value / sum) * usableH))
    const totalRaw = heights.reduce((a, b) => a + b, 0)
    if (totalRaw > usableH) {
      const exceso = totalRaw - usableH
      const holguraTotal = heights.reduce((a, h) => a + Math.max(0, h - minH), 0)
      if (holguraTotal > 0) {
        for (let i = 0; i < heights.length; i++) {
          const holgura = Math.max(0, heights[i] - minH)
          heights[i] -= (holgura / holguraTotal) * exceso
        }
      }
    }

    let y = topY
    const map = {}
    activos.forEach((item, idx) => {
      const h = heights[idx]
      const rawLabel = colLabels[item.id] || item.label || item.id
      map[item.id] = {
        id: item.id,
        label: rawLabel,
        shortLabel: rawLabel,
        value: item.value,
        x,
        y,
        h,
        color: colColors[item.id] || (usarPaletaDinamica ? paletaOrigen[idx % paletaOrigen.length] : '#691B31'),
        outOffset: 0,
        inOffset: 0
      }
      y += h + gap
    })
    return map
  }

  const truncarCanvas = (texto, maxPx) => {
    const str = String(texto || '')
    if (ctx.measureText(str).width <= maxPx) return str
    let s = str
    while (s.length > 1 && ctx.measureText(`${s}…`).width > maxPx) {
      s = s.slice(0, -1)
    }
    return `${s.trim()}…`
  }

  const c0 = layoutCol(flujo.origenes || [], colX[0], true)
  const c1 = layoutCol(flujo.prioridades || [], colX[1], false)
  const c2 = layoutCol(flujo.estados || [], colX[2], false)

  ctx.font = 'bold 17.5px Arial, Helvetica, sans-serif'
  ctx.fillStyle = '#475569'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'right'
  ctx.fillText(flujo.etiquetaColumnaOrigen || 'Módulo', colX[0] + nodeW, headerY)
  ctx.textAlign = 'center'
  ctx.fillText('Prioridad', colX[1] + nodeW / 2, headerY)
  ctx.textAlign = 'left'
  ctx.fillText('Estatus', colX[2], headerY)

  const drawRibbons = (links, fromMap, toMap) => {
    (links || []).forEach(l => {
      const src = fromMap[l.from]
      const dst = toMap[l.to]
      if (!src || !dst || l.value <= 0) return

      const srcThick = (l.value / src.value) * src.h
      const dstThick = (l.value / dst.value) * dst.h

      const y0Top = src.y + src.outOffset
      const y0Bot = y0Top + srcThick
      src.outOffset += srcThick

      const y1Top = dst.y + dst.inOffset
      const y1Bot = y1Top + dstThick
      dst.inOffset += dstThick

      const x0 = src.x + nodeW
      const x1 = dst.x
      const cx = (x0 + x1) / 2

      ctx.save()
      ctx.globalAlpha = 0.23
      ctx.fillStyle = src.color
      ctx.beginPath()
      ctx.moveTo(x0, y0Top)
      ctx.bezierCurveTo(cx, y0Top, cx, y1Top, x1, y1Top)
      ctx.lineTo(x1, y1Bot)
      ctx.bezierCurveTo(cx, y1Bot, cx, y0Bot, x0, y0Bot)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    })
  }

  drawRibbons(flujo.linksOrigenPrioridad, c0, c1)
  drawRibbons(flujo.linksPrioridadEstado, c1, c2)

  // Columna izquierda
  Object.values(c0).forEach(n => {
    drawRoundedRect(n.x, n.y, nodeW, n.h, 5)
    ctx.fillStyle = n.color
    ctx.fill()

    const midY = n.y + n.h / 2
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 18px Arial, Helvetica, sans-serif'
    ctx.fillStyle = '#0F172A'
    const labelIzq = truncarCanvas(n.shortLabel, colX[0] - 20)
    ctx.fillText(labelIzq, n.x - 12, midY - 10.5)

    ctx.font = '600 16.5px Arial, Helvetica, sans-serif'
    ctx.fillStyle = '#475569'
    const pct = Math.round((n.value / total) * 100)
    ctx.fillText(`${n.value} (${pct}%)`, n.x - 12, midY + 11.5)
  })

  // Columna central (Prioridad con píldora)
  Object.values(c1).forEach(n => {
    drawRoundedRect(n.x, n.y, nodeW, n.h, 5)
    ctx.fillStyle = n.color
    ctx.fill()

    const pillText = `${n.label}: ${n.value}`
    ctx.font = 'bold 16.5px Arial, Helvetica, sans-serif'
    const tw = ctx.measureText(pillText).width
    const pw = Math.max(96, tw + 24)
    const ph = 32
    const px = n.x + nodeW / 2 - pw / 2
    const py = n.y + n.h / 2 - ph / 2

    ctx.save()
    ctx.shadowColor = 'rgba(15, 23, 42, 0.10)'
    ctx.shadowBlur = 5
    ctx.shadowOffsetY = 1.5
    drawRoundedRect(px, py, pw, ph, 7)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.restore()

    drawRoundedRect(px, py, pw, ph, 7)
    ctx.strokeStyle = '#CBD5E1'
    ctx.lineWidth = 1.4
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#0F172A'
    ctx.fillText(pillText, n.x + nodeW / 2, n.y + n.h / 2 + 0.5)
  })

  // Columna derecha (Estatus)
  Object.values(c2).forEach(n => {
    drawRoundedRect(n.x, n.y, nodeW, n.h, 5)
    ctx.fillStyle = n.color
    ctx.fill()

    const midY = n.y + n.h / 2
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 18px Arial, Helvetica, sans-serif'
    ctx.fillStyle = '#0F172A'
    const labelDer = truncarCanvas(n.label, W - (n.x + nodeW + 18))
    ctx.fillText(labelDer, n.x + nodeW + 12, midY - 10.5)

    ctx.font = '600 16.5px Arial, Helvetica, sans-serif'
    ctx.fillStyle = '#475569'
    const pct = Math.round((n.value / total) * 100)
    ctx.fillText(`${n.value} (${pct}%)`, n.x + nodeW + 12, midY + 11.5)
  })

  return canvas.toDataURL('image/png')
}

/**
 * Renderiza el velocímetro semicircular (Gauge) en Canvas 3x idéntico al de Estadísticas.
 */
function renderGaugeCanvasBase64(porcentaje, subtituloMeta) {
  const pct = Math.max(0, Math.min(100, Number(porcentaje) || 0))
  const scale = 3
  const W = 440
  const H = 240
  const canvas = document.createElement('canvas')
  canvas.width = W * scale
  canvas.height = H * scale
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)

  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, W, H)

  const cx = W / 2
  const cy = 122
  const r = 92
  const arcWidth = 24

  // Arco fondo gris
  ctx.beginPath()
  ctx.arc(cx, cy, r, Math.PI, 0, false)
  ctx.strokeStyle = '#E5E7EB'
  ctx.lineWidth = arcWidth
  ctx.lineCap = 'round'
  ctx.stroke()

  // Arco de progreso
  const colorArco = pct >= 85 ? '#166534' : pct >= 65 ? '#D97706' : '#DC2626'
  if (pct > 0) {
    const endAngle = Math.PI + (pct / 100) * Math.PI
    ctx.beginPath()
    ctx.arc(cx, cy, r, Math.PI, endAngle, false)
    ctx.strokeStyle = colorArco
    ctx.lineWidth = arcWidth
    ctx.lineCap = 'round'
    ctx.stroke()
  }

  // Aguja indicadora
  const ang = Math.PI + (pct / 100) * Math.PI
  const needleLen = r - 24
  const nx = cx + needleLen * Math.cos(ang)
  const ny = cy + needleLen * Math.sin(ang)

  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.lineTo(nx, ny)
  ctx.strokeStyle = '#691B31'
  ctx.lineWidth = 4.6
  ctx.lineCap = 'round'
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(cx, cy, 8.5, 0, Math.PI * 2)
  ctx.fillStyle = '#691B31'
  ctx.fill()

  // Etiquetas 0% y 100%
  ctx.font = 'bold 17px Arial, Helvetica, sans-serif'
  ctx.fillStyle = '#475569'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillText('0%', cx - r, cy + 12)
  ctx.fillText('100%', cx + r, cy + 12)

  // Porcentaje principal
  ctx.font = 'bold 50px Arial, Helvetica, sans-serif'
  ctx.fillStyle = colorArco
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillText(`${pct}%`, cx, cy + 14)

  // Subtítulo debajo del porcentaje
  ctx.font = '600 18.5px Arial, Helvetica, sans-serif'
  ctx.fillStyle = '#475569'
  ctx.fillText(subtituloMeta || 'Atendidos en tiempo', cx, cy + 75)

  return canvas.toDataURL('image/png')
}

/**
 * Dibuja los bordes institucionales superior e inferior y numeración de páginas en horizontal
 */
function dibujarChromeInstitucional(doc) {
  const totalPaginas = doc.internal.getNumberOfPages()
  const pageWidth = doc.internal.pageSize.width
  const pageHeight = doc.internal.pageSize.height
  const margin = 12

  for (let i = 1; i <= totalPaginas; i++) {
    doc.setPage(i)

    // Franja superior guinda + dorada
    doc.setFillColor(...C.guinda)
    doc.rect(0, 0, pageWidth, 3.6, 'F')
    doc.setFillColor(...C.dorado)
    doc.rect(0, 3.6, pageWidth, 0.7, 'F')

    // Franja inferior dorada + guinda
    doc.setFillColor(...C.dorado)
    doc.rect(0, pageHeight - 8.9, pageWidth, 0.7, 'F')
    doc.setFillColor(...C.guinda)
    doc.rect(0, pageHeight - 8.2, pageWidth, 8.2, 'F')

    doc.setTextColor(255, 255, 255)
    doc.setFontSize(8.8)
    doc.setFont(undefined, 'normal')
    doc.text(
      'SISTEMA INTEGRAL DE CONTROL SITRAC-H — SISTEMA INTEGRADO DE TRANSPORTE MASIVO DE HIDALGO',
      margin,
      pageHeight - 2.9
    )
    doc.setFont(undefined, 'bold')
    doc.text(`Página ${i} de ${totalPaginas}`, pageWidth - margin, pageHeight - 2.9, { align: 'right' })
  }
}

function dibujarTarjetaBase(doc, x, y, w, h) {
  doc.setFillColor(...C.blanco)
  doc.setDrawColor(...C.borde)
  doc.setLineWidth(0.32)
  doc.roundedRect(x, y, w, h, 2.5, 2.5, 'FD')
}

/**
 * Dibuja una mini línea de tendencia verde (sparkline) para la tarjeta de Tasa de resolución
 */
function dibujarMiniTendencia(doc, datos, x, y, w, h) {
  const valores = Array.isArray(datos) && datos.length > 0
    ? datos.map(d => Number(d.recibidos ?? d.cantidad ?? 0))
    : [0, 0, 0, 0, 0, 0]
  const max = Math.max(...valores, 1)
  const pasoX = valores.length > 1 ? w / (valores.length - 1) : w

  doc.setDrawColor(...C.verde)
  doc.setLineWidth(0.65)
  for (let i = 0; i < valores.length - 1; i++) {
    const x1 = x + i * pasoX
    const y1 = y + h - (valores[i] / max) * (h - 1.5)
    const x2 = x + (i + 1) * pasoX
    const y2 = y + h - (valores[i + 1] / max) * (h - 1.5)
    doc.line(x1, y1, x2, y2)
  }
}

/**
 * Dibuja una tarjeta de lista horizontal con barras (Áreas o Cruceros)
 */
function dibujarTarjetaUbicaciones(doc, { x, y, w, h, titulo, subtitulo, pillTexto, colorBarra, items, textoVacio }) {
  dibujarTarjetaBase(doc, x, y, w, h)

  // Título y subtítulo
  doc.setFontSize(12.5)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.guinda)
  doc.text(titulo, x + 5, y + 8.2)

  doc.setFontSize(9)
  doc.setFont(undefined, 'normal')
  doc.setTextColor(...C.grisMuted)
  doc.text(subtitulo, x + 5, y + 13.2)

  // Pill identificadora en la esquina superior derecha
  if (pillTexto) {
    doc.setFontSize(9.2)
    doc.setFont(undefined, 'bold')
    const pw = doc.getTextWidth(pillTexto) + 9
    const px = x + w - pw - 5
    doc.setFillColor(...colorBarra)
    doc.roundedRect(px, y + 3.8, pw, 6.8, 1.8, 1.8, 'F')
    doc.setTextColor(255, 255, 255)
    doc.text(pillTexto, px + pw / 2, y + 8.3, { align: 'center' })
  }

  const lista = Array.isArray(items) ? items.slice(0, 5) : []
  if (lista.length === 0) {
    doc.setFontSize(10.5)
    doc.setFont(undefined, 'normal')
    doc.setTextColor(...C.grisMuted)
    doc.text(textoVacio || 'Sin registros en este periodo.', x + w / 2, y + h / 2 + 5, { align: 'center' })
    return
  }

  const maxCant = Math.max(...lista.map(it => Number(it.cantidad) || 0), 1)
  const startY = y + 22.5
  const availH = h - 25.5
  const rowStep = Math.min(13.2, availH / Math.max(lista.length, 1))
  const barX = x + 5
  const barW = w - 10

  lista.forEach((item, idx) => {
    const ry = startY + idx * rowStep
    const cant = Number(item.cantidad) || 0
    const etiquetaCant = `${cant} ${cant === 1 ? 'reporte' : 'reportes'}`

    doc.setFontSize(10)
    doc.setFont(undefined, 'bold')
    doc.setTextColor(...colorBarra)
    const cantW = doc.getTextWidth(etiquetaCant)
    doc.text(etiquetaCant, barX + barW, ry, { align: 'right' })

    doc.setFontSize(10)
    doc.setFont(undefined, 'bold')
    doc.setTextColor(...C.grisOscuro)
    const nombreRecortado = truncarTexto(doc, item.nombre || 'Sin especificar', barW - cantW - 4)
    doc.text(nombreRecortado, barX, ry)

    // Barra de fondo
    const by = ry + 2.5
    const bh = 3.2
    doc.setFillColor(...C.grisTrack)
    doc.roundedRect(barX, by, barW, bh, 1.6, 1.6, 'F')

    // Barra de valor
    const fillW = Math.max(barW * 0.08, (cant / maxCant) * barW)
    doc.setFillColor(...colorBarra)
    doc.roundedRect(barX, by, fillW, bh, 1.6, 1.6, 'F')
  })
}

/**
 * Genera el Reporte Visual Horizontal (2 hojas Carta apaisado) con:
 * - Hoja 1: Encabezado + 3 KPIs + Flujo Sankey + Top 5 Incidencias más frecuentes
 * - Hoja 2: Velocímetro de Cumplimiento (solo En tiempo y Fuera de tiempo, sin folios) +
 *           Reportes por módulo + Áreas con más reportes + Cruceros con más reportes
 */
export async function generarReporteVisualEstadisticasPDF(stats, meta = {}) {
  const doc = new jsPDF('landscape', 'mm', 'letter')
  const [logoSitrach, logoHidalgo] = await Promise.all([
    leerVedaElectoralCacheada() ? Promise.resolve(null) : loadImg(logoSitrachSrc),
    loadImg(escudoHidalgoSrc)
  ])

  const pageWidth = doc.internal.pageSize.width   // 279.4 mm
  const pageHeight = doc.internal.pageSize.height // 215.9 mm
  const margin = 12
  const contentW = pageWidth - margin * 2         // 255.4 mm

  const modulo = meta.modulo || stats?.modulo || 'todos'
  const tituloPorModulo = {
    todos: 'REPORTE VISUAL DE ESTADÍSTICAS GENERALES',
    oficina: 'REPORTE VISUAL — REPORTES TECNOLÓGICOS',
    semaforo: 'REPORTE VISUAL — REPORTES SEMAFÓRICOS',
    infraestructura: 'REPORTE VISUAL — INFRAESTRUCTURA'
  }
  const slugModulo = {
    todos: 'General',
    oficina: 'Tecnologicos',
    semaforo: 'Semaforicos',
    infraestructura: 'Infraestructura'
  }

  const periodoTexto = meta.periodoTexto || formatearPeriodoVisual(
    meta.tipoFiltro,
    meta.diaFiltro,
    meta.semanaFiltro,
    meta.mesFiltro,
    meta.anioFiltro
  )

  const hoy = new Date()
  const fechaHoy = hoy.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const horaHoy = hoy.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false })

  const totales = stats?.totales || { total: 0, abiertos: 0, en_proceso: 0, resueltos: 0 }
  const kpis = stats?.kpis || {
    tasaResolucion: 0,
    mttrHoras: 0,
    mttrMin: 0,
    primeraRespuestaMin: 0,
    cumplimientoSla: 0,
    slaDentro: 0,
    slaFuera: 0
  }
  const slaEsHabil = Boolean(kpis.slaEsHabil ?? (modulo === 'oficina'))
  const slaMetaHoras = Number(kpis.slaMetaHoras) || (slaEsHabil ? 16 : 48)
  const etiquetaSlaCorta = slaEsHabil ? `${slaMetaHoras}h háb.` : `${slaMetaHoras}h`
  const etiquetaSlaLarga = slaEsHabil ? `${slaMetaHoras} hrs hábiles` : `${slaMetaHoras} hrs`

  const mttrMinCalculado = kpis.mttrMin != null
    ? Number(kpis.mttrMin)
    : Math.round((Number(kpis.mttrHoras) || 0) * 60)
  const mttrFmt = formatearDuracion(mttrMinCalculado, slaEsHabil)
  const primeraRespFmt = formatearDuracion(Number(kpis.primeraRespuestaMin) || 0, false)

  // =========================================================================
  // HOJA 1: ENCABEZADO + 3 KPIs + FLUJO SANKEY + INCIDENCIAS MÁS FRECUENTES
  // =========================================================================
  doc.setFillColor(...C.fondoPagina)
  doc.rect(0, 4.3, pageWidth, pageHeight - 13.2, 'F')

  // 1. Encabezado compacto institucional
  const headY = 7.0
  const headH = 21.5
  dibujarTarjetaBase(doc, margin, headY, contentW, headH)
  doc.setFillColor(...C.guinda)
  doc.rect(margin, headY + 1.5, 1.7, headH - 3, 'F')

  if (logoSitrach) {
    const lh = 14.5
    const lw = (logoSitrach.width / logoSitrach.height) * lh
    doc.addImage(logoSitrach, 'PNG', margin + 5, headY + (headH - lh) / 2, lw, lh)
  }
  if (logoHidalgo) {
    const eh = 15.5
    const ew = (logoHidalgo.width / logoHidalgo.height) * eh
    doc.addImage(logoHidalgo, 'PNG', margin + contentW - ew - 5, headY + (headH - eh) / 2, ew, eh)
  }

  doc.setTextColor(...C.guinda)
  doc.setFontSize(14.8)
  doc.setFont(undefined, 'bold')
  doc.text(tituloPorModulo[modulo] || tituloPorModulo.todos, pageWidth / 2, headY + 8.4, { align: 'center' })

  doc.setTextColor(...C.grisTexto)
  doc.setFontSize(10.2)
  doc.setFont(undefined, 'bold')
  doc.text(`Periodo: ${periodoTexto}`, pageWidth / 2, headY + 13.8, { align: 'center' })

  doc.setTextColor(...C.grisMuted)
  doc.setFontSize(8.5)
  doc.setFont(undefined, 'normal')
  doc.text(`Sistema Inteligente de Tránsito, Resguardo y Automatización de Control de Hidalgo  ·  Generado: ${fechaHoy} ${horaHoy} hrs`, pageWidth / 2, headY + 18.6, { align: 'center' })

  // 2. Fila de 3 Tarjetas KPI (Tasa de resolución | Tiempo de resolución | Primera respuesta)
  const kpiY = 31.5
  const kpiH = 35.5
  const kpiGap = 5
  const kpiW = (contentW - kpiGap * 2) / 3

  // KPI 1: Tasa de resolución
  const x1 = margin
  dibujarTarjetaBase(doc, x1, kpiY, kpiW, kpiH)
  doc.setFontSize(10.2)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.grisMuted)
  doc.text('Tasa de resolución', x1 + 4.5, kpiY + 7.8)

  doc.setFontSize(24)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.grisOscuro)
  const totStr = String(totales.total)
  doc.text(totStr, x1 + 4.5, kpiY + 20.5)
  const totW = doc.getTextWidth(totStr)

  doc.setFontSize(9.8)
  doc.setFont(undefined, 'normal')
  doc.setTextColor(...C.grisMuted)
  doc.text('reportes totales', x1 + 6.3 + totW, kpiY + 20.2)

  doc.setFontSize(9)
  doc.setTextColor(...C.grisTexto)
  doc.text(
    `${totales.resueltos} resueltos · ${totales.en_proceso} proceso · ${totales.abiertos} pendientes`,
    x1 + 4.5,
    kpiY + 30.2
  )

  // Porcentaje + mini gráfica de tendencia a la derecha
  doc.setFontSize(19)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.verdeOscuro)
  doc.text(`${kpis.tasaResolucion}%`, x1 + kpiW - 4.5, kpiY + 15.2, { align: 'right' })
  dibujarMiniTendencia(doc, stats?.por_mes || [], x1 + kpiW - 21, kpiY + 18.2, 16.5, 5.5)

  // KPI 2: Tiempo de resolución
  const x2 = margin + kpiW + kpiGap
  dibujarTarjetaBase(doc, x2, kpiY, kpiW, kpiH)
  doc.setFontSize(10.2)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.grisMuted)
  doc.text('Tiempo de resolución', x2 + 4.5, kpiY + 7.8)

  // Ícono circular sutil de reloj
  doc.setDrawColor(...C.guinda)
  doc.setLineWidth(0.5)
  doc.circle(x2 + kpiW - 7.5, kpiY + 6.8, 2.7, 'S')
  doc.line(x2 + kpiW - 7.5, kpiY + 5.1, x2 + kpiW - 7.5, kpiY + 6.9)
  doc.line(x2 + kpiW - 7.5, kpiY + 6.9, x2 + kpiW - 6.1, kpiY + 7.6)

  doc.setFontSize(24)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.grisOscuro)
  doc.text(mttrFmt.valor, x2 + 4.5, kpiY + 20.5)
  const mttrValW = doc.getTextWidth(mttrFmt.valor)

  doc.setFontSize(12.5)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.grisMuted)
  doc.text(mttrFmt.unidad, x2 + 6.5 + mttrValW, kpiY + 20.3)

  doc.setFontSize(9.2)
  doc.setFont(undefined, 'normal')
  doc.setTextColor(...C.grisMuted)
  doc.text(
    'Desde registro hasta resolución',
    x2 + 4.5,
    kpiY + 30.2
  )

  // KPI 3: Primera respuesta
  const x3 = margin + (kpiW + kpiGap) * 2
  dibujarTarjetaBase(doc, x3, kpiY, kpiW, kpiH)
  doc.setFontSize(10.2)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.grisMuted)
  doc.text('Primera respuesta', x3 + 4.5, kpiY + 7.8)

  // Ícono circular sutil de cronómetro
  doc.setDrawColor(...C.doradoOscuro)
  doc.setLineWidth(0.5)
  doc.circle(x3 + kpiW - 7.5, kpiY + 7.0, 2.6, 'S')
  doc.line(x3 + kpiW - 8.5, kpiY + 3.6, x3 + kpiW - 6.5, kpiY + 3.6)
  doc.line(x3 + kpiW - 7.5, kpiY + 5.3, x3 + kpiW - 7.5, kpiY + 7.1)

  doc.setFontSize(24)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.grisOscuro)
  doc.text(primeraRespFmt.valor, x3 + 4.5, kpiY + 20.5)
  const prValW = doc.getTextWidth(primeraRespFmt.valor)

  doc.setFontSize(12.5)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.grisMuted)
  doc.text(primeraRespFmt.unidad, x3 + 6.5 + prValW, kpiY + 20.3)

  doc.setFontSize(9.2)
  doc.setFont(undefined, 'normal')
  doc.setTextColor(...C.grisMuted)
  doc.text(
    'Desde registro hasta atención inicial',
    x3 + 4.5,
    kpiY + 30.2
  )

  // 3. Bloque Principal: Flujo de reportes (Sankey) + Incidencias más frecuentes
  const mainY = 70.5
  const mainH = 132.5
  const colGap = 5
  const sankeyCardW = 144
  const incCardW = contentW - sankeyCardW - colGap

  // Izquierda: Flujo de reportes (Sankey)
  dibujarTarjetaBase(doc, margin, mainY, sankeyCardW, mainH)
  doc.setFontSize(13)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.guinda)
  doc.text('Flujo de reportes', margin + 5, mainY + 8.8)

  doc.setFontSize(9.2)
  doc.setFont(undefined, 'normal')
  doc.setTextColor(...C.grisMuted)
  doc.text(
    modulo === 'todos'
      ? 'Distribución por módulo, prioridad y estatus actual'
      : 'Distribución por categoría, prioridad y estatus actual',
    margin + 5,
    mainY + 14.2
  )

  doc.setFontSize(10.5)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.grisTexto)
  doc.text(`${totales.total} ${totales.total === 1 ? 'reporte' : 'reportes'}`, margin + sankeyCardW - 5, mainY + 8.8, { align: 'right' })

  const sankeyImg = renderSankeyCanvasBase64(stats?.flujoSankey, totales.total)
  if (sankeyImg) {
    const ratio = 640 / 445
    const availW = sankeyCardW - 6
    const availH = mainH - 21
    let iw = availW
    let ih = iw / ratio
    if (ih > availH) {
      ih = availH
      iw = ih * ratio
    }
    const ix = margin + (sankeyCardW - iw) / 2
    const iy = mainY + 17.5 + (availH - ih) / 2
    doc.addImage(sankeyImg, 'PNG', ix, iy, iw, ih)
  } else {
    doc.setFontSize(11)
    doc.setTextColor(...C.grisMuted)
    doc.text('Sin reportes registrados en este periodo.', margin + sankeyCardW / 2, mainY + mainH / 2 + 4, { align: 'center' })
  }

  // Derecha: Incidencias más frecuentes (Top 5)
  const incX = margin + sankeyCardW + colGap
  dibujarTarjetaBase(doc, incX, mainY, incCardW, mainH)
  doc.setFontSize(13)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.guinda)
  doc.text('Incidencias más frecuentes', incX + 5, mainY + 8.8)

  doc.setFontSize(9.2)
  doc.setFont(undefined, 'normal')
  doc.setTextColor(...C.grisMuted)
  doc.text('Top 5 categorías y tipos de falla registrados', incX + 5, mainY + 14.2)

  const topInc = Array.isArray(stats?.topIncidencias) ? stats.topIncidencias.slice(0, 5) : []
  if (topInc.length === 0) {
    doc.setFontSize(11)
    doc.setTextColor(...C.grisMuted)
    doc.text('Sin incidencias registradas en este periodo.', incX + incCardW / 2, mainY + mainH / 2 + 4, { align: 'center' })
  } else {
    const maxInc = Math.max(...topInc.map(it => Number(it.cantidad) || 0), 1)
    const incStartY = mainY + 26.5
    const incStep = 21.0
    const bX = incX + 5
    const bW = incCardW - 10

    topInc.forEach((item, idx) => {
      const iy = incStartY + idx * incStep
      const cant = Number(item.cantidad) || 0
      const pct = item.porcentaje != null
        ? item.porcentaje
        : (totales.total > 0 ? Math.round((cant / totales.total) * 100) : 0)
      const modTag = item.modulo ? ` (${item.modulo})` : ''

      // Derecha: cantidad y porcentaje
      const rightTxt = `${cant} (${pct}%)`
      doc.setFontSize(10.8)
      doc.setFont(undefined, 'bold')
      doc.setTextColor(...C.grisOscuro)
      const rightW = doc.getTextWidth(rightTxt)
      doc.text(rightTxt, bX + bW, iy, { align: 'right' })

      // Izquierda: # + nombre + (módulo)
      doc.setFontSize(10.6)
      doc.setFont(undefined, 'bold')
      doc.setTextColor(...C.grisMuted)
      const numStr = `${idx + 1}. `
      doc.text(numStr, bX, iy)
      const numW = doc.getTextWidth(numStr)

      const maxLabelW = bW - numW - rightW - 3
      doc.setTextColor(...C.grisOscuro)
      const nomCompleto = `${item.nombre || 'General'}${modTag}`
      const nomTrunc = truncarTexto(doc, nomCompleto, maxLabelW)
      doc.text(nomTrunc, bX + numW, iy)

      // Barra horizontal gruesa redondeada
      const barY = iy + 3.8
      const barH = 4.2
      doc.setFillColor(...C.grisTrack)
      doc.roundedRect(bX, barY, bW, barH, 2.1, 2.1, 'F')

      const fillW = Math.max(bW * 0.08, (cant / maxInc) * bW)
      doc.setFillColor(...(item.modulo === 'Semáforos' ? C.dorado : C.guinda))
      doc.roundedRect(bX, barY, fillW, barH, 2.1, 2.1, 'F')
    })
  }

  // =========================================================================
  // HOJA 2: CUMPLIMIENTO (VELOCÍMETRO) + MÓDULOS + ÁREAS Y CRUCEROS
  // =========================================================================
  doc.addPage('letter', 'landscape')
  doc.setFillColor(...C.fondoPagina)
  doc.rect(0, 4.3, pageWidth, pageHeight - 13.2, 'F')

  // Mini encabezado página 2
  const p2HeadY = 7.0
  const p2HeadH = 12.0
  dibujarTarjetaBase(doc, margin, p2HeadY, contentW, p2HeadH)
  doc.setFillColor(...C.guinda)
  doc.rect(margin, p2HeadY + 1.2, 1.5, p2HeadH - 2.4, 'F')

  doc.setFontSize(9.5)
  doc.setFont(undefined, 'normal')
  doc.setTextColor(...C.grisMuted)
  const periodoP2Txt = `Periodo: ${periodoTexto}`
  const periodoP2W = doc.getTextWidth(periodoP2Txt)
  doc.text(periodoP2Txt, margin + contentW - 5, p2HeadY + 7.7, { align: 'right' })

  doc.setFontSize(11)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.guinda)
  const tituloP2 = truncarTexto(
    doc,
    `${tituloPorModulo[modulo] || tituloPorModulo.todos} — CUMPLIMIENTO Y UBICACIONES`,
    contentW - periodoP2W - 14
  )
  doc.text(tituloP2, margin + 5, p2HeadY + 7.7)

  // Fila Superior Hoja 2: Velocímetro de Cumplimiento (izq) + Reportes por módulo (der)
  const top2Y = 22.0
  const top2H = 91.5
  const halfW = (contentW - colGap) / 2

  // Izquierda: Velocímetro de Cumplimiento de tiempo (SIN detalles/folios fuera de tiempo)
  dibujarTarjetaBase(doc, margin, top2Y, halfW, top2H)
  doc.setFontSize(12.6)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.guinda)
  const tituloSla = truncarTexto(doc, `Cumplimiento de tiempo de respuesta (${etiquetaSlaLarga})`, halfW - 10)
  doc.text(tituloSla, margin + 5, top2Y + 8.4)

  const gaugeImg = renderGaugeCanvasBase64(
    kpis.cumplimientoSla,
    `Atendidos en menos de ${etiquetaSlaLarga}`
  )
  const gaugeW = 96
  const gaugeH = gaugeW * (240 / 440) // ~52.4 mm
  doc.addImage(gaugeImg, 'PNG', margin + (halfW - gaugeW) / 2, top2Y + 11.2, gaugeW, gaugeH)

  // Dos cajas limpias: En tiempo y Fuera de tiempo (SIN listado de folios ni "Ver folio(s)")
  const boxY = top2Y + 66.0
  const boxH = 21.5
  const boxGap = 5
  const boxW = (halfW - 14 - boxGap) / 2
  const boxX1 = margin + 7
  const boxX2 = boxX1 + boxW + boxGap

  // Caja En tiempo
  doc.setFillColor(...C.verdeFondo)
  doc.setDrawColor(...C.verdeBorde)
  doc.setLineWidth(0.35)
  doc.roundedRect(boxX1, boxY, boxW, boxH, 2.2, 2.2, 'FD')
  doc.setFontSize(10.2)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.verdeOscuro)
  doc.text(`En tiempo (<= ${etiquetaSlaCorta})`, boxX1 + boxW / 2, boxY + 7.2, { align: 'center' })
  doc.setFontSize(21)
  doc.text(String(kpis.slaDentro || 0), boxX1 + boxW / 2, boxY + 17.2, { align: 'center' })

  // Caja Fuera de tiempo
  doc.setFillColor(...C.rojoFondo)
  doc.setDrawColor(...C.rojoBorde)
  doc.roundedRect(boxX2, boxY, boxW, boxH, 2.2, 2.2, 'FD')
  doc.setFontSize(10.2)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.rojo)
  doc.text('Fuera de tiempo', boxX2 + boxW / 2, boxY + 7.2, { align: 'center' })
  doc.setFontSize(21)
  doc.text(String(kpis.slaFuera || 0), boxX2 + boxW / 2, boxY + 17.2, { align: 'center' })

  // Derecha: Reportes por módulo (Tecnológicos, Red Semafórica, Infraestructura)
  const modX = margin + halfW + colGap
  dibujarTarjetaBase(doc, modX, top2Y, halfW, top2H)
  doc.setFontSize(12.6)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...C.guinda)
  doc.text('Reportes por módulo', modX + 5, top2Y + 8.2)

  doc.setFontSize(9)
  doc.setFont(undefined, 'normal')
  doc.setTextColor(...C.grisMuted)
  doc.text('Desglose de estatus por área de atención', modX + 5, top2Y + 13.0)

  const oficina = stats?.oficina || { total: 0, resuelto: 0, en_proceso: 0, abierto: 0 }
  const semaforo = stats?.semaforo || { total: 0, resuelto: 0, en_proceso: 0, abierto: 0 }
  const infraestructura = stats?.infraestructura || { total: 0, resuelto: 0, en_proceso: 0, abierto: 0 }

  const modulosLista = [
    {
      titulo: 'Reportes Tecnológicos',
      subtitulo: 'Oficinas, cómputo y redes',
      datos: oficina,
      colorNumero: C.guinda
    },
    {
      titulo: 'Red Semafórica',
      subtitulo: 'Cruceros y corredor Tuzobús',
      datos: semaforo,
      colorNumero: C.doradoOscuro
    },
    {
      titulo: 'Infraestructura',
      subtitulo: 'Estaciones y sedes SITMAH',
      datos: infraestructura,
      colorNumero: C.grisTexto
    }
  ]

  const modCardW = halfW - 10
  const modCardH = 22.5
  const modGapY = 2.4
  const modStartY = top2Y + 16.2

  modulosLista.forEach((m, idx) => {
    const my = modStartY + idx * (modCardH + modGapY)
    const mx = modX + 5

    doc.setFillColor(...C.blanco)
    doc.setDrawColor(...C.borde)
    doc.setLineWidth(0.28)
    doc.roundedRect(mx, my, modCardW, modCardH, 2, 2, 'FD')

    // Título y subtítulo del módulo
    doc.setFontSize(10.8)
    doc.setFont(undefined, 'bold')
    doc.setTextColor(...C.grisOscuro)
    doc.text(m.titulo, mx + 4, my + 5.8)

    doc.setFontSize(8.8)
    doc.setFont(undefined, 'normal')
    doc.setTextColor(...C.grisMuted)
    doc.text(m.subtitulo, mx + 4, my + 10.1)

    // Total a la derecha
    const totalM = Number(m.datos.total) || 0
    const resM = Number(m.datos.resuelto) || 0
    const procM = Number(m.datos.en_proceso) || 0
    const pendM = Number(m.datos.abierto) || 0

    doc.setFontSize(16.5)
    doc.setFont(undefined, 'bold')
    doc.setTextColor(...m.colorNumero)
    doc.text(String(totalM), mx + modCardW - 4, my + 8.6, { align: 'right' })

    // Barra segmentada tricolor
    const segX = mx + 4
    const segY = my + 12.6
    const segW = modCardW - 8
    const segH = 3.0

    doc.setFillColor(...C.grisTrack)
    doc.roundedRect(segX, segY, segW, segH, 1.5, 1.5, 'F')

    if (totalM > 0) {
      let curX = segX
      const segmentos = [
        { val: resM, color: C.verde },
        { val: procM, color: C.naranja },
        { val: pendM, color: C.rojo }
      ].filter(s => s.val > 0)

      segmentos.forEach((seg, sIdx) => {
        const sw = (seg.val / totalM) * segW
        doc.setFillColor(...seg.color)
        if (segmentos.length === 1) {
          doc.roundedRect(curX, segY, sw, segH, 1.5, 1.5, 'F')
        } else {
          doc.rect(curX, segY, sw, segH, 'F')
        }
        curX += sw
        if (sIdx < segmentos.length - 1) {
          doc.setFillColor(255, 255, 255)
          doc.rect(curX - 0.25, segY, 0.5, segH, 'F')
        }
      })
    }

    // Contadores inferiores
    doc.setFontSize(9)
    doc.setFont(undefined, 'normal')
    doc.setTextColor(...C.grisTexto)
    doc.text(`Resueltos: ${resM}`, segX, my + 20.2)
    doc.text(`Proceso: ${procM}`, segX + segW / 2, my + 20.2, { align: 'center' })
    doc.text(`Pendientes: ${pendM}`, segX + segW, my + 20.2, { align: 'right' })
  })

  // Fila Inferior Hoja 2: AMBAS ubicaciones lado a lado -> Áreas (izq) y Cruceros (der)
  const bot2Y = 116.5
  const bot2H = 87.0

  const areasLista = Array.isArray(stats?.topAreas) && stats.topAreas.length > 0
    ? stats.topAreas
    : (modulo === 'infraestructura' ? (stats?.topSedes || []) : [])

  dibujarTarjetaUbicaciones(doc, {
    x: margin,
    y: bot2Y,
    w: halfW,
    h: bot2H,
    titulo: 'Ubicaciones con más reportes',
    subtitulo: 'Áreas con mayor número de solicitudes',
    pillTexto: 'Áreas',
    colorBarra: C.guinda,
    items: areasLista,
    textoVacio: 'Sin reportes por área en este periodo.'
  })

  dibujarTarjetaUbicaciones(doc, {
    x: margin + halfW + colGap,
    y: bot2Y,
    w: halfW,
    h: bot2H,
    titulo: 'Ubicaciones con más reportes',
    subtitulo: 'Cruceros con mayor número de solicitudes',
    pillTexto: 'Cruceros',
    colorBarra: C.dorado,
    items: stats?.topCruceros || [],
    textoVacio: 'Sin reportes por crucero en este periodo.'
  })

  dibujarChromeInstitucional(doc)

  const slugPeriodo = periodoTexto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40)

  abrirVistaPreviaPdf(
    doc,
    `Reporte_Visual_SITRACH_${slugModulo[modulo] || 'General'}_${slugPeriodo || 'Periodo'}.pdf`,
    tituloPorModulo[modulo] || 'Reporte Visual de Estadísticas'
  )
}
