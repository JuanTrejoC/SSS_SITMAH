// src/utils/reporteEjecutivoPdf.js
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import Chart from 'chart.js/auto'
import logoSitrachSrc from '../assets/logoSSS_hd.png'
import escudoHidalgoSrc from '../assets/escudo_hidalgo.png'
import { obtenerRangoSemanaTexto } from './dateUtils'
import { formatearNombrePorApellido } from './formatoNombre'
import { leerVedaElectoralCacheada } from './temaGlobal'
import { abrirVistaPreviaPdf } from './visorPdf'

/**
 * Carga una imagen a Base64 o HTMLImageElement para jsPDF
 */
function loadImg(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null)
    const img = new Image()
    img.crossOrigin = 'Anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/**
 * Normaliza y formatea el texto del periodo según el tipo de filtro activo
 */
export function formatearPeriodoTexto(tipoFiltro, diaFiltro, semanaFiltro, mesFiltro, anioFiltro) {
  const meses = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ]

  if (tipoFiltro === 'semana' && semanaFiltro) {
    const match = String(semanaFiltro).match(/^(\d{4})-W(\d{1,2})$/)
    const rango = obtenerRangoSemanaTexto(semanaFiltro)
    if (match) {
      return `Semana ${match[2]}, ${match[1]} (${rango})`
    }
    return `Semana (${rango})`
  }

  if (tipoFiltro === 'dia' && diaFiltro) {
    const partes = String(diaFiltro).split('-')
    if (partes.length === 3) {
      const y = partes[0]
      const m = parseInt(partes[1], 10) - 1
      const d = parseInt(partes[2], 10)
      return `Día: ${d} de ${meses[m] || partes[1]} de ${y}`
    }
    return `Día: ${diaFiltro}`
  }

  if (tipoFiltro === 'mes') {
    const anio = anioFiltro || new Date().getFullYear()
    if (mesFiltro) {
      const m = parseInt(mesFiltro, 10) - 1
      return `Mes: ${(meses[m] || mesFiltro).toUpperCase()} de ${anio}`
    }
    return `Año ${anio}`
  }

  if (tipoFiltro === 'año') {
    return `Año ${anioFiltro || new Date().getFullYear()}`
  }

  return 'General / Histórico Completo'
}

/**
 * Dibuja el encabezado oficial estándar de todos los PDF del sistema SITRAC-H
 * (Franja superior guinda + dorada, logos a los lados sobre fondo blanco,
 * título centrado en guinda y subtítulo dorado debajo)
 */
function dibujarEncabezadoPrincipal(doc, { titulo, periodoTexto, logoSitrach, logoHidalgo }) {
  const margin = 14
  const pageWidth = doc.internal.pageSize.width
  const contentWidth = pageWidth - margin * 2

  // 1. Franja superior guinda y dorada (idéntica a Ficha Técnica / Inventarios)
  doc.setFillColor(105, 27, 49) // #691B31
  doc.rect(0, 0, pageWidth, 4, 'F')
  doc.setFillColor(188, 149, 91) // #BC955B
  doc.rect(0, 4, pageWidth, 0.8, 'F')

  // 2. Logos oficiales a los lados sobre fondo blanco
  if (logoSitrach) {
    doc.addImage(logoSitrach, 'PNG', 14, 7, 14, 14)
  }
  if (logoHidalgo) {
    doc.addImage(logoHidalgo, 'PNG', pageWidth - 26, 7, 12, 14)
  }

  // 3. Título centrado en guinda entre ambos logos
  const tituloTexto = (titulo || 'REPORTE DE ESTADÍSTICAS GENERALES').toUpperCase()
  doc.setTextColor(105, 27, 49)
  doc.setFontSize(tituloTexto.length > 42 ? 12.5 : 14)
  doc.setFont(undefined, 'bold')
  doc.text(tituloTexto, pageWidth / 2, 13.5, { align: 'center' })

  // 4. Subtítulo institucional dorado centrado debajo del título
  doc.setTextColor(188, 149, 91)
  doc.setFontSize(8)
  doc.setFont(undefined, 'normal')
  doc.text(
    'SITRAC-H — SISTEMA INTELIGENTE DE TRÁNSITO, RESGUARDO Y AUTOMATIZACIÓN DE CONTROL',
    pageWidth / 2,
    18.5,
    { align: 'center' }
  )

  // 5. Ficha de Metadatos (3 Columnas)
  const metaY = 23
  const metaH = 14
  doc.setFillColor(248, 250, 252)
  doc.setDrawColor(203, 213, 225)
  doc.setLineWidth(0.3)
  doc.roundedRect(margin, metaY, contentWidth, metaH, 2, 2, 'FD')

  const col1W = contentWidth * 0.52
  const col2W = contentWidth * 0.24
  const sep1X = margin + col1W
  const sep2X = margin + col1W + col2W

  doc.setDrawColor(226, 232, 240)
  doc.line(sep1X, metaY, sep1X, metaY + metaH)
  doc.line(sep2X, metaY, sep2X, metaY + metaH)

  const hoy = new Date()
  const fechaHoy = hoy.toLocaleDateString('es-MX', { year: 'numeric', month: '2-digit', day: '2-digit' })
  const horaHoy = hoy.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false })

  // Columna 1: Periodo
  doc.setFontSize(6.5)
  doc.setTextColor(100, 116, 139)
  doc.setFont(undefined, 'bold')
  doc.text('PERIODO REPORTADO', margin + 4, metaY + 5)
  doc.setFontSize(8)
  doc.setTextColor(15, 23, 42)
  doc.setFont(undefined, 'bold')
  doc.text(doc.splitTextToSize(periodoTexto, col1W - 8), margin + 4, metaY + 10.5)

  // Columna 2: Fecha
  doc.setFontSize(6.5)
  doc.setTextColor(100, 116, 139)
  doc.setFont(undefined, 'bold')
  doc.text('FECHA DEL REPORTE', sep1X + 4, metaY + 5)
  doc.setFontSize(8.5)
  doc.setTextColor(15, 23, 42)
  doc.setFont(undefined, 'bold')
  doc.text(fechaHoy, sep1X + 4, metaY + 10.5)

  // Columna 3: Hora
  doc.setFontSize(6.5)
  doc.setTextColor(100, 116, 139)
  doc.setFont(undefined, 'bold')
  doc.text('HORA DE GENERACIÓN', sep2X + 4, metaY + 5)
  doc.setFontSize(8.5)
  doc.setTextColor(15, 23, 42)
  doc.setFont(undefined, 'bold')
  doc.text(`${horaHoy} hrs`, sep2X + 4, metaY + 10.5)

  return metaY + metaH + 5.5
}

/**
 * Dibuja la barra de sección con badge de total
 */
function dibujarBarraSeccion(doc, startY, tituloSeccion, badgeTexto) {
  const margin = 14
  const pageWidth = doc.internal.pageSize.width
  const contentWidth = pageWidth - margin * 2
  const barraH = 8.4

  // Barra principal en color vino oficial (#691B31) con texto blanco
  doc.setFillColor(105, 27, 49)
  doc.roundedRect(margin, startY, contentWidth, barraH, 1.8, 1.8, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFontSize(8.6)
  doc.setFont(undefined, 'bold')
  doc.text(tituloSeccion, margin + 3.8, startY + 5.6)

  if (badgeTexto) {
    doc.setFontSize(7.2)
    doc.setFont(undefined, 'bold')
    const badgeW = doc.getTextWidth(badgeTexto) + 6.5
    const badgeX = margin + contentWidth - badgeW - 2.5
    doc.setFillColor(255, 255, 255)
    doc.roundedRect(badgeX, startY + 1.5, badgeW, 5.4, 1.3, 1.3, 'F')
    doc.setTextColor(105, 27, 49)
    doc.text(badgeTexto, badgeX + badgeW / 2, startY + 5.1, { align: 'center' })
  }

  return startY + barraH + 2.8
}

/**
 * Agrega franjas superior/inferior institucionales y paginación a todas las hojas
 * (idéntico al diseño de los demás PDF del sistema SITRAC-H)
 */
function agregarPiesDePagina(doc) {
  const totalPaginas = doc.internal.getNumberOfPages()
  const pageWidth = doc.internal.pageSize.width
  const pageHeight = doc.internal.pageSize.height
  const margin = 14

  for (let i = 1; i <= totalPaginas; i++) {
    doc.setPage(i)

    // Franja superior guinda y dorada en todas las páginas
    doc.setFillColor(105, 27, 49) // #691B31
    doc.rect(0, 0, pageWidth, 4, 'F')
    doc.setFillColor(188, 149, 91) // #BC955B
    doc.rect(0, 4, pageWidth, 0.8, 'F')

    // Franja inferior dorada y guinda
    doc.setFillColor(188, 149, 91)
    doc.rect(0, pageHeight - 8.8, pageWidth, 0.8, 'F')
    doc.setFillColor(105, 27, 49)
    doc.rect(0, pageHeight - 8, pageWidth, 8, 'F')

    doc.setTextColor(255, 255, 255)
    doc.setFontSize(7.5)
    doc.setFont(undefined, 'normal')
    doc.text(
      'SISTEMA INTEGRAL DE CONTROL SITRAC-H — SISTEMA INTEGRADO DE TRANSPORTE MASIVO DE HIDALGO',
      margin,
      pageHeight - 3
    )

    doc.setFont(undefined, 'bold')
    doc.text(`Página ${i} de ${totalPaginas}`, pageWidth - margin, pageHeight - 3, { align: 'right' })
  }
}

/**
 * Genera una gráfica de dona de estatus en un canvas off-screen y retorna su DataURL PNG
 */
export async function generarGraficaDonaBase64({ resueltos, enProceso, pendientes, total }) {
  if (typeof document === 'undefined') return null

  const canvas = document.createElement('canvas')
  // Alta resolución (ratio 2x) para nitidez de impresión en PDF
  canvas.width = 640
  canvas.height = 340

  const ctx = canvas.getContext('2d')

  // Plugin para texto central en la dona
  const centerTextPlugin = {
    id: 'centerText',
    beforeDraw(chart) {
      const { ctx } = chart
      const meta = chart.getDatasetMeta(0)
      if (!meta || !meta.data || !meta.data[0]) return

      const x = meta.data[0].x
      const y = meta.data[0].y

      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      ctx.font = 'bold 42px Arial, sans-serif'
      ctx.fillStyle = '#691B31'
      ctx.fillText(String(total), x, y - 8)

      ctx.font = 'bold 15px Arial, sans-serif'
      ctx.fillStyle = '#64748B'
      ctx.fillText('TOTAL', x, y + 20)
      ctx.restore()
    }
  }

  const datosData = total > 0 ? [resueltos, enProceso, pendientes] : [1]
  // Paleta unificada con todas las tablas del PDF: Verde=Resueltos, Azul=En Proceso, Rojo=Pendientes
  const colores = total > 0
    ? ['#16A34A', '#2563EB', '#DC2626']
    : ['#CBD5E1']
  const etiquetas = total > 0
    ? [
        `Resueltos: ${resueltos}`,
        `En Proceso: ${enProceso}`,
        `Pendientes: ${pendientes}`
      ]
    : ['Sin reportes']

  const chart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: etiquetas,
      datasets: [
        {
          data: datosData,
          backgroundColor: colores,
          borderColor: '#FFFFFF',
          borderWidth: 3,
          hoverOffset: 0
        }
      ]
    },
    options: {
      responsive: false,
      animation: false,
      layout: {
        padding: { top: 8, bottom: 8, left: 10, right: 16 }
      },
      plugins: {
        legend: {
          position: 'right',
          labels: {
            boxWidth: 16,
            boxHeight: 16,
            usePointStyle: true,
            pointStyle: 'circle',
            font: {
              size: 21,
              weight: 'bold',
              family: 'Arial, sans-serif'
            },
            color: '#1E293B',
            padding: 20
          }
        },
        tooltip: {
          enabled: false
        }
      },
      cutout: '60%'
    },
    plugins: [centerTextPlugin]
  })

  chart.update()
  const dataUrl = canvas.toDataURL('image/png')
  chart.destroy()
  return dataUrl
}

/**
 * Renderiza el diagrama de flujo Sankey (Origen -> Prioridad -> Estatus) en un Canvas 3x de alta nitidez
 * con los mismos colores fijos institucionales que la vista de Estadísticas.
 */
function generarGraficaFlujoSankeyBase64(flujo, total) {
  if (!flujo || !total || total <= 0) return null

  const scale = 3
  const W = 720
  const H = 228
  const canvas = document.createElement('canvas')
  canvas.width = W * scale
  canvas.height = H * scale
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)

  // Fondo blanco limpio
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, W, H)

  const headerY = 16
  const topY = 32
  const padBot = 16
  const colX = [178, 368, 558]
  const nodeW = 13
  const gap = 11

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
    const minH = Math.min(20, usableH / Math.max(activos.length, 1))

    // Calcular alturas respetando minH y reajustando el excedente para que NUNCA se desborde ni se corte abajo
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
        shortLabel: rawLabel.length > 23 ? `${rawLabel.slice(0, 22)}…` : rawLabel,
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

  const c0 = layoutCol(flujo.origenes || [], colX[0], true)
  const c1 = layoutCol(flujo.prioridades || [], colX[1], false)
  const c2 = layoutCol(flujo.estados || [], colX[2], false)

  // Encabezados de columna
  ctx.font = '600 11px Arial, Helvetica, sans-serif'
  ctx.fillStyle = '#64748B'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'right'
  ctx.fillText(flujo.etiquetaColumnaOrigen || 'Módulo', colX[0] + nodeW, headerY)
  ctx.textAlign = 'center'
  ctx.fillText('Prioridad', colX[1] + nodeW / 2, headerY)
  ctx.textAlign = 'left'
  ctx.fillText('Estatus', colX[2], headerY)

  // Dibujar cintas Bézier translúcidas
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

  // Nodos columna izquierda (Origen)
  Object.values(c0).forEach(n => {
    drawRoundedRect(n.x, n.y, nodeW, n.h, 3.5)
    ctx.fillStyle = n.color
    ctx.fill()

    const midY = n.y + n.h / 2
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 11.5px Arial, Helvetica, sans-serif'
    ctx.fillStyle = '#0F172A'
    ctx.fillText(n.shortLabel, n.x - 10, midY - 6.5)

    ctx.font = '500 10.5px Arial, Helvetica, sans-serif'
    ctx.fillStyle = '#64748B'
    ctx.fillText(`${n.value} (${Math.round((n.value / total) * 100)}%)`, n.x - 10, midY + 7.5)
  })

  // Nodos columna central (Prioridad con píldora blanca)
  Object.values(c1).forEach(n => {
    drawRoundedRect(n.x, n.y, nodeW, n.h, 3.5)
    ctx.fillStyle = n.color
    ctx.fill()

    const pillText = `${n.label}: ${n.value}`
    ctx.font = 'bold 10.5px Arial, Helvetica, sans-serif'
    const textW = ctx.measureText(pillText).width
    const pillW = Math.max(70, textW + 18)
    const pillH = 21
    const pillX = n.x + nodeW / 2 - pillW / 2
    const pillY = n.y + n.h / 2 - pillH / 2

    ctx.save()
    ctx.shadowColor = 'rgba(15, 23, 42, 0.12)'
    ctx.shadowBlur = 4
    ctx.shadowOffsetY = 1
    drawRoundedRect(pillX, pillY, pillW, pillH, 4.5)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.restore()

    drawRoundedRect(pillX, pillY, pillW, pillH, 4.5)
    ctx.strokeStyle = '#E2E8F0'
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#0F172A'
    ctx.fillText(pillText, n.x + nodeW / 2, n.y + n.h / 2 + 0.5)
  })

  // Nodos columna derecha (Estatus)
  Object.values(c2).forEach(n => {
    drawRoundedRect(n.x, n.y, nodeW, n.h, 3.5)
    ctx.fillStyle = n.color
    ctx.fill()

    const midY = n.y + n.h / 2
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 11.5px Arial, Helvetica, sans-serif'
    ctx.fillStyle = '#0F172A'
    ctx.fillText(n.label, n.x + nodeW + 10, midY - 6.5)

    ctx.font = '500 10.5px Arial, Helvetica, sans-serif'
    ctx.fillStyle = '#64748B'
    ctx.fillText(`${n.value} (${Math.round((n.value / total) * 100)}%)`, n.x + nodeW + 10, midY + 7.5)
  })

  return canvas.toDataURL('image/png')
}

/**
 * Dibuja la sección ejecutiva con la gráfica de dona y las 3 tarjetas de KPI (Estatus)
 */
async function dibujarSeccionGraficaEstatus(doc, startY, reportes, tituloSeccion = 'I. ESTATUS GENERAL DE ATENCIÓN DE INCIDENCIAS') {
  let resueltos = 0
  let enProceso = 0
  let pendientes = 0

  reportes.forEach(r => {
    const est = (r.estado || '').toLowerCase()
    if (est === 'resuelto' || est.includes('resuelto')) {
      resueltos++
    } else if (est === 'en_proceso' || est.includes('proceso')) {
      enProceso++
    } else {
      pendientes++
    }
  })

  const total = reportes.length
  const pctResueltos = total > 0 ? ((resueltos / total) * 100).toFixed(1) : '0.0'
  const pctEnProceso = total > 0 ? ((enProceso / total) * 100).toFixed(1) : '0.0'
  const pctPendientes = total > 0 ? ((pendientes / total) * 100).toFixed(1) : '0.0'

  // Barra de título de la sección
  let currentY = dibujarBarraSeccion(
    doc,
    startY,
    tituloSeccion,
    `Efectividad: ${pctResueltos}% resueltos`
  )

  const margin = 14
  const pageWidth = doc.internal.pageSize.width
  const contentWidth = pageWidth - margin * 2
  const containerH = 46
  const containerY = currentY

  // Contenedor blanco con borde suave
  doc.setFillColor(255, 255, 255)
  doc.setDrawColor(226, 232, 240)
  doc.setLineWidth(0.3)
  doc.roundedRect(margin, containerY, contentWidth, containerH, 2, 2, 'FD')

  // Generar gráfica de dona en memoria
  try {
    const chartImg = await generarGraficaDonaBase64({ resueltos, enProceso, pendientes, total })
    if (chartImg) {
      doc.addImage(chartImg, 'PNG', margin + 2, containerY + 2, 84, 42)
    }
  } catch (err) {
    console.warn('No se pudo generar la gráfica de dona:', err)
  }

  // Divisoria vertical sutil
  doc.setDrawColor(241, 245, 249)
  doc.setLineWidth(0.3)
  doc.line(margin + 88, containerY + 3, margin + 88, containerY + containerH - 3)

  // 3 Tarjetas KPI a la derecha
  const cardsX = margin + 92
  const cardW = contentWidth - 94
  const cardH = 11.5
  const gap = 2.2

  // Tarjeta 1: Resueltos
  const y1 = containerY + 3.5
  doc.setFillColor(240, 253, 244)
  doc.setDrawColor(187, 247, 208)
  doc.roundedRect(cardsX, y1, cardW, cardH, 1.5, 1.5, 'FD')
  doc.setFillColor(16, 185, 129)
  doc.roundedRect(cardsX, y1, 2.5, cardH, 1, 1, 'F')
  doc.setFontSize(7.5)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(21, 128, 61)
  doc.text('RESUELTOS', cardsX + 5.5, y1 + 4.5)
  doc.setFontSize(9.5)
  doc.text(`${resueltos}`, cardsX + 5.5, y1 + 9)
  doc.setFontSize(7.5)
  doc.setFont(undefined, 'normal')
  doc.setTextColor(34, 197, 94)
  doc.text(`de ${total} reportes`, cardsX + 11 + doc.getTextWidth(`${resueltos}`), y1 + 9)
  // Badge porcentaje
  doc.setFillColor(16, 185, 129)
  doc.roundedRect(cardsX + cardW - 19, y1 + 2.5, 16, 6, 1.2, 1.2, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(7)
  doc.setFont(undefined, 'bold')
  doc.text(`${pctResueltos}%`, cardsX + cardW - 11, y1 + 6.8, { align: 'center' })

  // Tarjeta 2: En Proceso
  const y2 = y1 + cardH + gap
  doc.setFillColor(255, 251, 235)
  doc.setDrawColor(254, 240, 138)
  doc.roundedRect(cardsX, y2, cardW, cardH, 1.5, 1.5, 'FD')
  doc.setFillColor(245, 158, 11)
  doc.roundedRect(cardsX, y2, 2.5, cardH, 1, 1, 'F')
  doc.setFontSize(7.5)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(180, 83, 9)
  doc.text('EN PROCESO', cardsX + 5.5, y2 + 4.5)
  doc.setFontSize(9.5)
  doc.text(`${enProceso}`, cardsX + 5.5, y2 + 9)
  doc.setFontSize(7.5)
  doc.setFont(undefined, 'normal')
  doc.setTextColor(217, 119, 6)
  doc.text(`de ${total} reportes`, cardsX + 11 + doc.getTextWidth(`${enProceso}`), y2 + 9)
  // Badge porcentaje
  doc.setFillColor(245, 158, 11)
  doc.roundedRect(cardsX + cardW - 19, y2 + 2.5, 16, 6, 1.2, 1.2, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(7)
  doc.setFont(undefined, 'bold')
  doc.text(`${pctEnProceso}%`, cardsX + cardW - 11, y2 + 6.8, { align: 'center' })

  // Tarjeta 3: Pendientes
  const y3 = y2 + cardH + gap
  doc.setFillColor(254, 242, 242)
  doc.setDrawColor(254, 202, 202)
  doc.roundedRect(cardsX, y3, cardW, cardH, 1.5, 1.5, 'FD')
  doc.setFillColor(239, 68, 68)
  doc.roundedRect(cardsX, y3, 2.5, cardH, 1, 1, 'F')
  doc.setFontSize(7.5)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(185, 28, 28)
  doc.text('PENDIENTES', cardsX + 5.5, y3 + 4.5)
  doc.setFontSize(9.5)
  doc.text(`${pendientes}`, cardsX + 5.5, y3 + 9)
  doc.setFontSize(7.5)
  doc.setFont(undefined, 'normal')
  doc.setTextColor(239, 68, 68)
  doc.text(`de ${total} reportes`, cardsX + 11 + doc.getTextWidth(`${pendientes}`), y3 + 9)
  // Badge porcentaje
  doc.setFillColor(239, 68, 68)
  doc.roundedRect(cardsX + cardW - 19, y3 + 2.5, 16, 6, 1.2, 1.2, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(7)
  doc.setFont(undefined, 'bold')
  doc.text(`${pctPendientes}%`, cardsX + cardW - 11, y3 + 6.8, { align: 'center' })

  return containerY + containerH + 7
}

/**
 * =========================================================================
 * 1. GENERADOR DE REPORTE EJECUTIVO TECNOLÓGICO / OFICINAS (PDF)
 * =========================================================================
 */
export async function generarReporteEjecutivoOficinaPDF(reportes, meta = {}) {
  const doc = new jsPDF('portrait', 'mm', 'letter')
  const [logoSitrach, logoHidalgo] = await Promise.all([
    leerVedaElectoralCacheada() ? Promise.resolve(null) : loadImg(logoSitrachSrc),
    loadImg(escudoHidalgoSrc)
  ])

  const periodoTexto = meta.periodoTexto || formatearPeriodoTexto(meta.tipoFiltro, meta.diaFiltro, meta.semanaFiltro, meta.mesFiltro, meta.anioFiltro)
  let currentY = dibujarEncabezadoPrincipal(doc, {
    titulo: meta.titulo || 'REPORTE EJECUTIVO DE ATENCIÓN DE INCIDENCIAS TECNOLÓGICAS',
    periodoTexto,
    logoSitrach,
    logoHidalgo
  })

  // Sección I: Gráfica de Dona y Métricas de Estatus (Opción A recomendada)
  currentY = await dibujarSeccionGraficaEstatus(doc, currentY, reportes, 'I. ESTATUS GENERAL DE ATENCIÓN DE INCIDENCIAS TECNOLÓGICAS')

  // Sección II: Resumen por Área
  const conteoAreas = {}
  reportes.forEach(r => {
    const area = r.area?.nombre || 'Dirección General / Administrativa'
    conteoAreas[area] = (conteoAreas[area] || 0) + 1
  })
  const areasOrdenadas = Object.entries(conteoAreas).sort((a, b) => b[1] - a[1])

  currentY = dibujarBarraSeccion(
    doc,
    currentY,
    'II. REPORTES TECNOLÓGICOS ATENDIDOS POR ÁREA',
    `Total: ${reportes.length} reportes atendidos`
  )

  const bodyResumen = areasOrdenadas.map(([area, count]) => [
    area,
    `${count} reportes atendidos`
  ])
  bodyResumen.push([
    'TOTAL DE REPORTES TECNOLÓGICOS RESUELTOS EN EL PERIODO',
    `${reportes.length} reportes atendidos`
  ])

  autoTable(doc, {
    startY: currentY,
    margin: { left: 14, right: 14 },
    head: [['ÁREA / DIRECCIÓN', 'REPORTES ATENDIDOS']],
    body: bodyResumen,
    theme: 'plain',
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [51, 65, 85],
      fontStyle: 'bold',
      fontSize: 8.2,
      halign: 'left',
      cellPadding: 2.2
    },
    styles: {
      fontSize: 8,
      textColor: [51, 65, 85],
      cellPadding: 2.2,
      lineColor: [241, 245, 249],
      lineWidth: 0.2
    },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { halign: 'center', cellWidth: 55 }
    },
    didParseCell: (data) => {
      if (data.row.index === bodyResumen.length - 1) {
        data.cell.styles.fontStyle = 'bold'
        data.cell.styles.fillColor = [253, 248, 238]
        data.cell.styles.textColor = [105, 27, 49]
      }
    }
  })

  currentY = doc.lastAutoTable.finalY + 7

  // Sección III: Detalle de Folios
  if (reportes.length > 0) {
    if (currentY > 210) {
      doc.addPage()
      currentY = 16
    }

    currentY = dibujarBarraSeccion(
      doc,
      currentY,
      'III. DETALLE DE REPORTES TECNOLÓGICOS ATENDIDOS',
      `${reportes.length} registros`
    )

    const bodyDetalle = reportes.map((r, idx) => [
      String(idx + 1),
      r.folio || `RT-${r.id}`,
      r.solicitante ? formatearNombrePorApellido(r.solicitante) : '—',
      r.area?.nombre || '—',
      r.equipo || 'General',
      (r.estado || 'Abierto').replace('_', ' ').toUpperCase()
    ])

    autoTable(doc, {
      startY: currentY,
      margin: { left: 14, right: 14 },
      head: [['#', 'FOLIO', 'SOLICITANTE', 'ÁREA / DIRECCIÓN', 'EQUIPO / SERVICIO', 'ESTATUS']],
      body: bodyDetalle,
      theme: 'striped',
      headStyles: {
        fillColor: [105, 27, 49],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
        halign: 'center'
      },
      styles: {
        fontSize: 7.2,
        textColor: [51, 65, 85],
        cellPadding: 2
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { halign: 'center', cellWidth: 24, fontStyle: 'bold' },
        2: { cellWidth: 38 },
        3: { cellWidth: 46 },
        4: { cellWidth: 44 },
        5: { halign: 'center', cellWidth: 26, fontStyle: 'bold' }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 5) {
          const val = String(data.cell.raw || '').toLowerCase()
          if (val === 'resuelto') {
            data.cell.styles.textColor = [22, 101, 52] // Verde oscuro
            data.cell.styles.fillColor = [220, 252, 231] // Verde suave
          } else if (val.includes('proceso')) {
            data.cell.styles.textColor = [154, 52, 18]
            data.cell.styles.fillColor = [254, 243, 199]
          } else {
            data.cell.styles.textColor = [153, 27, 27]
            data.cell.styles.fillColor = [254, 226, 226]
          }
        }
      }
    })
  }

  agregarPiesDePagina(doc)
  abrirVistaPreviaPdf(
    doc,
    `Reporte_Ejecutivo_Tecnologico_${periodoTexto.replace(/[\s\(\),/]+/g, '_')}.pdf`,
    'Reporte Ejecutivo — Tecnológicos'
  )
}

/**
 * =========================================================================
 * 2. GENERADOR DE REPORTE EJECUTIVO SEMAFÓRICO (PDF)
 * =========================================================================
 */
export async function generarReporteEjecutivoSemaforoPDF(reportes, meta = {}) {
  const doc = new jsPDF('portrait', 'mm', 'letter')
  const [logoSitrach, logoHidalgo] = await Promise.all([
    leerVedaElectoralCacheada() ? Promise.resolve(null) : loadImg(logoSitrachSrc),
    loadImg(escudoHidalgoSrc)
  ])

  const periodoTexto = meta.periodoTexto || formatearPeriodoTexto(meta.tipoFiltro, meta.diaFiltro, meta.semanaFiltro, meta.mesFiltro, meta.anioFiltro)
  let currentY = dibujarEncabezadoPrincipal(doc, {
    titulo: meta.titulo || 'REPORTE EJECUTIVO DE ATENCIÓN DE INCIDENCIAS SEMAFÓRICAS',
    periodoTexto,
    logoSitrach,
    logoHidalgo
  })

  // Sección I: Gráfica de Dona y Métricas de Estatus
  currentY = await dibujarSeccionGraficaEstatus(doc, currentY, reportes, 'I. ESTATUS GENERAL DE ATENCIÓN SEMAFÓRICA')

  // Sección II: Resumen por Crucero
  const conteoCruceros = {}
  reportes.forEach(r => {
    const crucero = r.crucero?.nombre || 'Vía Pública / Sin Crucero Específico'
    conteoCruceros[crucero] = (conteoCruceros[crucero] || 0) + 1
  })
  const crucerosOrdenados = Object.entries(conteoCruceros).sort((a, b) => b[1] - a[1])

  currentY = dibujarBarraSeccion(
    doc,
    currentY,
    'II. REPORTES SEMAFÓRICOS ATENDIDOS POR CRUCERO',
    `Total: ${reportes.length} reportes atendidos`
  )

  const margin = 14
  const contentWidth = doc.internal.pageSize.width - margin * 2
  const calloutTexto = `Durante el periodo reportado (${periodoTexto}) se atendieron un total de ${reportes.length} reportes semafóricos en la red vial del corredor Tuzobús y zona metropolitana, correspondientes a los siguientes cruces:`

  doc.setFillColor(250, 250, 250)
  doc.setDrawColor(105, 27, 49)
  doc.setLineWidth(0.8)
  const lineasCallout = doc.splitTextToSize(calloutTexto, contentWidth - 8)
  const calloutH = lineasCallout.length * 4.5 + 4
  doc.rect(margin, currentY, contentWidth, calloutH, 'F')
  doc.line(margin, currentY, margin, currentY + calloutH)
  doc.setTextColor(71, 85, 105)
  doc.setFontSize(8)
  doc.setFont(undefined, 'normal')
  doc.text(lineasCallout, margin + 4, currentY + 4.5)

  currentY += calloutH + 4

  let idxCrucero = 1
  const bodyCruceros = crucerosOrdenados.map(([crucero, count]) => [
    String(idxCrucero++),
    `${crucero} (${count} reporte${count > 1 ? 's' : ''})`,
    'Resuelto'
  ])

  autoTable(doc, {
    startY: currentY,
    margin: { left: 14, right: 14 },
    head: [['#', 'CRUCE SEMAFÓRICO ATENDIDO', 'ESTATUS']],
    body: bodyCruceros,
    theme: 'plain',
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [51, 65, 85],
      fontStyle: 'bold',
      fontSize: 8.2,
      halign: 'left',
      cellPadding: 2.2
    },
    styles: {
      fontSize: 8,
      textColor: [51, 65, 85],
      cellPadding: 2.2,
      lineColor: [241, 245, 249],
      lineWidth: 0.2
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 'auto' },
      2: { halign: 'center', cellWidth: 32 }
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 2) {
        data.cell.styles.textColor = [22, 101, 52]
        data.cell.styles.fillColor = [220, 252, 231]
        data.cell.styles.fontStyle = 'bold'
      }
    }
  })

  currentY = doc.lastAutoTable.finalY + 7

  // Sección III: Detalle de Folios
  if (reportes.length > 0) {
    if (currentY > 210) {
      doc.addPage()
      currentY = 16
    }

    currentY = dibujarBarraSeccion(
      doc,
      currentY,
      'III. DETALLE DE INCIDENCIAS SEMAFÓRICAS REGISTRADAS',
      `${reportes.length} folios`
    )

    const bodyDetalle = reportes.map((r, idx) => [
      String(idx + 1),
      r.folio || `RS-${r.id}`,
      r.crucero?.nombre || '—',
      r.tipoFalla?.nombre || 'Falla General',
      r.horaDano ? new Date(r.horaDano).toLocaleDateString('es-MX') : '—',
      (r.estado || 'Abierto').replace('_', ' ').toUpperCase()
    ])

    autoTable(doc, {
      startY: currentY,
      margin: { left: 14, right: 14 },
      head: [['#', 'FOLIO', 'CRUCERO AFECTADO', 'FALLA ATENDIDA', 'FECHA DAÑO', 'ESTATUS']],
      body: bodyDetalle,
      theme: 'striped',
      headStyles: {
        fillColor: [105, 27, 49],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
        halign: 'center'
      },
      styles: {
        fontSize: 7.2,
        textColor: [51, 65, 85],
        cellPadding: 2
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { halign: 'center', cellWidth: 24, fontStyle: 'bold' },
        2: { cellWidth: 55 },
        3: { cellWidth: 45 },
        4: { halign: 'center', cellWidth: 25 },
        5: { halign: 'center', cellWidth: 28, fontStyle: 'bold' }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 5) {
          const val = String(data.cell.raw || '').toLowerCase()
          if (val === 'resuelto') {
            data.cell.styles.textColor = [22, 101, 52]
            data.cell.styles.fillColor = [220, 252, 231]
          } else if (val.includes('proceso')) {
            data.cell.styles.textColor = [154, 52, 18]
            data.cell.styles.fillColor = [254, 243, 199]
          } else {
            data.cell.styles.textColor = [153, 27, 27]
            data.cell.styles.fillColor = [254, 226, 226]
          }
        }
      }
    })
  }

  agregarPiesDePagina(doc)
  abrirVistaPreviaPdf(
    doc,
    `Reporte_Ejecutivo_Semaforos_${periodoTexto.replace(/[\s\(\),/]+/g, '_')}.pdf`,
    'Reporte Ejecutivo — Semáforos'
  )
}

/**
 * =========================================================================
 * 3. GENERADOR DE REPORTE EJECUTIVO DE INFRAESTRUCTURA (PDF)
 * =========================================================================
 */
export async function generarReporteEjecutivoInfraestructuraPDF(reportes, meta = {}) {
  const doc = new jsPDF('portrait', 'mm', 'letter')
  const [logoSitrach, logoHidalgo] = await Promise.all([
    leerVedaElectoralCacheada() ? Promise.resolve(null) : loadImg(logoSitrachSrc),
    loadImg(escudoHidalgoSrc)
  ])

  const periodoTexto = meta.periodoTexto || formatearPeriodoTexto(meta.tipoFiltro, meta.diaFiltro, meta.semanaFiltro, meta.mesFiltro, meta.anioFiltro)
  let currentY = dibujarEncabezadoPrincipal(doc, {
    titulo: meta.titulo || 'REPORTE EJECUTIVO DE ATENCIÓN DE INFRAESTRUCTURA',
    periodoTexto,
    logoSitrach,
    logoHidalgo
  })

  // Sección I: Gráfica de Dona y Métricas de Estatus
  currentY = await dibujarSeccionGraficaEstatus(doc, currentY, reportes, 'I. ESTATUS GENERAL DE ATENCIÓN EN INFRAESTRUCTURA')

  // Sección II: Resumen por Sede
  const conteoSedes = {}
  reportes.forEach(r => {
    const sede = r.sede?.nombre || 'Instalación General / Estación'
    conteoSedes[sede] = (conteoSedes[sede] || 0) + 1
  })
  const sedesOrdenadas = Object.entries(conteoSedes).sort((a, b) => b[1] - a[1])

  currentY = dibujarBarraSeccion(
    doc,
    currentY,
    'II. REPORTES DE INFRAESTRUCTURA ATENDIDOS POR SEDE',
    `Total: ${reportes.length} reportes atendidos`
  )

  const bodyResumen = sedesOrdenadas.map(([sede, count]) => [
    sede,
    `${count} reportes atendidos`
  ])
  bodyResumen.push([
    'TOTAL DE REPORTES DE INFRAESTRUCTURA RESUELTOS EN EL PERIODO',
    `${reportes.length} reportes atendidos`
  ])

  autoTable(doc, {
    startY: currentY,
    margin: { left: 14, right: 14 },
    head: [['SEDE / INSTALACIÓN / ESTACIÓN', 'REPORTES ATENDIDOS']],
    body: bodyResumen,
    theme: 'plain',
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [51, 65, 85],
      fontStyle: 'bold',
      fontSize: 8.2,
      halign: 'left',
      cellPadding: 2.2
    },
    styles: {
      fontSize: 8,
      textColor: [51, 65, 85],
      cellPadding: 2.2,
      lineColor: [241, 245, 249],
      lineWidth: 0.2
    },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { halign: 'center', cellWidth: 55 }
    },
    didParseCell: (data) => {
      if (data.row.index === bodyResumen.length - 1) {
        data.cell.styles.fontStyle = 'bold'
        data.cell.styles.fillColor = [253, 248, 238]
        data.cell.styles.textColor = [105, 27, 49]
      }
    }
  })

  currentY = doc.lastAutoTable.finalY + 7

  // Sección III: Detalle de Folios
  if (reportes.length > 0) {
    if (currentY > 210) {
      doc.addPage()
      currentY = 16
    }

    currentY = dibujarBarraSeccion(
      doc,
      currentY,
      'III. DETALLE DE REPORTES DE INFRAESTRUCTURA ATENDIDOS',
      `${reportes.length} registros`
    )

    const bodyDetalle = reportes.map((r, idx) => [
      String(idx + 1),
      r.folio || `RI-${r.id}`,
      r.solicitante ? formatearNombrePorApellido(r.solicitante) : '—',
      r.sede?.nombre || '—',
      r.equipo || 'Infraestructura',
      (r.estado || 'Abierto').replace('_', ' ').toUpperCase()
    ])

    autoTable(doc, {
      startY: currentY,
      margin: { left: 14, right: 14 },
      head: [['#', 'FOLIO', 'SOLICITANTE', 'SEDE / ESTACIÓN', 'ELEMENTO / FALLA', 'ESTATUS']],
      body: bodyDetalle,
      theme: 'striped',
      headStyles: {
        fillColor: [105, 27, 49],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
        halign: 'center'
      },
      styles: {
        fontSize: 7.2,
        textColor: [51, 65, 85],
        cellPadding: 2
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { halign: 'center', cellWidth: 24, fontStyle: 'bold' },
        2: { cellWidth: 38 },
        3: { cellWidth: 46 },
        4: { cellWidth: 44 },
        5: { halign: 'center', cellWidth: 26, fontStyle: 'bold' }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 5) {
          const val = String(data.cell.raw || '').toLowerCase()
          if (val === 'resuelto') {
            data.cell.styles.textColor = [22, 101, 52]
            data.cell.styles.fillColor = [220, 252, 231]
          } else if (val.includes('proceso')) {
            data.cell.styles.textColor = [154, 52, 18]
            data.cell.styles.fillColor = [254, 243, 199]
          } else {
            data.cell.styles.textColor = [153, 27, 27]
            data.cell.styles.fillColor = [254, 226, 226]
          }
        }
      }
    })
  }

  agregarPiesDePagina(doc)
  abrirVistaPreviaPdf(
    doc,
    `Reporte_Ejecutivo_Infraestructura_${periodoTexto.replace(/[\s\(\),/]+/g, '_')}.pdf`,
    'Reporte Ejecutivo — Infraestructura'
  )
}

/**
 * =========================================================================
 * 4. GENERADOR COMBINADO DE LA SEMANA (OFICINAS + SEMÁFOROS)
 * =========================================================================
 */
export async function generarReporteEjecutivoSemanalCombinadoPDF({ reportesOficina = [], reportesSemaforo = [], meta = {} }) {
  const doc = new jsPDF('portrait', 'mm', 'letter')
  const [logoSitrach, logoHidalgo] = await Promise.all([
    leerVedaElectoralCacheada() ? Promise.resolve(null) : loadImg(logoSitrachSrc),
    loadImg(escudoHidalgoSrc)
  ])

  const periodoTexto = meta.periodoTexto || formatearPeriodoTexto(meta.tipoFiltro || 'semana', meta.diaFiltro, meta.semanaFiltro, meta.mesFiltro, meta.anioFiltro)
  let currentY = dibujarEncabezadoPrincipal(doc, {
    titulo: 'REPORTE EJECUTIVO SEMANAL DE ATENCIÓN DE INCIDENCIAS',
    periodoTexto,
    logoSitrach,
    logoHidalgo
  })

  // Sección I: Gráfica de Dona y Métricas Globales
  const todosReportes = [...reportesOficina, ...reportesSemaforo]
  currentY = await dibujarSeccionGraficaEstatus(doc, currentY, todosReportes, 'I. ESTATUS GLOBAL CONSOLIDADO DE LA SEMANA')

  // ===================== SECCIÓN II: TECNOLÓGICOS =====================
  const conteoAreas = {}
  reportesOficina.forEach(r => {
    const area = r.area?.nombre || 'Dirección General / Administrativa'
    conteoAreas[area] = (conteoAreas[area] || 0) + 1
  })
  const areasOrdenadas = Object.entries(conteoAreas).sort((a, b) => b[1] - a[1])

  currentY = dibujarBarraSeccion(
    doc,
    currentY,
    'II. REPORTES TECNOLÓGICOS ATENDIDOS POR ÁREA',
    `Total: ${reportesOficina.length} reportes atendidos`
  )

  const bodyOficina = areasOrdenadas.map(([area, count]) => [
    area,
    `${count} reportes atendidos`
  ])
  bodyOficina.push([
    'TOTAL DE REPORTES TECNOLÓGICOS RESUELTOS EN LA SEMANA',
    `${reportesOficina.length} reportes atendidos`
  ])

  autoTable(doc, {
    startY: currentY,
    margin: { left: 14, right: 14 },
    head: [['ÁREA / DIRECCIÓN', 'REPORTES ATENDIDOS']],
    body: bodyOficina,
    theme: 'plain',
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [51, 65, 85],
      fontStyle: 'bold',
      fontSize: 8.2,
      halign: 'left',
      cellPadding: 2.2
    },
    styles: {
      fontSize: 8,
      textColor: [51, 65, 85],
      cellPadding: 2.2,
      lineColor: [241, 245, 249],
      lineWidth: 0.2
    },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { halign: 'center', cellWidth: 55 }
    },
    didParseCell: (data) => {
      if (data.row.index === bodyOficina.length - 1) {
        data.cell.styles.fontStyle = 'bold'
        data.cell.styles.fillColor = [253, 248, 238]
        data.cell.styles.textColor = [105, 27, 49]
      }
    }
  })

  currentY = doc.lastAutoTable.finalY + 7

  // ===================== SECCIÓN III: SEMAFÓRICOS =====================
  const conteoCruceros = {}
  reportesSemaforo.forEach(r => {
    const crucero = r.crucero?.nombre || 'Vía Pública / Sin Crucero Específico'
    conteoCruceros[crucero] = (conteoCruceros[crucero] || 0) + 1
  })
  const crucerosOrdenados = Object.entries(conteoCruceros).sort((a, b) => b[1] - a[1])

  currentY = dibujarBarraSeccion(
    doc,
    currentY,
    'III. REPORTES SEMAFÓRICOS ATENDIDOS POR CRUCERO',
    `Total: ${reportesSemaforo.length} reportes atendidos`
  )

  const margin = 14
  const contentWidth = doc.internal.pageSize.width - margin * 2
  const calloutTexto = `Durante la ${periodoTexto} se atendieron un total de ${reportesSemaforo.length} reportes semafóricos en la red vial del corredor Tuzobús y zona metropolitana, correspondientes a los siguientes cruces:`

  doc.setFillColor(250, 250, 250)
  doc.setDrawColor(105, 27, 49)
  doc.setLineWidth(0.8)
  const lineasCallout = doc.splitTextToSize(calloutTexto, contentWidth - 8)
  const calloutH = lineasCallout.length * 4.5 + 4
  doc.rect(margin, currentY, contentWidth, calloutH, 'F')
  doc.line(margin, currentY, margin, currentY + calloutH)
  doc.setTextColor(71, 85, 105)
  doc.setFontSize(8)
  doc.setFont(undefined, 'normal')
  doc.text(lineasCallout, margin + 4, currentY + 4.5)

  currentY += calloutH + 4

  let idxCrucero = 1
  const bodyCruceros = crucerosOrdenados.map(([crucero, count]) => [
    String(idxCrucero++),
    `${crucero} (${count} reporte${count > 1 ? 's' : ''})`,
    'Resuelto'
  ])

  autoTable(doc, {
    startY: currentY,
    margin: { left: 14, right: 14 },
    head: [['#', 'CRUCE SEMAFÓRICO ATENDIDO', 'ESTATUS']],
    body: bodyCruceros,
    theme: 'plain',
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [51, 65, 85],
      fontStyle: 'bold',
      fontSize: 8.2,
      halign: 'left',
      cellPadding: 2.2
    },
    styles: {
      fontSize: 8,
      textColor: [51, 65, 85],
      cellPadding: 2.2,
      lineColor: [241, 245, 249],
      lineWidth: 0.2
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 'auto' },
      2: { halign: 'center', cellWidth: 32 }
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 2) {
        data.cell.styles.textColor = [22, 101, 52]
        data.cell.styles.fillColor = [220, 252, 231]
        data.cell.styles.fontStyle = 'bold'
      }
    }
  })

  agregarPiesDePagina(doc)
  abrirVistaPreviaPdf(
    doc,
    `Reporte_Ejecutivo_Semanal_${periodoTexto.replace(/[\s\(\),/]+/g, '_')}.pdf`,
    'Reporte Ejecutivo Semanal'
  )
}

/**
 * =========================================================================
 * 5. GENERADOR INTEGRAL DE ESTADÍSTICAS SITRAC-H (DÍA / SEMANA / MES / AÑO / TODO)
 *    Y POR MÓDULO (GENERAL / TECNOLÓGICOS / SEMAFÓRICOS / INFRAESTRUCTURA)
 * =========================================================================
 */
export async function generarReporteEstadisticasPDF(stats, meta = {}) {
  const doc = new jsPDF('portrait', 'mm', 'letter')
  const [logoSitrach, logoHidalgo] = await Promise.all([
    leerVedaElectoralCacheada() ? Promise.resolve(null) : loadImg(logoSitrachSrc),
    loadImg(escudoHidalgoSrc)
  ])

  const margin = 14
  const pageWidth = doc.internal.pageSize.width
  const pageHeight = doc.internal.pageSize.height
  const contentWidth = pageWidth - margin * 2

  const modulo = meta.modulo || stats?.modulo || 'todos'
  const tituloPorModulo = {
    todos: 'REPORTE DE ESTADÍSTICAS GENERALES',
    oficina: 'ESTADÍSTICAS — REPORTES TECNOLÓGICOS',
    semaforo: 'ESTADÍSTICAS — REPORTES SEMAFÓRICOS',
    infraestructura: 'ESTADÍSTICAS — INFRAESTRUCTURA'
  }
  const slugModulo = {
    todos: 'General',
    oficina: 'Tecnologicos',
    semaforo: 'Semaforicos',
    infraestructura: 'Infraestructura'
  }

  const periodoTexto = meta.periodoTexto || formatearPeriodoTexto(
    meta.tipoFiltro,
    meta.diaFiltro,
    meta.semanaFiltro,
    meta.mesFiltro,
    meta.anioFiltro
  )

  let currentY = dibujarEncabezadoPrincipal(doc, {
    titulo: tituloPorModulo[modulo] || tituloPorModulo.todos,
    periodoTexto,
    logoSitrach,
    logoHidalgo
  })

  const asegurarEspacio = (necesarioMm) => {
    if (currentY + necesarioMm > pageHeight - 18) {
      doc.addPage()
      currentY = 16
    }
  }

  const totales = stats?.totales || { total: 0, abiertos: 0, en_proceso: 0, resueltos: 0 }
  const kpis = stats?.kpis || {
    tasaResolucion: 0,
    mttrHoras: 0,
    primeraRespuestaMin: 0,
    cumplimientoSla: 0,
    slaDentro: 0,
    slaFuera: 0,
    resueltosConFirma: 0,
    porcentajeFirma: 0,
    refaccionesUtilizadas: 0,
    reemplazosEquipo: 0
  }
  const reportes = stats?.reportes || []
  const topIncidencias = stats?.topIncidencias || []
  const porMes = stats?.por_mes || []
  const rezagados = stats?.rezagados || { total: 0, lista: [] }
  const reincidencias = stats?.reincidencias || []
  const inventario = stats?.inventarioResumen || null

  const primeraRespTexto = !kpis.primeraRespuestaMin
    ? '0 min'
    : kpis.primeraRespuestaMin < 60
      ? `${kpis.primeraRespuestaMin} min`
      : `${Math.round((kpis.primeraRespuestaMin / 60) * 10) / 10} hrs`

  // ==================== 4 TARJETAS KPI SUPERIORES ====================
  const kpiGap = 3
  const kpiW = (contentWidth - kpiGap * 3) / 4
  const kpiH = 19.5
  const slaEsHabilPdf = Boolean(kpis.slaEsHabil ?? (modulo === 'oficina'))
  const slaMetaHorasPdf = Number(kpis.slaMetaHoras) || (slaEsHabilPdf ? 16 : 48)
  const etiquetaSlaPdfCorta = slaEsHabilPdf ? `${slaMetaHorasPdf}h háb.` : `${slaMetaHorasPdf}h`
  const etiquetaSlaPdfLarga = slaEsHabilPdf ? `${slaMetaHorasPdf} HRS HÁBILES` : `${slaMetaHorasPdf} HRS`

  const mttrMinPdf = kpis.mttrMin != null
    ? Number(kpis.mttrMin)
    : Math.round((Number(kpis.mttrHoras) || 0) * 60)
  const mttrTextoPdf = !mttrMinPdf || mttrMinPdf <= 0
    ? `0 ${slaEsHabilPdf ? 'min háb.' : 'min'}`
    : mttrMinPdf < 60
      ? `${mttrMinPdf} ${slaEsHabilPdf ? 'min háb.' : 'min'}`
      : `${Math.round((mttrMinPdf / 60) * 10) / 10} ${slaEsHabilPdf ? 'hrs háb.' : 'hrs'}`

  const tarjetasKpi = [
    {
      titulo: 'TASA DE RESOLUCIÓN',
      valor: `${kpis.tasaResolucion}%`,
      sub: `${totales.resueltos} de ${totales.total} reportes`,
      accent: [105, 27, 49]
    },
    {
      titulo: 'TIEMPO DE RESOLUCIÓN',
      valor: mttrTextoPdf,
      sub: kpis.mttrHoras <= slaMetaHorasPdf ? `Dentro de meta (<= ${etiquetaSlaPdfCorta})` : `Por encima de ${etiquetaSlaPdfCorta}`,
      accent: [105, 27, 49]
    },
    {
      titulo: 'PRIMERA RESPUESTA',
      valor: primeraRespTexto,
      sub: slaEsHabilPdf ? 'Horario hábil L–V (9am–5pm)' : 'Registro a atención inicial',
      accent: [105, 27, 49]
    },
    {
      titulo: 'FIRMAS CONFORMIDAD',
      valor: `${kpis.porcentajeFirma}%`,
      sub: `${kpis.resueltosConFirma} de ${totales.resueltos} resueltos`,
      accent: [105, 27, 49]
    }
  ]

  tarjetasKpi.forEach((card, idx) => {
    const x = margin + idx * (kpiW + kpiGap)
    doc.setFillColor(255, 255, 255)
    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.3)
    doc.roundedRect(x, currentY, kpiW, kpiH, 2, 2, 'FD')

    // Franja superior delgada en color vino oficial
    doc.setFillColor(...card.accent)
    doc.rect(x + 0.5, currentY, kpiW - 1, 1.4, 'F')

    doc.setFontSize(6.2)
    doc.setFont(undefined, 'bold')
    doc.setTextColor(100, 116, 139)
    doc.text(card.titulo, x + 3, currentY + 5.5)

    doc.setFontSize(12.5)
    doc.setFont(undefined, 'bold')
    doc.setTextColor(15, 23, 42)
    doc.text(card.valor, x + 3, currentY + 12.2)

    doc.setFontSize(6.4)
    doc.setFont(undefined, 'normal')
    doc.setTextColor(100, 116, 139)
    doc.text(card.sub, x + 3, currentY + 17)
  })

  currentY += kpiH + 4.5

  // ==================== SECCIÓN I: FLUJO DE REPORTES (SANKEY) + CUMPLIMIENTO DE TIEMPO ====================
  let secNum = 1
  const roman = (n) => ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][n - 1] || String(n)

  const boxH = 77
  asegurarEspacio(boxH + 14)
  currentY = dibujarBarraSeccion(
    doc,
    currentY,
    `${roman(secNum++)}. FLUJO DE REPORTES Y CUMPLIMIENTO DE TIEMPO (${etiquetaSlaPdfLarga})`,
    `En tiempo: ${kpis.cumplimientoSla}%`
  )

  doc.setFillColor(255, 255, 255)
  doc.setDrawColor(226, 232, 240)
  doc.setLineWidth(0.3)
  doc.roundedRect(margin, currentY, contentWidth, boxH, 2, 2, 'FD')

  // Parte superior: Diagrama de flujo Sankey a ancho completo respetando proporción exacta sin recorte
  const sankeyH = 54
  try {
    const sankeyImg = generarGraficaFlujoSankeyBase64(stats?.flujoSankey, totales.total)
    if (sankeyImg) {
      const ratio = 720 / 228
      const maxW = contentWidth - 6
      const maxH = sankeyH - 2
      let imgW = maxW
      let imgH = imgW / ratio
      if (imgH > maxH) {
        imgH = maxH
        imgW = imgH * ratio
      }
      const imgX = margin + (contentWidth - imgW) / 2
      const imgY = currentY + 1 + (sankeyH - 2 - imgH) / 2
      doc.addImage(sankeyImg, 'PNG', imgX, imgY, imgW, imgH)
    } else {
      doc.setFontSize(8.5)
      doc.setFont(undefined, 'normal')
      doc.setTextColor(100, 116, 139)
      doc.text('Sin reportes registrados en este periodo.', margin + contentWidth / 2, currentY + sankeyH / 2, { align: 'center' })
    }
  } catch (err) {
    console.warn('No se pudo renderizar diagrama Sankey en PDF:', err)
  }

  // Divisoria horizontal sutil entre el Sankey y el resumen de Cumplimiento de Tiempo
  const divY = currentY + sankeyH + 1
  doc.setDrawColor(226, 232, 240)
  doc.setLineWidth(0.25)
  doc.line(margin + 3.5, divY, margin + contentWidth - 3.5, divY)

  // Parte inferior: Franja compacta de Cumplimiento de Tiempo (izquierda: barra + refacciones | derecha: En tiempo / Fuera de tiempo)
  const slaY = divY + 2.5
  const leftX = margin + 4
  const leftW = contentWidth * 0.54

  doc.setFontSize(7.6)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(105, 27, 49)
  doc.text(
    slaEsHabilPdf
      ? 'Cumplimiento de tiempo (máx. 16 hrs hábiles · L–V 9am–5pm)'
      : 'Cumplimiento de tiempo de respuesta (máx. 48 hrs)',
    leftX,
    slaY + 2.5
  )

  const barY = slaY + 5.2
  const barW = leftW - 18
  doc.setFillColor(229, 231, 235)
  doc.roundedRect(leftX, barY, barW, 4.2, 1.1, 1.1, 'F')
  const pctClamped = Math.max(0, Math.min(100, Number(kpis.cumplimientoSla) || 0))
  const slaColor = pctClamped >= 85 ? [22, 163, 74] : [105, 27, 49]
  if (pctClamped > 0) {
    doc.setFillColor(...slaColor)
    doc.roundedRect(leftX, barY, Math.max(3, (pctClamped / 100) * barW), 4.2, 1.1, 1.1, 'F')
  }
  doc.setFontSize(8.8)
  doc.setFont(undefined, 'bold')
  doc.setTextColor(...slaColor)
  doc.text(`${pctClamped}%`, leftX + barW + 2.5, barY + 3.3)

  doc.setFontSize(6.6)
  doc.setFont(undefined, 'normal')
  doc.setTextColor(71, 85, 105)
  doc.text(
    `Refacciones: ${kpis.refaccionesUtilizadas}   |   Reemplazos: ${kpis.reemplazosEquipo}   |   Rezagados (+${etiquetaSlaPdfCorta}): ${rezagados.total}`,
    leftX,
    slaY + 14.2,
    { maxWidth: leftW }
  )

  // Derecha: dos tarjetas compactas En tiempo vs Fuera de tiempo
  const boxesX = leftX + leftW + 4
  const boxesTotalW = contentWidth - (boxesX - margin) - 4
  const miniW = (boxesTotalW - 3.5) / 2
  const miniY = slaY + 1.5
  const miniH = 13.2

  doc.setFillColor(240, 253, 244)
  doc.setDrawColor(187, 247, 208)
  doc.roundedRect(boxesX, miniY, miniW, miniH, 1.5, 1.5, 'FD')
  doc.setFontSize(6.4)
  doc.setTextColor(22, 101, 52)
  doc.setFont(undefined, 'bold')
  doc.text(`EN TIEMPO (<= ${etiquetaSlaPdfCorta})`, boxesX + 2.8, miniY + 4.4)
  doc.setFontSize(9.8)
  doc.text(`${kpis.slaDentro} ${kpis.slaDentro === 1 ? 'reporte' : 'reportes'}`, boxesX + 2.8, miniY + 10.4)

  doc.setFillColor(254, 242, 242)
  doc.setDrawColor(254, 202, 202)
  doc.roundedRect(boxesX + miniW + 3.5, miniY, miniW, miniH, 1.5, 1.5, 'FD')
  doc.setFontSize(6.4)
  doc.setTextColor(220, 38, 38)
  doc.setFont(undefined, 'bold')
  doc.text('FUERA DE TIEMPO', boxesX + miniW + 6.3, miniY + 4.4)
  doc.setFontSize(9.8)
  doc.text(`${kpis.slaFuera} ${kpis.slaFuera === 1 ? 'reporte' : 'reportes'}`, boxesX + miniW + 6.3, miniY + 10.4)

  currentY += boxH + 3

  // Identificación directa de folio(s) resueltos fuera de tiempo
  const SLA_48H_MS = 48 * 3600000
  const fueraListaPdf = Array.isArray(stats?.fueraDeTiempoLista)
    ? stats.fueraDeTiempoLista
    : reportes
        .map(r => {
          if (r.fueraDeTiempo) return { folio: r.folio, horas: r.tiempoResolucionHoras }
          if (r.estado === 'resuelto' && r.fecha && (r.fechaResolucion || r.updatedAt)) {
            const diff = Math.max(0, new Date(r.fechaResolucion || r.updatedAt).getTime() - new Date(r.fecha).getTime())
            if (diff > SLA_48H_MS) {
              return { folio: r.folio, horas: Math.round((diff / 3600000) * 10) / 10 }
            }
          }
          return null
        })
        .filter(Boolean)
        .sort((a, b) => (b.horas || 0) - (a.horas || 0))

  if (fueraListaPdf.length > 0) {
    const foliosTxt = fueraListaPdf
      .slice(0, 5)
      .map(f => `${f.folio} (${f.horas != null ? `${f.horas} ${f.esHabil ? 'hrs háb.' : 'hrs'}` : `+${etiquetaSlaPdfCorta}`})`)
      .join('  ·  ') + (fueraListaPdf.length > 5 ? `  ·  +${fueraListaPdf.length - 5} más` : '')

    doc.setFillColor(254, 242, 242)
    doc.setDrawColor(254, 202, 202)
    doc.roundedRect(margin, currentY, contentWidth, 7, 1.2, 1.2, 'FD')
    doc.setFontSize(7.1)
    doc.setFont(undefined, 'bold')
    doc.setTextColor(185, 28, 28)
    doc.text(
      `${fueraListaPdf.length === 1 ? `Folio fuera de tiempo (+${etiquetaSlaPdfCorta}):` : `Folios fuera de tiempo (+${etiquetaSlaPdfCorta}):`}  ${foliosTxt}`,
      margin + 3,
      currentY + 4.6,
      { maxWidth: contentWidth - 6 }
    )
    currentY += 10
  } else {
    currentY += 1.5
  }

  // ==================== SECCIÓN II: INCIDENCIAS MÁS FRECUENTES + HISTORIAL MENSUAL ====================
  if (topIncidencias.length > 0 || porMes.length > 0) {
    asegurarEspacio(52)
    currentY = dibujarBarraSeccion(
      doc,
      currentY,
      `${roman(secNum++)}. INCIDENCIAS MÁS FRECUENTES E HISTORIAL MENSUAL`,
      `Top ${topIncidencias.length}`
    )

    const bodyTop = topIncidencias.map((item, i) => [
      String(i + 1),
      item.nombre,
      modulo === 'todos' ? item.origen : '—',
      `${item.cantidad} (${item.porcentaje}%)`
    ])

    if (bodyTop.length > 0) {
      autoTable(doc, {
        startY: currentY,
        margin: { top: 12, bottom: 14, left: margin, right: margin },
        head: [modulo === 'todos'
          ? ['#', 'CATEGORÍA / TIPO DE FALLA', 'MÓDULO', 'REPORTES']
          : ['#', 'CATEGORÍA / TIPO DE FALLA', 'PARTICIPACIÓN', 'REPORTES']
        ],
        body: modulo === 'todos'
          ? bodyTop
          : topIncidencias.map((item, i) => [String(i + 1), item.nombre, `${item.porcentaje}%`, String(item.cantidad)]),
        theme: 'plain',
        headStyles: {
          fillColor: [241, 245, 249],
          textColor: [51, 65, 85],
          fontStyle: 'bold',
          fontSize: 7.8,
          cellPadding: 2
        },
        styles: {
          fontSize: 7.6,
          textColor: [51, 65, 85],
          cellPadding: 2,
          lineColor: [241, 245, 249],
          lineWidth: 0.2
        },
        columnStyles: {
          0: { halign: 'center', cellWidth: 10 },
          1: { cellWidth: 'auto', fontStyle: 'bold' },
          2: { halign: 'center', cellWidth: 34 },
          3: { halign: 'center', cellWidth: 32, fontStyle: 'bold', textColor: [105, 27, 49] }
        }
      })
      currentY = doc.lastAutoTable.finalY + 4
    }

    if (porMes.length > 0) {
      asegurarEspacio(26)
      autoTable(doc, {
        startY: currentY,
        margin: { top: 12, bottom: 14, left: margin, right: margin },
        head: [['HISTORIAL (6 MESES)', ...porMes.map(m => m.label.toUpperCase())]],
        body: [
          ['Reportes Recibidos', ...porMes.map(m => String(m.recibidos))],
          ['Reportes Resueltos', ...porMes.map(m => String(m.resueltos))]
        ],
        theme: 'grid',
        headStyles: {
          fillColor: [105, 27, 49],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7.3,
          halign: 'center',
          cellPadding: 1.8
        },
        styles: {
          fontSize: 7.5,
          textColor: [51, 65, 85],
          halign: 'center',
          cellPadding: 1.8,
          lineColor: [226, 232, 240],
          lineWidth: 0.2
        },
        columnStyles: {
          0: { halign: 'left', fontStyle: 'bold', cellWidth: 46 }
        }
      })
      currentY = doc.lastAutoTable.finalY + 6
    }
  }

  // ==================== SECCIÓN III: DESGLOSE POR MÓDULO Y UBICACIONES ====================
  asegurarEspacio(48)
  currentY = dibujarBarraSeccion(
    doc,
    currentY,
    modulo === 'todos'
      ? `${roman(secNum++)}. DESGLOSE POR MÓDULO Y UBICACIONES CON MÁS REPORTES`
      : `${roman(secNum++)}. UBICACIONES CON MAYOR CONCENTRACIÓN DE REPORTES`,
    `${totales.total} totales`
  )

  if (modulo === 'todos') {
    const o = stats?.oficina || { total: 0, resuelto: 0, en_proceso: 0, abierto: 0 }
    const s = stats?.semaforo || { total: 0, resuelto: 0, en_proceso: 0, abierto: 0 }
    const inf = stats?.infraestructura || { total: 0, resuelto: 0, en_proceso: 0, abierto: 0 }

    autoTable(doc, {
      startY: currentY,
      margin: { top: 12, bottom: 14, left: margin, right: margin },
      head: [['MÓDULO OPERATIVO', 'TOTAL', 'RESUELTOS', 'EN PROCESO', 'PENDIENTES']],
      body: [
        ['Reportes Tecnológicos (Oficinas)', String(o.total), String(o.resuelto), String(o.en_proceso), String(o.abierto)],
        ['Red Semafórica (Cruceros)', String(s.total), String(s.resuelto), String(s.en_proceso), String(s.abierto)],
        ['Infraestructura (Sedes / Estaciones)', String(inf.total), String(inf.resuelto), String(inf.en_proceso), String(inf.abierto)],
        ['TOTAL CONSOLIDADO', String(totales.total), String(totales.resueltos), String(totales.en_proceso), String(totales.abiertos)]
      ],
      theme: 'plain',
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [51, 65, 85],
        fontStyle: 'bold',
        fontSize: 7.6,
        halign: 'center',
        cellPadding: 2
      },
      styles: {
        fontSize: 7.6,
        textColor: [51, 65, 85],
        halign: 'center',
        cellPadding: 2,
        lineColor: [241, 245, 249],
        lineWidth: 0.2
      },
      columnStyles: {
        0: { halign: 'left', cellWidth: 'auto' }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.index === 3) {
          data.cell.styles.fontStyle = 'bold'
          data.cell.styles.fillColor = [250, 240, 243]
          data.cell.styles.textColor = [105, 27, 49]
        }
      }
    })
    currentY = doc.lastAutoTable.finalY + 4
  }

  const ubicacionesLista = modulo === 'semaforo'
    ? (stats?.topCruceros || []).map(u => [u.nombre, 'Crucero', String(u.cantidad)])
    : modulo === 'infraestructura'
      ? (stats?.topSedes || []).map(u => [u.nombre, 'Sede', String(u.cantidad)])
      : [
          ...(stats?.topAreas || []).map(u => [u.nombre, 'Área / Dirección', String(u.cantidad)]),
          ...(modulo === 'todos' ? (stats?.topCruceros || []).slice(0, 3).map(u => [u.nombre, 'Crucero Semafórico', String(u.cantidad)]) : [])
        ]

  if (ubicacionesLista.length > 0) {
    asegurarEspacio(32)
    autoTable(doc, {
      startY: currentY,
      margin: { top: 12, bottom: 14, left: margin, right: margin },
      head: [['UBICACIÓN / ÁREA / CRUCERO', 'TIPO', 'REPORTES']],
      body: ubicacionesLista,
      theme: 'plain',
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [51, 65, 85],
        fontStyle: 'bold',
        fontSize: 7.6,
        cellPadding: 2
      },
      styles: {
        fontSize: 7.5,
        textColor: [51, 65, 85],
        cellPadding: 1.9,
        lineColor: [241, 245, 249],
        lineWidth: 0.2
      },
      columnStyles: {
        0: { cellWidth: 'auto' },
        1: { halign: 'center', cellWidth: 40 },
        2: { halign: 'center', cellWidth: 26, fontStyle: 'bold', textColor: [105, 27, 49] }
      }
    })
    currentY = doc.lastAutoTable.finalY + 6
  }

  // ==================== SECCIÓN IV: INVENTARIOS Y RESGUARDOS (SOLO EN GENERAL) ====================
  if (modulo === 'todos' && inventario) {
    asegurarEspacio(38)
    currentY = dibujarBarraSeccion(
      doc,
      currentY,
      `${roman(secNum++)}. INVENTARIOS Y RESGUARDOS VIGENTES SITRAC-H`,
      'Corte actual'
    )

    autoTable(doc, {
      startY: currentY,
      margin: { top: 12, bottom: 14, left: margin, right: margin },
      head: [['CATEGORÍA PATRIMONIAL', 'TOTAL REGISTRADO', 'DETALLE OPERATIVO']],
      body: [
        ['Equipos Tecnológicos', String(inventario.equiposTecnologicos?.total || 0), `${inventario.equiposTecnologicos?.activos || 0} equipos en estatus Activo`],
        ['Controladores Viales', String(inventario.controladoresSemaforo?.total || 0), 'Cruces censados en red semafórica'],
        ['Almacén y Existencias', `${inventario.existencias?.totalUnidades || 0} unidades`, `${inventario.existencias?.registros || 0} claves (${inventario.existencias?.bajoStock || 0} con stock bajo)`],
        ['Mobiliario Oficial', String(inventario.mobiliario?.total || 0), 'Bienes muebles inventariados'],
        ['Resguardos Oficiales', String(inventario.resguardos?.total || 0), `${inventario.resguardos?.activos || 0} activos · ${inventario.resguardos?.firmados || 0} digitalizados`]
      ],
      theme: 'plain',
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [51, 65, 85],
        fontStyle: 'bold',
        fontSize: 7.6,
        cellPadding: 2
      },
      styles: {
        fontSize: 7.5,
        textColor: [51, 65, 85],
        cellPadding: 2,
        lineColor: [241, 245, 249],
        lineWidth: 0.2
      },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 52 },
        1: { halign: 'center', fontStyle: 'bold', textColor: [105, 27, 49], cellWidth: 36 },
        2: { cellWidth: 'auto' }
      }
    })
    currentY = doc.lastAutoTable.finalY + 6
  }

  // ==================== SECCIÓN: ATENCIÓN POR TÉCNICO ====================
  const tecnicosPdf = Array.isArray(stats?.tecnicos) ? stats.tecnicos : []
  if (tecnicosPdf.length > 0) {
    asegurarEspacio(45)
    currentY = dibujarBarraSeccion(
      doc,
      currentY,
      `${roman(secNum++)}. ATENCIÓN POR TÉCNICO`,
      `${tecnicosPdf.length} ${tecnicosPdf.length === 1 ? 'técnico' : 'técnicos'}`
    )

    autoTable(doc, {
      startY: currentY,
      margin: { top: 12, bottom: 14, left: margin, right: margin },
      head: [['#', 'TÉCNICO', 'RESUELTOS', 'EN PROCESO', 'TOTAL ATENDIDOS', 'PARTICIPACIÓN']],
      body: tecnicosPdf.map((t, i) => [
        String(i + 1),
        formatearNombrePorApellido(t.nombre),
        String(t.resueltos),
        String(t.enProceso),
        String(t.atendidos),
        `${t.participacion}%`
      ]),
      theme: 'plain',
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [105, 27, 49],
        fontStyle: 'bold',
        fontSize: 7.2,
        halign: 'center',
        cellPadding: 1.9
      },
      styles: {
        fontSize: 7.4,
        textColor: [51, 65, 85],
        cellPadding: 2,
        lineColor: [241, 245, 249],
        lineWidth: 0.2
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        1: { fontStyle: 'bold', textColor: [15, 23, 42] },
        2: { halign: 'center', fontStyle: 'bold', textColor: [6, 95, 70], cellWidth: 26 },
        3: { halign: 'center', textColor: [30, 64, 175], cellWidth: 26 },
        4: { halign: 'center', fontStyle: 'bold', textColor: [105, 27, 49], cellWidth: 30 },
        5: { halign: 'center', fontStyle: 'bold', cellWidth: 28 }
      }
    })
    currentY = doc.lastAutoTable.finalY + 6
  }

  // ==================== SECCIÓN V: REPORTES REZAGADOS (+48 HRS) ====================
  if (rezagados.lista.length > 0) {
    asegurarEspacio(48)
    currentY = dibujarBarraSeccion(
      doc,
      currentY,
      `${roman(secNum++)}. REPORTES REZAGADOS (+${etiquetaSlaPdfLarga} SIN ATENDER)`,
      `${rezagados.total} alerta${rezagados.total === 1 ? '' : 's'}`
    )

    autoTable(doc, {
      startY: currentY,
      margin: { top: 12, bottom: 14, left: margin, right: margin },
      head: [['FOLIO', 'INCIDENCIA', 'UBICACIÓN', 'ESTATUS', 'ANTIGÜEDAD']],
      body: rezagados.lista.map(r => [
        r.folio,
        r.categoria || '—',
        r.ubicacion || '—',
        r.estado === 'en_proceso' ? 'En Proceso' : 'Pendiente',
        r.diasAbierto >= 1 ? `${r.diasAbierto} día(s)` : `${r.horasAbierto} hrs`
      ]),
      theme: 'plain',
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [105, 27, 49],
        fontStyle: 'bold',
        fontSize: 7.4,
        cellPadding: 1.9
      },
      styles: {
        fontSize: 7.3,
        textColor: [51, 65, 85],
        cellPadding: 1.9,
        lineColor: [241, 245, 249],
        lineWidth: 0.2
      },
      columnStyles: {
        0: { fontStyle: 'bold', textColor: [105, 27, 49], cellWidth: 26 },
        3: { halign: 'center', cellWidth: 22, fontStyle: 'bold' },
        4: { halign: 'center', fontStyle: 'bold', textColor: [220, 38, 38], cellWidth: 24 }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 3) {
          const val = String(data.cell.raw || '').toLowerCase()
          if (val.includes('proceso')) {
            data.cell.styles.textColor = [30, 64, 175]
          } else {
            data.cell.styles.textColor = [185, 28, 28]
          }
        }
      }
    })
    currentY = doc.lastAutoTable.finalY + 5.5
  }

  // ==================== SECCIÓN VI: CRUCEROS / EQUIPOS CON FALLAS FRECUENTES ====================
  if (reincidencias.length > 0) {
    asegurarEspacio(40)
    const tituloReincidencias = modulo === 'oficina'
      ? 'EQUIPOS CON FALLAS FRECUENTES'
      : modulo === 'infraestructura'
        ? 'SEDES CON FALLAS FRECUENTES'
        : modulo === 'semaforo'
          ? 'CRUCEROS CON FALLAS FRECUENTES'
          : 'CRUCEROS Y EQUIPOS CON FALLAS FRECUENTES'
    currentY = dibujarBarraSeccion(
      doc,
      currentY,
      `${roman(secNum++)}. ${tituloReincidencias}`,
      `${reincidencias.length} caso${reincidencias.length === 1 ? '' : 's'}`
    )

    autoTable(doc, {
      startY: currentY,
      margin: { top: 12, bottom: 14, left: margin, right: margin },
      head: [['CRUCERO / EQUIPO', 'TIPO', 'FALLAS REGISTRADAS', 'REPORTES']],
      body: reincidencias.map(item => [
        item.nombre,
        item.tipo,
        item.detalle || '—',
        `${item.cantidad} reportes`
      ]),
      theme: 'plain',
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [105, 27, 49],
        fontStyle: 'bold',
        fontSize: 7.4,
        cellPadding: 1.9
      },
      styles: {
        fontSize: 7.3,
        textColor: [51, 65, 85],
        cellPadding: 1.9,
        lineColor: [241, 245, 249],
        lineWidth: 0.2
      },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 64 },
        1: { cellWidth: 34 },
        3: { halign: 'center', fontStyle: 'bold', textColor: [105, 27, 49], cellWidth: 24 }
      }
    })
    currentY = doc.lastAutoTable.finalY + 5.5
  }

  // ==================== SECCIÓN FINAL: DETALLE DE REPORTES ====================
  if (reportes.length > 0) {
    asegurarEspacio(45)
    currentY = dibujarBarraSeccion(
      doc,
      currentY,
      `${roman(secNum++)}. DETALLE DE REPORTES DEL PERIODO`,
      `${reportes.length} registros`
    )

    const bodyDetalle = reportes.map((r, idx) => [
      String(idx + 1),
      r.folio || '—',
      r.fecha ? new Date(r.fecha).toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—',
      r.solicitante ? formatearNombrePorApellido(r.solicitante) : '—',
      r.tipo === 'Semáforo' ? (r.crucero || r.estacion || '—') : `${r.area || '—'} / ${r.sede || '—'}`,
      r.categoriaDetalle || r.categoria || '—',
      r.tecnicoNombre ? formatearNombrePorApellido(r.tecnicoNombre) : 'Sin asignar',
      r.estado === 'resuelto' ? 'Resuelto' : r.estado === 'en_proceso' ? 'En Proceso' : 'Pendiente'
    ])

    autoTable(doc, {
      startY: currentY,
      margin: { top: 12, bottom: 14, left: margin, right: margin },
      head: [['#', 'FOLIO', 'FECHA', 'SOLICITANTE', 'ÁREA / CRUCERO', 'CATEGORÍA', 'TÉCNICO', 'ESTADO']],
      body: bodyDetalle,
      theme: 'striped',
      headStyles: {
        fillColor: [105, 27, 49],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.0,
        halign: 'center'
      },
      styles: {
        fontSize: 6.7,
        textColor: [51, 65, 85],
        cellPadding: 1.7
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 7 },
        1: { halign: 'center', cellWidth: 20, fontStyle: 'bold', textColor: [105, 27, 49] },
        2: { halign: 'center', cellWidth: 16 },
        3: { cellWidth: 27 },
        4: { cellWidth: 42 },
        5: { cellWidth: 29 },
        6: { cellWidth: 26 },
        7: { halign: 'center', cellWidth: 20, fontStyle: 'bold' }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 6) {
          if (String(data.cell.raw || '').trim() === 'Sin asignar') {
            data.cell.styles.textColor = [148, 163, 184]
            data.cell.styles.fontStyle = 'italic'
          }
        }
        if (data.section === 'body' && data.column.index === 7) {
          const val = String(data.cell.raw || '').toLowerCase()
          if (val === 'resuelto') {
            data.cell.styles.textColor = [6, 95, 70]
            data.cell.styles.fillColor = [236, 253, 245]
          } else if (val.includes('proceso')) {
            data.cell.styles.textColor = [30, 64, 175]
            data.cell.styles.fillColor = [239, 246, 255]
          } else {
            // Unificado con la gráfica de dona: Rojo para Pendientes
            data.cell.styles.textColor = [185, 28, 28]
            data.cell.styles.fillColor = [254, 242, 242]
          }
        }
      }
    })
    currentY = doc.lastAutoTable.finalY + 8
  }

  agregarPiesDePagina(doc)
  const periodoSlug = periodoTexto.replace(/[\s\(\),/:]+/g, '_')
  abrirVistaPreviaPdf(
    doc,
    `Estadisticas_SITRAC-H_${slugModulo[modulo] || 'General'}_${periodoSlug}.pdf`,
    tituloPorModulo[modulo] || 'Reporte de Estadísticas'
  )
}
