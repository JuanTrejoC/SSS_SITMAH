import { useState, useEffect, useMemo, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { API_BASE_URL } from '../config'
import { obtenerRangoSemanaTexto } from '../utils/dateUtils'
import { generarReporteEstadisticasPDF } from '../utils/reporteEjecutivoPdf'
import { generarReporteVisualEstadisticasPDF } from '../utils/reporteVisualPdf'
import { formatearNombrePorApellido } from '../utils/formatoNombre'
import Swal from 'sweetalert2'
import {
  Clock,
  Timer,
  Monitor,
  TrafficCone,
  Package,
  Armchair,
  FileCheck2,
  Building2,
  Search,
  Loader2,
  AlertTriangle,
  Repeat,
  Calendar,
  CheckCircle2,
  FileDown,
  Presentation,
  Users
} from 'lucide-react'

const COLORS = {
  guinda: '#691B31',
  guindaSuave: '#FDF2F4',
  dorado: '#BC955B',
  doradoOscuro: '#9A743B',
  doradoSuave: '#FAF6EE',
  verde: '#16A34A',
  verdeOscuro: '#166534',
  verdeSuave: '#F0FDF4',
  ambar: '#D97706',
  ambarSuave: '#FFFBEB',
  rojo: '#DC2626',
  rojoSuave: '#FEF2F2',
  bg: '#F8FAFC',
  card: '#FFFFFF',
  border: '#E5E7EB',
  text: '#111827',
  textSec: '#4B5563',
  textMuted: '#6B7280'
}

const CARD = {
  backgroundColor: COLORS.card,
  borderRadius: '12px',
  border: `1px solid ${COLORS.border}`,
  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
  padding: '1.25rem'
}

function formatearTiempoRespuesta(minutos, esHabil = false) {
  const sufMin = esHabil ? 'min háb.' : 'min'
  const sufHrs = esHabil ? 'hrs háb.' : 'hrs'
  if (!minutos || minutos <= 0) return { valor: '0', unidad: sufMin }
  if (minutos < 60) return { valor: String(minutos), unidad: sufMin }
  const horas = Math.round((minutos / 60) * 10) / 10
  return { valor: String(horas), unidad: sufHrs }
}

function obtenerFechaIsoLocal(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function obtenerSemanaIsoActual(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7)
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`
}

const MESES_OPCIONES = [
  { value: '1', label: 'Enero' },
  { value: '2', label: 'Febrero' },
  { value: '3', label: 'Marzo' },
  { value: '4', label: 'Abril' },
  { value: '5', label: 'Mayo' },
  { value: '6', label: 'Junio' },
  { value: '7', label: 'Julio' },
  { value: '8', label: 'Agosto' },
  { value: '9', label: 'Septiembre' },
  { value: '10', label: 'Octubre' },
  { value: '11', label: 'Noviembre' },
  { value: '12', label: 'Diciembre' }
]

/**
 * Etiqueta de variación respecto al periodo anterior
 */
function DeltaBadge({ valor, sufijo = '', etiqueta, invertirColor = false }) {
  if (valor === null || valor === undefined || !etiqueta) return null
  const esPositivo = valor > 0
  const esCero = valor === 0
  const esBueno = esCero ? null : (invertirColor ? !esPositivo : esPositivo)
  const color = esCero ? COLORS.textMuted : esBueno ? COLORS.verdeOscuro : COLORS.rojo
  const bg = esCero ? '#F3F4F6' : esBueno ? COLORS.verdeSuave : COLORS.rojoSuave
  const signo = esPositivo ? '+' : ''

  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '3px',
      fontSize: '0.7rem',
      fontWeight: 600,
      color,
      backgroundColor: bg,
      padding: '0.12rem 0.45rem',
      borderRadius: '6px'
    }}>
      {signo}{valor}{sufijo} {etiqueta}
    </span>
  )
}

/**
 * Mini línea de tendencia de reportes resueltos
 */
function MiniTendencia({ datos = [] }) {
  const valores = datos.length > 0 ? datos.map(d => d.resueltos) : [0, 0, 0, 0, 0, 0]
  const max = Math.max(...valores, 1)
  const w = 92
  const h = 28
  const pad = 3

  const puntos = valores.map((v, i) => {
    const x = pad + (i / Math.max(valores.length - 1, 1)) * (w - pad * 2)
    const y = h - pad - (v / max) * (h - pad * 2)
    return { x, y }
  })

  const pathD = puntos.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ')

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ overflow: 'visible' }}>
      <path d={pathD} fill="none" stroke={COLORS.verde} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * Diagrama de flujo Sankey: Origen dinámico -> Prioridad -> Estatus
 */
function DiagramaFlujo({ flujo, total }) {
  const [hoverLink, setHoverLink] = useState(null)

  const W = 620
  const H = 225
  const padY = 16
  const colX = [145, 325, 495]
  const nodeW = 12
  const gap = 12

  const paletaOrigen = [COLORS.guinda, COLORS.dorado, '#4B5563', '#8C2D46', '#9A743B']

  const colColors = {
    'Tecnológicos': COLORS.guinda,
    'Semáforos': COLORS.dorado,
    'Infraestructura': '#4B5563',
    'alta': '#DC2626',
    'media': '#D97706',
    'baja': '#2563EB',
    'resuelto': COLORS.verde,
    'en_proceso': COLORS.ambar,
    'abierto': COLORS.rojo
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

  const layout = useMemo(() => {
    if (!flujo || total === 0) return null

    const layoutCol = (items, x, usarPaletaDinamica = false) => {
      const activos = items.filter(i => i.value > 0)
      const usableH = H - padY * 2 - Math.max(activos.length - 1, 0) * gap
      const sum = activos.reduce((a, b) => a + b.value, 0) || 1
      const minH = Math.min(18, usableH / Math.max(activos.length, 1))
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
      let y = padY
      const map = {}
      activos.forEach((item, idx) => {
        const h = heights[idx]
        const rawLabel = colLabels[item.id] || item.label || item.id
        map[item.id] = {
          id: item.id,
          label: rawLabel,
          shortLabel: rawLabel.length > 20 ? `${rawLabel.slice(0, 19)}…` : rawLabel,
          value: item.value,
          x,
          y,
          h,
          color: colColors[item.id] || (usarPaletaDinamica ? paletaOrigen[idx % paletaOrigen.length] : COLORS.guinda),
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

    const buildRibbons = (links, fromMap, toMap, prefix) => {
      return (links || []).map((l, idx) => {
        const src = fromMap[l.from]
        const dst = toMap[l.to]
        if (!src || !dst || l.value <= 0) return null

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

        const path = `
          M ${x0} ${y0Top}
          C ${cx} ${y0Top}, ${cx} ${y1Top}, ${x1} ${y1Top}
          L ${x1} ${y1Bot}
          C ${cx} ${y1Bot}, ${cx} ${y0Bot}, ${x0} ${y0Bot}
          Z
        `

        return {
          key: `${prefix}-${idx}`,
          fromLabel: src.label,
          toLabel: dst.label,
          value: l.value,
          path,
          color: src.color
        }
      }).filter(Boolean)
    }

    return {
      nodes0: Object.values(c0),
      nodes1: Object.values(c1),
      nodes2: Object.values(c2),
      ribbons: [
        ...buildRibbons(flujo.linksOrigenPrioridad, c0, c1, 'op'),
        ...buildRibbons(flujo.linksPrioridadEstado, c1, c2, 'pe')
      ]
    }
  }, [flujo, total])

  if (!layout || total === 0) {
    return (
      <div style={{ height: '210px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: COLORS.textMuted, fontSize: '0.9rem' }}>
        Sin reportes en este periodo.
      </div>
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 2rem 0.35rem 0.75rem', fontSize: '0.72rem', fontWeight: 600, color: COLORS.textMuted }}>
        <span>{flujo?.etiquetaColumnaOrigen || 'Módulo'}</span>
        <span>Prioridad</span>
        <span>Estatus</span>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', maxHeight: '235px', display: 'block' }}>
        {layout.ribbons.map(r => (
          <path
            key={r.key}
            d={r.path}
            fill={r.color}
            fillOpacity={hoverLink ? (hoverLink.key === r.key ? 0.45 : 0.08) : 0.22}
            style={{ cursor: 'pointer', transition: 'fill-opacity 0.15s' }}
            onMouseEnter={() => setHoverLink(r)}
            onMouseLeave={() => setHoverLink(null)}
          />
        ))}

        {layout.nodes0.map(n => (
          <g key={`n0-${n.id}`}>
            <title>{`${n.label}: ${n.value}`}</title>
            <rect x={n.x} y={n.y} width={nodeW} height={n.h} rx="3" fill={n.color} />
            <text x={n.x - 8} y={n.y + n.h / 2 - 4} textAnchor="end" fontSize="10.5" fontWeight="600" fill={COLORS.text}>
              {n.shortLabel}
            </text>
            <text x={n.x - 8} y={n.y + n.h / 2 + 10} textAnchor="end" fontSize="10" fill={COLORS.textMuted}>
              {n.value} ({Math.round((n.value / total) * 100)}%)
            </text>
          </g>
        ))}

        {layout.nodes1.map(n => (
          <g key={`n1-${n.id}`}>
            <rect x={n.x} y={n.y} width={nodeW} height={n.h} rx="3" fill={n.color} />
            <rect
              x={n.x + nodeW / 2 - 36}
              y={n.y + n.h / 2 - 10}
              width="72"
              height="20"
              rx="4"
              fill="#FFFFFF"
              stroke={COLORS.border}
              strokeWidth="0.8"
            />
            <text x={n.x + nodeW / 2} y={n.y + n.h / 2 + 3.5} textAnchor="middle" fontSize="10" fontWeight="600" fill={COLORS.text}>
              {n.label}: {n.value}
            </text>
          </g>
        ))}

        {layout.nodes2.map(n => (
          <g key={`n2-${n.id}`}>
            <rect x={n.x} y={n.y} width={nodeW} height={n.h} rx="3" fill={n.color} />
            <text x={n.x + nodeW + 8} y={n.y + n.h / 2 - 4} textAnchor="start" fontSize="11" fontWeight="600" fill={COLORS.text}>
              {n.label}
            </text>
            <text x={n.x + nodeW + 8} y={n.y + n.h / 2 + 10} textAnchor="start" fontSize="10" fill={COLORS.textMuted}>
              {n.value} ({Math.round((n.value / total) * 100)}%)
            </text>
          </g>
        ))}
      </svg>

      <div style={{ minHeight: '22px', marginTop: '0.25rem', textAlign: 'center', fontSize: '0.78rem', color: hoverLink ? COLORS.guinda : COLORS.textMuted }}>
        {hoverLink
          ? `${hoverLink.fromLabel} → ${hoverLink.toLabel}: ${hoverLink.value} reporte${hoverLink.value === 1 ? '' : 's'}`
          : 'Coloca el cursor sobre una línea para ver el detalle.'}
      </div>
    </div>
  )
}

/**
 * Medidor semicircular de cumplimiento de tiempo de respuesta (<= 48 horas)
 */
function MedidorSLA({
  porcentaje = 0,
  dentro = 0,
  fuera = 0,
  metaHoras = 48,
  esHabil = false,
  fueraLista = [],
  soloFueraActivo = false,
  onVerFueraDeTiempo
}) {
  const clamped = Math.max(0, Math.min(100, porcentaje))
  const r = 70
  const cx = 100
  const cy = 94
  const circ = Math.PI * r
  const offset = circ - (clamped / 100) * circ

  const angleRad = Math.PI + (clamped / 100) * Math.PI
  const nx = cx + 52 * Math.cos(angleRad)
  const ny = cy + 52 * Math.sin(angleRad)

  const colorNivel = clamped >= 85 ? COLORS.verdeOscuro : clamped >= 60 ? COLORS.doradoOscuro : COLORS.rojo
  const etiquetaMetaCorta = esHabil ? `${metaHoras}h háb.` : `${metaHoras}h`
  const etiquetaMetaLarga = esHabil ? `${metaHoras} horas hábiles (L–V 9am–5pm)` : `${metaHoras} horas`

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      <svg viewBox="0 0 200 112" style={{ width: '100%', maxWidth: '220px', overflow: 'visible' }}>
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="#E5E7EB"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke={colorNivel}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
        />
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={COLORS.guinda} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="5" fill={COLORS.guinda} />
        <text x={cx - r} y={cy + 15} textAnchor="middle" fontSize="9.5" fill={COLORS.textMuted}>0%</text>
        <text x={cx + r} y={cy + 15} textAnchor="middle" fontSize="9.5" fill={COLORS.textMuted}>100%</text>
      </svg>

      <div style={{ textAlign: 'center', marginTop: '-0.2rem' }}>
        <div style={{ fontSize: '1.85rem', fontWeight: 700, color: colorNivel, lineHeight: 1.1 }}>{clamped}%</div>
        <div style={{ fontSize: '0.78rem', color: COLORS.textMuted, marginTop: '0.2rem' }}>
          Atendidos en menos de {etiquetaMetaLarga}
        </div>
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem', width: '100%', maxWidth: '340px' }}>
        <div style={{ flex: 1, backgroundColor: COLORS.verdeSuave, border: '1px solid #BBF7D0', borderRadius: '8px', padding: '0.5rem', textAlign: 'center' }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 600, color: COLORS.verdeOscuro }}>En tiempo (≤ {etiquetaMetaCorta})</div>
          <div style={{ fontSize: '1.15rem', fontWeight: 700, color: COLORS.verdeOscuro }}>{dentro}</div>
        </div>
        <button
          type="button"
          onClick={() => { if (fuera > 0 && onVerFueraDeTiempo) onVerFueraDeTiempo() }}
          disabled={fuera === 0}
          title={fuera > 0 ? 'Clic para filtrar los reportes fuera de tiempo en el detalle' : ''}
          style={{
            flex: 1,
            backgroundColor: soloFueraActivo ? '#FEE2E2' : COLORS.rojoSuave,
            border: `1px solid ${soloFueraActivo ? COLORS.rojo : '#FECACA'}`,
            borderRadius: '8px',
            padding: '0.5rem',
            textAlign: 'center',
            cursor: fuera > 0 ? 'pointer' : 'default',
            transition: 'all 0.15s ease'
          }}
        >
          <div style={{ fontSize: '0.7rem', fontWeight: 600, color: COLORS.rojo }}>Fuera de tiempo</div>
          <div style={{ fontSize: '1.15rem', fontWeight: 700, color: COLORS.rojo }}>{fuera}</div>
          {fuera > 0 && (
            <div style={{ fontSize: '0.66rem', color: '#991B1B', marginTop: '0.1rem', textDecoration: 'underline' }}>
              {soloFueraActivo ? 'Quitar filtro' : 'Ver folio(s)'}
            </div>
          )}
        </button>
      </div>

      {fueraLista.length > 0 && (
        <div
          style={{
            marginTop: '0.75rem',
            width: '100%',
            maxWidth: '340px',
            backgroundColor: '#FEF2F2',
            border: '1px solid #FECACA',
            borderRadius: '8px',
            padding: '0.5rem 0.65rem',
            fontSize: '0.74rem',
            color: '#991B1B'
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>
            {fueraLista.length === 1 ? `Reporte fuera de tiempo (+${etiquetaMetaCorta}):` : `Reportes fuera de tiempo (+${etiquetaMetaCorta}):`}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
            {fueraLista.slice(0, 4).map((item) => (
              <button
                key={`${item.tipo}-${item.folio}`}
                type="button"
                onClick={() => onVerFueraDeTiempo && onVerFueraDeTiempo(item.folio)}
                style={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #FCA5A5',
                  borderRadius: '6px',
                  padding: '0.18rem 0.45rem',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  color: '#991B1B',
                  cursor: 'pointer'
                }}
              >
                {item.folio} · {item.horas} {item.esHabil ? 'hrs háb.' : 'hrs'}
              </button>
            ))}
            {fueraLista.length > 4 && (
              <span style={{ alignSelf: 'center', fontSize: '0.71rem', color: '#B91C1C', fontWeight: 600 }}>
                +{fueraLista.length - 4} más
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Gráfica de barras mensual (Recibidos vs Resueltos) con etiquetas numéricas encima
 */
function GraficaMensual({ meses = [] }) {
  const maxVal = Math.max(...meses.map(m => Math.max(m.recibidos, m.resueltos)), 1)

  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '0.5rem', height: '142px', paddingTop: '0.5rem' }}>
      {meses.map((m, idx) => {
        const hRec = Math.max(m.recibidos > 0 ? 12 : 3, Math.round((m.recibidos / maxVal) * 90))
        const hRes = Math.max(m.resueltos > 0 ? 12 : 3, Math.round((m.resueltos / maxVal) * 90))
        return (
          <div key={idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '5px', height: '110px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                {m.recibidos > 0 && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, color: COLORS.textSec, lineHeight: 1 }}>
                    {m.recibidos}
                  </span>
                )}
                <div
                  title={`${m.label}: ${m.recibidos} recibidos`}
                  style={{ width: '15px', height: `${hRec}px`, backgroundColor: '#CBD5E1', borderRadius: '3px 3px 0 0' }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                {m.resueltos > 0 && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, color: COLORS.guinda, lineHeight: 1 }}>
                    {m.resueltos}
                  </span>
                )}
                <div
                  title={`${m.label}: ${m.resueltos} resueltos`}
                  style={{ width: '15px', height: `${hRes}px`, backgroundColor: COLORS.guinda, borderRadius: '3px 3px 0 0' }}
                />
              </div>
            </div>
            <span style={{ fontSize: '0.72rem', fontWeight: 600, color: COLORS.textMuted }}>{m.label}</span>
          </div>
        )
      })}
    </div>
  )
}

export default function Estadisticas() {
  const { user } = useAuth()
  const [moduloFiltro, setModuloFiltro] = useState('todos')
  const [filtroTiempo, setFiltroTiempo] = useState('todo')

  const hoy = new Date()
  const anioActual = hoy.getFullYear()
  const [diaFiltro, setDiaFiltro] = useState(obtenerFechaIsoLocal(hoy))
  const [semanaFiltro, setSemanaFiltro] = useState(obtenerSemanaIsoActual(hoy))
  const [mesFiltro, setMesFiltro] = useState(String(hoy.getMonth() + 1))
  const [anioFiltro, setAnioFiltro] = useState(String(anioActual))
  const weekInputRef = useRef(null)

  const aniosDisponibles = [anioActual - 2, anioActual - 1, anioActual, anioActual + 1].map(String)

  const [filtroLista, setFiltroLista] = useState('total')
  const [soloFueraDeTiempo, setSoloFueraDeTiempo] = useState(false)
  const [soloSinFirma, setSoloSinFirma] = useState(false)
  const [tecnicoFiltro, setTecnicoFiltro] = useState('')
  const [tabUbicacion, setTabUbicacion] = useState('areas')
  const [busqueda, setBusqueda] = useState('')
  const [cargando, setCargando] = useState(true)
  const [generandoPdf, setGenerandoPdf] = useState(false)
  const [generandoPdfVisual, setGenerandoPdfVisual] = useState(false)
  const [stats, setStats] = useState(null)
  const tablaDetalleRef = useRef(null)

  const seleccionarTecnico = (nombreTecnico) => {
    setTecnicoFiltro(prev => (prev === nombreTecnico ? '' : nombreTecnico))
    setSoloFueraDeTiempo(false)
    setSoloSinFirma(false)
    setTimeout(() => {
      tablaDetalleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
  }

  const verReportesFueraDeTiempo = (folioEspecifico = null) => {
    setSoloSinFirma(false)
    if (folioEspecifico) {
      setSoloFueraDeTiempo(true)
      setBusqueda(folioEspecifico)
    } else {
      setBusqueda('')
      setSoloFueraDeTiempo(prev => !prev)
    }
    setTimeout(() => {
      tablaDetalleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
  }

  const verReportesSinFirma = () => {
    setSoloFueraDeTiempo(false)
    setTecnicoFiltro('')
    setBusqueda('')
    setSoloSinFirma(prev => !prev)
    setTimeout(() => {
      tablaDetalleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
  }

  const handleDescargarPDF = async () => {
    if (!stats || generandoPdf) return
    try {
      setGenerandoPdf(true)
      Swal.fire({
        title: 'Generando Reporte PDF',
        text: 'Compilando métricas, gráficas y detalle del periodo...',
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
      })
      await generarReporteEstadisticasPDF(stats, {
        modulo: moduloFiltro,
        tipoFiltro: filtroTiempo,
        diaFiltro,
        semanaFiltro,
        mesFiltro,
        anioFiltro
      })
      Swal.close()
    } catch (err) {
      console.error('Error al generar PDF de estadísticas:', err)
      Swal.fire('Error', 'No se pudo generar el reporte PDF: ' + err.message, 'error')
    } finally {
      setGenerandoPdf(false)
    }
  }

  const handleDescargarPDFVisual = async () => {
    if (!stats || generandoPdfVisual) return
    try {
      setGenerandoPdfVisual(true)
      Swal.fire({
        title: 'Generando Reporte Visual',
        text: 'Compilando gráficas, velocímetro y ubicaciones en formato horizontal...',
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
      })
      await generarReporteVisualEstadisticasPDF(stats, {
        modulo: moduloFiltro,
        tipoFiltro: filtroTiempo,
        diaFiltro,
        semanaFiltro,
        mesFiltro,
        anioFiltro
      })
      Swal.close()
    } catch (err) {
      console.error('Error al generar Reporte Visual PDF:', err)
      Swal.fire('Error', 'No se pudo generar el Reporte Visual PDF: ' + err.message, 'error')
    } finally {
      setGenerandoPdfVisual(false)
    }
  }

  const cambiarModulo = (nuevoModulo) => {
    setModuloFiltro(nuevoModulo)
    setFiltroLista('total')
    setSoloFueraDeTiempo(false)
    setSoloSinFirma(false)
    setTecnicoFiltro('')
    if (nuevoModulo === 'semaforo') {
      setTabUbicacion('cruceros')
    } else if (nuevoModulo === 'infraestructura') {
      setTabUbicacion('sedes')
    } else {
      setTabUbicacion('areas')
    }
  }

  useEffect(() => {
    const cargarEstadisticas = async () => {
      if (!user?.token) return
      setCargando(true)
      try {
        let url = `${API_BASE_URL}/api/admin/estadisticas?filtroTiempo=${filtroTiempo}&modulo=${moduloFiltro}`
        if (filtroTiempo === 'dia' && diaFiltro) {
          url += `&dia=${diaFiltro}`
        } else if (filtroTiempo === 'semana' && semanaFiltro) {
          url += `&semana=${semanaFiltro}`
        } else if (filtroTiempo === 'mes') {
          url += `&mes=${mesFiltro}&anio=${anioFiltro}`
        } else if (filtroTiempo === 'año') {
          url += `&anio=${anioFiltro}`
        }
        const response = await fetch(url, {
          headers: { 'Authorization': `Bearer ${user.token}` }
        })
        const json = await response.json()
        if (response.ok && json.ok) {
          setStats(json.data)
        }
      } catch (err) {
        console.error('Error al cargar estadísticas:', err)
      } finally {
        setCargando(false)
      }
    }

    cargarEstadisticas()
  }, [user, filtroTiempo, moduloFiltro, diaFiltro, semanaFiltro, mesFiltro, anioFiltro])

  const totales = stats?.totales || { total: 0, abiertos: 0, en_proceso: 0, resueltos: 0 }
  const totalesGenerales = stats?.totalesGenerales || { todos: 0, oficina: 0, semaforo: 0, infraestructura: 0 }
  const comparativa = stats?.comparativa || { tieneComparativa: false }
  const rezagados = stats?.rezagados || { total: 0, lista: [] }
  const reincidencias = stats?.reincidencias || []

  const kpis = stats?.kpis || {
    tasaResolucion: 0,
    mttrHoras: 0,
    primeraRespuestaMin: 0,
    cumplimientoSla: 0,
    slaDentro: 0,
    slaFuera: 0,
    slaMetaHoras: moduloFiltro === 'oficina' ? 16 : 48,
    slaEsHabil: moduloFiltro === 'oficina',
    resueltosConFirma: 0,
    porcentajeFirma: 0,
    refaccionesUtilizadas: 0,
    reemplazosEquipo: 0
  }
  const slaEsHabil = Boolean(kpis.slaEsHabil ?? (moduloFiltro === 'oficina'))
  const slaMetaHoras = Number(kpis.slaMetaHoras) || (slaEsHabil ? 16 : 48)
  const etiquetaSlaCorta = slaEsHabil ? `${slaMetaHoras}h háb.` : `${slaMetaHoras}h`
  const etiquetaSlaLarga = slaEsHabil ? `${slaMetaHoras} hrs hábiles` : `${slaMetaHoras} hrs`
  const oficina = stats?.oficina || { total: 0, abierto: 0, en_proceso: 0, resuelto: 0 }
  const semaforo = stats?.semaforo || { total: 0, abierto: 0, en_proceso: 0, resuelto: 0 }
  const infraestructura = stats?.infraestructura || { total: 0, abierto: 0, en_proceso: 0, resuelto: 0 }
  const inventario = stats?.inventarioResumen || {
    equiposTecnologicos: { total: 0, activos: 0 },
    controladoresSemaforo: { total: 0 },
    existencias: { registros: 0, totalUnidades: 0, bajoStock: 0 },
    mobiliario: { total: 0 },
    resguardos: { total: 0, activos: 0, firmados: 0 }
  }

  const primeraRespFmt = formatearTiempoRespuesta(kpis.primeraRespuestaMin)
  const mttrMinCalculado = kpis.mttrMin != null
    ? Number(kpis.mttrMin)
    : Math.round((Number(kpis.mttrHoras) || 0) * 60)
  const mttrFmt = formatearTiempoRespuesta(mttrMinCalculado, slaEsHabil)

  const fueraDeTiempoLista = useMemo(() => {
    if (Array.isArray(stats?.fueraDeTiempoLista)) {
      return stats.fueraDeTiempoLista
    }
    const SLA_48H_MS = 48 * 3600000
    return (stats?.reportes || [])
      .map(r => {
        if (r.fueraDeTiempo) return { folio: r.folio, tipo: r.tipo, horas: r.tiempoResolucionHoras }
        if (r.estado === 'resuelto' && r.fecha && (r.fechaResolucion || r.updatedAt)) {
          const diff = Math.max(0, new Date(r.fechaResolucion || r.updatedAt).getTime() - new Date(r.fecha).getTime())
          if (diff > SLA_48H_MS) {
            return { folio: r.folio, tipo: r.tipo, horas: Math.round((diff / 3600000) * 10) / 10 }
          }
        }
        return null
      })
      .filter(Boolean)
      .sort((a, b) => (b.horas || 0) - (a.horas || 0))
  }, [stats])

  const tecnicosLista = stats?.tecnicos || []

  const normalizarClaveTecnico = (txt) =>
    String(txt || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()

  const reportesFiltrados = useMemo(() => {
    const lista = stats?.reportes || []
    const claveTecFiltro = tecnicoFiltro ? normalizarClaveTecnico(tecnicoFiltro) : ''
    return lista.filter(r => {
      if (moduloFiltro === 'todos' && filtroLista !== 'total' && r.tipo !== filtroLista) return false
      if (soloFueraDeTiempo && !r.fueraDeTiempo) return false
      if (soloSinFirma && !(r.estado === 'resuelto' && !r.tieneFirma)) return false
      if (claveTecFiltro) {
        if (r.estado !== 'resuelto' && r.estado !== 'en_proceso') return false
        if (normalizarClaveTecnico(r.tecnicoNombre) !== claveTecFiltro) return false
      }
      if (!busqueda.trim()) return true
      const q = busqueda.toLowerCase()
      return (
        (r.folio || '').toLowerCase().includes(q) ||
        (r.solicitante || '').toLowerCase().includes(q) ||
        (r.area || '').toLowerCase().includes(q) ||
        (r.crucero || '').toLowerCase().includes(q) ||
        (r.categoria || '').toLowerCase().includes(q) ||
        (r.categoriaDetalle || '').toLowerCase().includes(q) ||
        (r.tecnicoNombre || '').toLowerCase().includes(q) ||
        (r.sede || '').toLowerCase().includes(q)
      )
    })
  }, [stats, moduloFiltro, filtroLista, soloFueraDeTiempo, soloSinFirma, tecnicoFiltro, busqueda])

  const filtrosPeriodo = [
    { id: 'dia', label: 'Día' },
    { id: 'semana', label: 'Semana' },
    { id: 'mes', label: 'Mes' },
    { id: 'año', label: 'Año' },
    { id: 'todo', label: 'Todo el Tiempo' }
  ]

  const textoSemanaFormateada = useMemo(() => {
    if (!semanaFiltro) return 'Seleccionar semana...'
    const match = semanaFiltro.match(/^(\d{4})-W(\d{1,2})$/)
    const rango = obtenerRangoSemanaTexto(semanaFiltro)
    return match ? `Sem. ${match[2]} · ${rango}` : rango
  }, [semanaFiltro])

  const opcionesModulo = [
    { id: 'todos', label: 'General (Todo)', count: totalesGenerales.todos },
    { id: 'oficina', label: 'Tecnológicos', count: totalesGenerales.oficina },
    { id: 'semaforo', label: 'Semafóricos', count: totalesGenerales.semaforo },
    { id: 'infraestructura', label: 'Infraestructura', count: totalesGenerales.infraestructura }
  ]

  const tituloPagina = moduloFiltro === 'oficina'
    ? 'Estadísticas — Reportes Tecnológicos'
    : moduloFiltro === 'semaforo'
      ? 'Estadísticas — Reportes Semafóricos'
      : moduloFiltro === 'infraestructura'
        ? 'Estadísticas — Infraestructura'
        : 'Estadísticas Generales'

  const subtituloPagina = moduloFiltro === 'oficina'
    ? 'Métricas exclusivas de soporte tecnológico en oficinas, cómputo y redes.'
    : moduloFiltro === 'semaforo'
      ? 'Métricas exclusivas de incidencias en cruceros y red semafórica.'
      : moduloFiltro === 'infraestructura'
        ? 'Métricas exclusivas de mantenimiento en estaciones y sedes SITMAH.'
        : 'Resumen consolidado de reportes atendidos, tiempos de respuesta e inventario de SITRAC-H.'

  const subtituloFlujo = moduloFiltro === 'oficina'
    ? 'Distribución por categoría, prioridad y estatus actual'
    : moduloFiltro === 'semaforo'
      ? 'Distribución por tipo de falla, prioridad y estatus actual'
      : moduloFiltro === 'infraestructura'
        ? 'Distribución por sede, prioridad y estatus actual'
        : 'Distribución por módulo, prioridad y estatus actual'

  const todasVerticales = [
    { id: 'oficina', nombre: 'Reportes Tecnológicos', subtitulo: 'Oficinas, cómputo y redes', datos: oficina, color: COLORS.guinda, icon: Monitor },
    { id: 'semaforo', nombre: 'Red Semafórica', subtitulo: 'Cruceros y corredor Tuzobús', datos: semaforo, color: COLORS.dorado, icon: TrafficCone },
    { id: 'infraestructura', nombre: 'Infraestructura', subtitulo: 'Estaciones y sedes SITMAH', datos: infraestructura, color: '#4B5563', icon: Building2 }
  ]

  const verticalesVisibles = moduloFiltro === 'todos'
    ? todasVerticales
    : todasVerticales.filter(v => v.id === moduloFiltro)

  return (
    <div style={{ backgroundColor: COLORS.bg, minHeight: '100vh', padding: '1.5rem clamp(1rem, 3vw, 2rem) 3rem' }}>
      <style>{`
        @keyframes sitrach-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .stats-sankey-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
          gap: 1.15rem;
        }
        @media (max-width: 980px) {
          .stats-sankey-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div style={{ maxWidth: '1380px', margin: '0 auto' }}>

        {/* ENCABEZADO */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            marginBottom: '1rem'
          }}
        >
          <div>
            <h1 style={{ fontSize: '1.75rem', margin: 0, color: COLORS.guinda, fontWeight: 700 }}>
              {tituloPagina}
            </h1>
            <p style={{ color: COLORS.textMuted, margin: '0.25rem 0 0 0', fontSize: '0.9rem' }}>
              {subtituloPagina}
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
            {filtrosPeriodo.map(f => {
              const activo = filtroTiempo === f.id
              return (
                <button
                  key={f.id}
                  onClick={() => setFiltroTiempo(f.id)}
                  style={{
                    padding: '0.45rem 0.9rem',
                    borderRadius: '8px',
                    border: activo ? `1px solid ${COLORS.guinda}` : `1px solid ${COLORS.border}`,
                    fontWeight: 600,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    backgroundColor: activo ? COLORS.guinda : '#FFFFFF',
                    color: activo ? '#FFFFFF' : COLORS.textSec
                  }}
                >
                  {f.label}
                </button>
              )
            })}

            <button
              onClick={handleDescargarPDF}
              disabled={cargando || generandoPdf || !stats}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.48rem 0.95rem',
                borderRadius: '8px',
                border: 'none',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: cargando || generandoPdf ? 'wait' : 'pointer',
                backgroundColor: COLORS.dorado,
                color: '#FFFFFF',
                opacity: cargando || generandoPdf ? 0.65 : 1,
                marginLeft: '0.25rem'
              }}
              title="Descargar reporte estadístico oficial en PDF con los filtros actuales"
            >
              <FileDown size={15} />
              {generandoPdf ? 'Generando...' : 'Descargar PDF'}
            </button>

            <button
              onClick={handleDescargarPDFVisual}
              disabled={cargando || generandoPdfVisual || !stats}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.48rem 0.95rem',
                borderRadius: '8px',
                border: `1.5px solid ${COLORS.guinda}`,
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: cargando || generandoPdfVisual ? 'wait' : 'pointer',
                backgroundColor: '#FFFFFF',
                color: COLORS.guinda,
                opacity: cargando || generandoPdfVisual ? 0.65 : 1
              }}
              title="Descargar reporte visual horizontal (2 hojas con KPIs, Sankey, velocímetro, módulos, áreas y cruceros)"
            >
              <Presentation size={15} />
              {generandoPdfVisual ? 'Generando...' : 'Reporte Visual'}
            </button>
          </div>
        </div>

        {/* BARRA DE MÓDULOS + SELECTOR DE CALENDARIO CONTEXTUAL */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            marginBottom: '1.4rem'
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.45rem',
              padding: '0.35rem',
              backgroundColor: '#FFFFFF',
              borderRadius: '12px',
              border: `1px solid ${COLORS.border}`
            }}
          >
            {opcionesModulo.map(op => {
              const activo = moduloFiltro === op.id
              return (
                <button
                  key={op.id}
                  onClick={() => cambiarModulo(op.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    padding: '0.48rem 0.95rem',
                    borderRadius: '8px',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                    backgroundColor: activo ? COLORS.guinda : 'transparent',
                    color: activo ? '#FFFFFF' : COLORS.textSec,
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span>{op.label}</span>
                  <span
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      padding: '0.1rem 0.45rem',
                      borderRadius: '999px',
                      backgroundColor: activo ? 'rgba(255,255,255,0.2)' : '#F3F4F6',
                      color: activo ? '#FFFFFF' : COLORS.textSec
                    }}
                  >
                    {op.count}
                  </span>
                </button>
              )
            })}
          </div>

          {/* CALENDARIO POR DÍA */}
          {filtroTiempo === 'dia' && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                backgroundColor: '#FFFFFF',
                padding: '0.4rem 0.75rem',
                borderRadius: '10px',
                border: `1px solid ${COLORS.border}`,
                fontSize: '0.82rem'
              }}
            >
              <Calendar size={15} color={COLORS.guinda} />
              <span style={{ fontWeight: 600, color: COLORS.textSec }}>Día:</span>
              <input
                type="date"
                value={diaFiltro}
                onChange={e => setDiaFiltro(e.target.value)}
                style={{
                  border: `1px solid ${COLORS.border}`,
                  borderRadius: '6px',
                  padding: '0.32rem 0.55rem',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: COLORS.text,
                  cursor: 'pointer'
                }}
              />
            </div>
          )}

          {/* CALENDARIO POR SEMANA ISO */}
          {filtroTiempo === 'semana' && (
            <div
              style={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                backgroundColor: '#FFFFFF',
                padding: '0.42rem 0.8rem',
                borderRadius: '10px',
                border: `1px solid ${COLORS.border}`,
                cursor: 'pointer'
              }}
              onClick={() => {
                if (weekInputRef.current) {
                  try {
                    weekInputRef.current.showPicker()
                  } catch {
                    weekInputRef.current.focus()
                  }
                }
              }}
            >
              <Calendar size={15} color={COLORS.guinda} />
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: COLORS.text, whiteSpace: 'nowrap' }}>
                {textoSemanaFormateada}
              </span>
              <input
                ref={weekInputRef}
                type="week"
                value={semanaFiltro}
                onChange={e => { if (e.target.value) setSemanaFiltro(e.target.value) }}
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: 0,
                  width: '100%',
                  height: '100%',
                  cursor: 'pointer'
                }}
              />
            </div>
          )}

          {/* SELECTOR DE MESES Y AÑO */}
          {filtroTiempo === 'mes' && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                backgroundColor: '#FFFFFF',
                padding: '0.4rem 0.75rem',
                borderRadius: '10px',
                border: `1px solid ${COLORS.border}`,
                fontSize: '0.82rem'
              }}
            >
              <Calendar size={15} color={COLORS.guinda} />
              <select
                value={mesFiltro}
                onChange={e => setMesFiltro(e.target.value)}
                style={{
                  border: `1px solid ${COLORS.border}`,
                  borderRadius: '6px',
                  padding: '0.32rem 0.6rem',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: COLORS.text,
                  backgroundColor: '#FFFFFF',
                  cursor: 'pointer'
                }}
              >
                {MESES_OPCIONES.map(m => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
              <select
                value={anioFiltro}
                onChange={e => setAnioFiltro(e.target.value)}
                style={{
                  border: `1px solid ${COLORS.border}`,
                  borderRadius: '6px',
                  padding: '0.32rem 0.6rem',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: COLORS.text,
                  backgroundColor: '#FFFFFF',
                  cursor: 'pointer'
                }}
              >
                {aniosDisponibles.map(a => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          )}

          {/* SELECTOR DE AÑO */}
          {filtroTiempo === 'año' && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                backgroundColor: '#FFFFFF',
                padding: '0.4rem 0.75rem',
                borderRadius: '10px',
                border: `1px solid ${COLORS.border}`,
                fontSize: '0.82rem'
              }}
            >
              <Calendar size={15} color={COLORS.guinda} />
              <span style={{ fontWeight: 600, color: COLORS.textSec }}>Año:</span>
              <select
                value={anioFiltro}
                onChange={e => setAnioFiltro(e.target.value)}
                style={{
                  border: `1px solid ${COLORS.border}`,
                  borderRadius: '6px',
                  padding: '0.32rem 0.6rem',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: COLORS.text,
                  backgroundColor: '#FFFFFF',
                  cursor: 'pointer'
                }}
              >
                {aniosDisponibles.map(a => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {cargando ? (
          <div style={{ ...CARD, textAlign: 'center', padding: '3.5rem 1.5rem', color: COLORS.textMuted, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.65rem' }}>
            <Loader2 size={28} color={COLORS.guinda} style={{ animation: 'sitrach-spin 1s linear infinite' }} />
            <span>Cargando estadísticas...</span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>

            {/* FILA 1: 4 INDICADORES PRINCIPALES */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(245px, 1fr))', gap: '1rem' }}>

              {/* Tasa de resolución */}
              <div style={CARD}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, color: COLORS.textMuted }}>
                    Tasa de resolución
                  </span>
                  {comparativa.tieneComparativa && (
                    <DeltaBadge
                      valor={comparativa.deltaTasa}
                      sufijo=" pts"
                      etiqueta={comparativa.etiquetaAnterior}
                    />
                  )}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem' }}>
                      <span style={{ fontSize: '1.75rem', fontWeight: 700, color: COLORS.text, lineHeight: 1.1 }}>
                        {totales.total}
                      </span>
                      <span style={{ fontSize: '0.78rem', color: COLORS.textMuted, fontWeight: 600 }}>
                        {totales.total === 1 ? 'reporte total' : 'reportes totales'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.74rem', color: COLORS.textSec, marginTop: '0.3rem' }}>
                      {totales.resueltos} resueltos · {totales.en_proceso} proceso · {totales.abiertos} pendientes
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '1.45rem', fontWeight: 700, color: COLORS.verdeOscuro, lineHeight: 1 }}>
                      {kpis.tasaResolucion}%
                    </div>
                    <div style={{ marginTop: '0.25rem' }}>
                      <MiniTendencia datos={stats?.por_mes || []} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Tiempo de resolución (Mediana) */}
              <div style={CARD}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, color: COLORS.textMuted }}>
                    Tiempo de resolución
                  </span>
                  <Clock size={16} color={COLORS.guinda} />
                </div>
                <div style={{ fontSize: '1.75rem', fontWeight: 700, color: COLORS.text, lineHeight: 1.15 }}>
                  {mttrFmt.valor} <span style={{ fontSize: '0.95rem', fontWeight: 600, color: COLORS.textMuted }}>{mttrFmt.unidad}</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem', marginTop: '0.35rem' }}>
                  <span style={{ fontSize: '0.75rem', color: kpis.mttrHoras <= slaMetaHoras ? COLORS.verdeOscuro : COLORS.rojo, fontWeight: 600 }}>
                    {kpis.mttrHoras <= slaMetaHoras ? `Dentro de meta (≤ ${etiquetaSlaLarga})` : `Por encima de ${etiquetaSlaLarga}`}
                  </span>
                  {comparativa.tieneComparativa && (
                    <DeltaBadge
                      valor={comparativa.deltaMttr}
                      sufijo="h"
                      etiqueta={comparativa.etiquetaAnterior}
                      invertirColor
                    />
                  )}
                </div>
              </div>

              {/* Primera respuesta (Mediana) */}
              <div style={CARD}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, color: COLORS.textMuted }}>
                    Primera respuesta
                  </span>
                  <Timer size={16} color={COLORS.doradoOscuro} />
                </div>
                <div style={{ fontSize: '1.75rem', fontWeight: 700, color: COLORS.text, lineHeight: 1.15 }}>
                  {primeraRespFmt.valor} <span style={{ fontSize: '0.95rem', fontWeight: 600, color: COLORS.textMuted }}>{primeraRespFmt.unidad}</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem', marginTop: '0.35rem' }}>
                  <span style={{ fontSize: '0.75rem', color: COLORS.textMuted }}>
                    {slaEsHabil ? 'Horario hábil L–V (9:00–17:00)' : 'Desde registro hasta atención inicial'}
                  </span>
                  {comparativa.tieneComparativa && (
                    <DeltaBadge
                      valor={comparativa.deltaTotal}
                      sufijo=" rep."
                      etiqueta={comparativa.etiquetaAnterior}
                    />
                  )}
                </div>
              </div>

              {/* 4ta tarjeta KPI: en Semafóricos muestra Cumplimiento de tiempo (no usan firma); en el resto muestra Firmas de conformidad */}
              {moduloFiltro === 'semaforo' ? (
                <div style={CARD}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 600, color: COLORS.textMuted }}>
                      Cumplimiento de tiempo
                    </span>
                    <FileCheck2 size={16} color={COLORS.verdeOscuro} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '1.75rem', fontWeight: 700, color: COLORS.text, lineHeight: 1.15 }}>
                      {kpis.cumplimientoSla}%
                    </span>
                    <span style={{ fontSize: '0.78rem', color: COLORS.textMuted }}>
                      ({kpis.slaDentro} de {kpis.slaDentro + kpis.slaFuera} en ≤ {etiquetaSlaLarga})
                    </span>
                  </div>
                  <div style={{ width: '100%', height: '6px', backgroundColor: '#E5E7EB', borderRadius: '999px', overflow: 'hidden', marginTop: '0.5rem' }}>
                    <div style={{ width: `${kpis.cumplimientoSla}%`, height: '100%', backgroundColor: COLORS.verde }} />
                  </div>
                </div>
              ) : (() => {
                const sinFirmaCount = Math.max(0, (totales.resueltos || 0) - (kpis.resueltosConFirma || 0))
                return (
                  <div
                    onClick={() => { if (sinFirmaCount > 0) verReportesSinFirma() }}
                    title={sinFirmaCount > 0 ? 'Clic para ver los reportes resueltos que aún no tienen firma' : ''}
                    style={{
                      ...CARD,
                      cursor: sinFirmaCount > 0 ? 'pointer' : 'default',
                      border: soloSinFirma ? `1.5px solid ${COLORS.doradoOscuro}` : CARD.border
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: COLORS.textMuted }}>
                        Firmas de conformidad
                      </span>
                      <FileCheck2 size={16} color={COLORS.doradoOscuro} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '1.75rem', fontWeight: 700, color: COLORS.text, lineHeight: 1.15 }}>
                        {kpis.porcentajeFirma}%
                      </span>
                      <span style={{ fontSize: '0.78rem', color: COLORS.textMuted }}>
                        ({kpis.resueltosConFirma} de {totales.resueltos} resueltos)
                      </span>
                    </div>
                    <div style={{ width: '100%', height: '6px', backgroundColor: '#E5E7EB', borderRadius: '999px', overflow: 'hidden', marginTop: '0.5rem' }}>
                      <div style={{ width: `${kpis.porcentajeFirma}%`, height: '100%', backgroundColor: COLORS.dorado }} />
                    </div>
                    {sinFirmaCount > 0 && (
                      <div style={{ marginTop: '0.35rem', fontSize: '0.73rem', fontWeight: 700, color: COLORS.doradoOscuro, textDecoration: 'underline' }}>
                        {soloSinFirma ? 'Quitar filtro sin firma' : `Ver ${sinFirmaCount} resuelto${sinFirmaCount === 1 ? '' : 's'} sin firma`}
                      </div>
                    )}
                    {comparativa.tieneComparativa && (
                      <div style={{ marginTop: '0.35rem' }}>
                        <DeltaBadge
                          valor={comparativa.deltaFirma}
                          sufijo=" pts"
                          etiqueta={comparativa.etiquetaAnterior}
                        />
                      </div>
                    )}
                  </div>
                )
              })()}
            </div>

            {/* FILA 2: FLUJO DE REPORTES + TOP 5 INCIDENCIAS */}
            <div className="stats-sankey-grid">
              <div style={CARD}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: COLORS.guinda }}>
                      Flujo de reportes
                    </h2>
                    <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.78rem', color: COLORS.textMuted }}>
                      {subtituloFlujo}
                    </p>
                  </div>
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, color: COLORS.textSec }}>
                    {totales.total} reportes
                  </span>
                </div>
                <DiagramaFlujo flujo={stats?.flujoSankey} total={totales.total} />
              </div>

              <div style={CARD}>
                <div style={{ marginBottom: '0.9rem' }}>
                  <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: COLORS.guinda }}>
                    Incidencias más frecuentes
                  </h2>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.78rem', color: COLORS.textMuted }}>
                    Top 5 categorías y tipos de falla registrados
                  </p>
                </div>

                {(stats?.topIncidencias || []).length === 0 ? (
                  <div style={{ height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: COLORS.textMuted, fontSize: '0.88rem' }}>
                    Sin datos en este periodo.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {(stats?.topIncidencias || []).map((item, idx) => {
                      const barColor = item.origen === 'Tecnológicos'
                        ? COLORS.guinda
                        : item.origen === 'Semáforos'
                          ? COLORS.dorado
                          : '#4B5563'
                      const maxCant = stats.topIncidencias[0]?.cantidad || 1
                      const widthPct = Math.max(10, Math.round((item.cantidad / maxCant) * 100))

                      return (
                        <div key={idx}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.28rem', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: COLORS.textMuted, width: '16px' }}>
                                {idx + 1}.
                              </span>
                              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: COLORS.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {item.nombre}
                              </span>
                              {moduloFiltro === 'todos' && (
                                <span style={{ fontSize: '0.7rem', color: COLORS.textMuted }}>
                                  ({item.origen})
                                </span>
                              )}
                            </div>
                            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: COLORS.text, flexShrink: 0 }}>
                              {item.cantidad} <span style={{ color: COLORS.textMuted, fontWeight: 500 }}>({item.porcentaje}%)</span>
                            </span>
                          </div>
                          <div style={{ width: '100%', height: '8px', backgroundColor: '#F3F4F6', borderRadius: '4px', overflow: 'hidden' }}>
                            <div style={{ width: `${widthPct}%`, height: '100%', backgroundColor: barColor, borderRadius: '4px' }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* FILA 3: CUMPLIMIENTO TIEMPO DE RESPUESTA + HISTORIAL MENSUAL Y CONSUMO DE PIEZAS */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.15rem' }}>
              <div style={CARD}>
                <div style={{ marginBottom: '0.6rem' }}>
                  <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: COLORS.guinda }}>
                    Cumplimiento de tiempo de respuesta ({etiquetaSlaLarga})
                  </h2>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.78rem', color: COLORS.textMuted }}>
                    {slaEsHabil
                      ? 'Porcentaje resuelto en máx. 16 hrs hábiles (2 días laborales, L–V 9am–5pm)'
                      : moduloFiltro === 'todos'
                        ? 'Porcentaje resuelto en meta (16 hrs hábiles Tecnológicos · 48 hrs Semáforos/Infra.)'
                        : 'Porcentaje de incidencias resueltas dentro del plazo establecido'}
                  </p>
                </div>
                <MedidorSLA
                  porcentaje={kpis.cumplimientoSla}
                  dentro={kpis.slaDentro}
                  fuera={kpis.slaFuera}
                  metaHoras={slaMetaHoras}
                  esHabil={slaEsHabil}
                  fueraLista={fueraDeTiempoLista}
                  soloFueraActivo={soloFueraDeTiempo}
                  onVerFueraDeTiempo={verReportesFueraDeTiempo}
                />
              </div>

              <div style={CARD}>
                <div style={{ marginBottom: '0.75rem' }}>
                  <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: COLORS.guinda }}>
                    Historial mensual y consumo de piezas
                  </h2>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.78rem', color: COLORS.textMuted }}>
                    Reportes recibidos vs. resueltos por mes y material utilizado
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  <div style={{ flex: 1, backgroundColor: COLORS.bg, border: `1px solid ${COLORS.border}`, borderRadius: '8px', padding: '0.6rem 0.75rem' }}>
                    <div style={{ fontSize: '1.4rem', fontWeight: 700, color: COLORS.guinda, lineHeight: 1.1 }}>
                      {kpis.refaccionesUtilizadas}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: COLORS.textSec, marginTop: '0.15rem' }}>
                      Piezas / refacciones aplicadas
                    </div>
                  </div>
                  <div style={{ flex: 1, backgroundColor: COLORS.bg, border: `1px solid ${COLORS.border}`, borderRadius: '8px', padding: '0.6rem 0.75rem' }}>
                    <div style={{ fontSize: '1.4rem', fontWeight: 700, color: COLORS.doradoOscuro, lineHeight: 1.1 }}>
                      {kpis.reemplazosEquipo}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: COLORS.textSec, marginTop: '0.15rem' }}>
                      Equipos reemplazados
                    </div>
                  </div>
                </div>

                <GraficaMensual meses={stats?.por_mes || []} />

                <div style={{ display: 'flex', justifyContent: 'center', gap: '1.25rem', marginTop: '0.45rem', fontSize: '0.74rem', color: COLORS.textSec }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: '#CBD5E1' }} /> Recibidos
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: COLORS.guinda }} /> Resueltos
                  </span>
                </div>
              </div>
            </div>

            {/* FILA 4: REPORTES POR MÓDULO + UBICACIONES */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.15rem' }}>
              <div style={CARD}>
                <h2 style={{ margin: '0 0 0.2rem 0', fontSize: '0.98rem', fontWeight: 700, color: COLORS.guinda }}>
                  {moduloFiltro === 'todos' ? 'Reportes por módulo' : 'Resumen de estatus del módulo'}
                </h2>
                <p style={{ margin: '0 0 1rem 0', fontSize: '0.78rem', color: COLORS.textMuted }}>
                  {moduloFiltro === 'todos'
                    ? 'Desglose de estatus por área de atención'
                    : 'Distribución de reportes resueltos, en proceso y pendientes'}
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {verticalesVisibles.map(v => {
                    const Icon = v.icon
                    const t = v.datos.total || 0
                    const pctRes = t > 0 ? Math.round((v.datos.resuelto / t) * 100) : 0
                    const pctPro = t > 0 ? Math.round((v.datos.en_proceso / t) * 100) : 0
                    const pctAbi = t > 0 ? Math.max(0, 100 - pctRes - pctPro) : 0

                    return (
                      <div key={v.nombre} style={{ padding: '0.85rem 1rem', borderRadius: '8px', backgroundColor: COLORS.bg, border: `1px solid ${COLORS.border}` }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                            <Icon size={16} color={v.color} />
                            <div>
                              <div style={{ fontSize: '0.86rem', fontWeight: 700, color: COLORS.text }}>{v.nombre}</div>
                              <div style={{ fontSize: '0.72rem', color: COLORS.textMuted }}>{v.subtitulo}</div>
                            </div>
                          </div>
                          <span style={{ fontSize: '1.2rem', fontWeight: 700, color: v.color }}>{t}</span>
                        </div>

                        <div style={{ display: 'flex', height: '8px', borderRadius: '4px', overflow: 'hidden', backgroundColor: '#E5E7EB', marginBottom: '0.55rem' }}>
                          {pctRes > 0 && <div style={{ width: `${pctRes}%`, backgroundColor: COLORS.verde }} />}
                          {pctPro > 0 && <div style={{ width: `${pctPro}%`, backgroundColor: COLORS.ambar }} />}
                          {pctAbi > 0 && <div style={{ width: `${pctAbi}%`, backgroundColor: COLORS.rojo }} />}
                        </div>

                        {moduloFiltro === 'todos' ? (
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.73rem', color: COLORS.textSec }}>
                            <span>Resueltos: <strong>{v.datos.resuelto}</strong></span>
                            <span>Proceso: <strong>{v.datos.en_proceso}</strong></span>
                            <span>Pendientes: <strong>{v.datos.abierto}</strong></span>
                          </div>
                        ) : (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.6rem', marginTop: '0.85rem' }}>
                            <div style={{ backgroundColor: COLORS.verdeSuave, border: '1px solid #BBF7D0', borderRadius: '8px', padding: '0.65rem', textAlign: 'center' }}>
                              <div style={{ fontSize: '0.7rem', fontWeight: 600, color: COLORS.verdeOscuro }}>Resueltos</div>
                              <div style={{ fontSize: '1.35rem', fontWeight: 700, color: COLORS.verdeOscuro }}>{v.datos.resuelto}</div>
                              <div style={{ fontSize: '0.72rem', color: COLORS.verdeOscuro }}>{pctRes}%</div>
                            </div>
                            <div style={{ backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '8px', padding: '0.65rem', textAlign: 'center' }}>
                              <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#1E40AF' }}>En Proceso</div>
                              <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#1E40AF' }}>{v.datos.en_proceso}</div>
                              <div style={{ fontSize: '0.72rem', color: '#1E40AF' }}>{pctPro}%</div>
                            </div>
                            <div style={{ backgroundColor: COLORS.rojoSuave, border: '1px solid #FECACA', borderRadius: '8px', padding: '0.65rem', textAlign: 'center' }}>
                              <div style={{ fontSize: '0.7rem', fontWeight: 600, color: COLORS.rojo }}>Pendientes</div>
                              <div style={{ fontSize: '1.35rem', fontWeight: 700, color: COLORS.rojo }}>{v.datos.abierto}</div>
                              <div style={{ fontSize: '0.72rem', color: COLORS.rojo }}>{pctAbi}%</div>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              <div style={CARD}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.9rem' }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: COLORS.guinda }}>
                      {moduloFiltro === 'semaforo'
                        ? 'Cruceros con más reportes'
                        : moduloFiltro === 'infraestructura'
                          ? 'Sedes y áreas con más reportes'
                          : 'Ubicaciones con más reportes'}
                    </h2>
                    <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.78rem', color: COLORS.textMuted }}>
                      {moduloFiltro === 'semaforo'
                        ? 'Intersecciones con mayor número de incidencias'
                        : moduloFiltro === 'oficina'
                          ? 'Áreas y sedes con mayor demanda de soporte'
                          : moduloFiltro === 'infraestructura'
                            ? 'Instalaciones con mayor número de reportes'
                            : 'Áreas y cruceros con mayor número de solicitudes'}
                    </p>
                  </div>

                  {moduloFiltro === 'todos' && (
                    <div style={{ display: 'inline-flex', gap: '0.25rem' }}>
                      <button
                        onClick={() => setTabUbicacion('areas')}
                        style={{
                          padding: '0.35rem 0.7rem',
                          borderRadius: '6px',
                          border: `1px solid ${tabUbicacion === 'areas' ? COLORS.guinda : COLORS.border}`,
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          backgroundColor: tabUbicacion === 'areas' ? COLORS.guinda : '#FFFFFF',
                          color: tabUbicacion === 'areas' ? '#FFFFFF' : COLORS.textSec
                        }}
                      >
                        Áreas
                      </button>
                      <button
                        onClick={() => setTabUbicacion('cruceros')}
                        style={{
                          padding: '0.35rem 0.7rem',
                          borderRadius: '6px',
                          border: `1px solid ${tabUbicacion === 'cruceros' ? COLORS.dorado : COLORS.border}`,
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          backgroundColor: tabUbicacion === 'cruceros' ? COLORS.dorado : '#FFFFFF',
                          color: tabUbicacion === 'cruceros' ? '#FFFFFF' : COLORS.textSec
                        }}
                      >
                        Cruceros
                      </button>
                    </div>
                  )}

                  {(moduloFiltro === 'oficina' || moduloFiltro === 'infraestructura') && (
                    <div style={{ display: 'inline-flex', gap: '0.25rem' }}>
                      <button
                        onClick={() => setTabUbicacion('areas')}
                        style={{
                          padding: '0.35rem 0.7rem',
                          borderRadius: '6px',
                          border: `1px solid ${tabUbicacion === 'areas' ? COLORS.guinda : COLORS.border}`,
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          backgroundColor: tabUbicacion === 'areas' ? COLORS.guinda : '#FFFFFF',
                          color: tabUbicacion === 'areas' ? '#FFFFFF' : COLORS.textSec
                        }}
                      >
                        Áreas
                      </button>
                      <button
                        onClick={() => setTabUbicacion('sedes')}
                        style={{
                          padding: '0.35rem 0.7rem',
                          borderRadius: '6px',
                          border: `1px solid ${tabUbicacion === 'sedes' ? COLORS.dorado : COLORS.border}`,
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          backgroundColor: tabUbicacion === 'sedes' ? COLORS.dorado : '#FFFFFF',
                          color: tabUbicacion === 'sedes' ? '#FFFFFF' : COLORS.textSec
                        }}
                      >
                        Sedes
                      </button>
                    </div>
                  )}
                </div>

                {(() => {
                  const lista = moduloFiltro === 'semaforo' || tabUbicacion === 'cruceros'
                    ? (stats?.topCruceros || [])
                    : tabUbicacion === 'sedes'
                      ? (stats?.topSedes || [])
                      : (stats?.topAreas || [])
                  const maxC = lista[0]?.cantidad || 1
                  const barCol = (moduloFiltro === 'semaforo' || tabUbicacion === 'cruceros' || tabUbicacion === 'sedes')
                    ? COLORS.dorado
                    : COLORS.guinda

                  if (lista.length === 0) {
                    return (
                      <div style={{ height: '190px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: COLORS.textMuted, fontSize: '0.86rem' }}>
                        Sin registros en este periodo.
                      </div>
                    )
                  }

                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {lista.map((u, idx) => (
                        <div key={idx}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.28rem', gap: '0.5rem' }}>
                            <span style={{ fontSize: '0.84rem', fontWeight: 600, color: COLORS.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {u.nombre}
                            </span>
                            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: barCol, flexShrink: 0 }}>
                              {u.cantidad} {u.cantidad === 1 ? 'reporte' : 'reportes'}
                            </span>
                          </div>
                          <div style={{ width: '100%', height: '7px', backgroundColor: '#F3F4F6', borderRadius: '4px', overflow: 'hidden' }}>
                            <div style={{ width: `${Math.max(12, Math.round((u.cantidad / maxC) * 100))}%`, height: '100%', backgroundColor: barCol, borderRadius: '4px' }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                })()}
              </div>
            </div>

            {/* FILA 5: INVENTARIOS Y RESGUARDOS (SOLO EN VISTA GENERAL) */}
            {moduloFiltro === 'todos' && (
              <div style={CARD}>
                <div style={{ marginBottom: '0.9rem' }}>
                  <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: COLORS.guinda }}>
                    Inventarios y resguardos
                  </h2>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.78rem', color: COLORS.textMuted }}>
                    Totales actuales registrados en los módulos de control de SITRAC-H
                  </p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem' }}>
                  <div style={{ backgroundColor: COLORS.bg, borderRadius: '8px', padding: '0.85rem 1rem', border: `1px solid ${COLORS.border}` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: COLORS.textMuted }}>Equipos tecnológicos</span>
                      <Monitor size={15} color={COLORS.guinda} />
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: COLORS.text, marginTop: '0.3rem' }}>{inventario.equiposTecnologicos.total}</div>
                    <div style={{ fontSize: '0.75rem', color: COLORS.textSec }}>{inventario.equiposTecnologicos.activos} activos</div>
                  </div>

                  <div style={{ backgroundColor: COLORS.bg, borderRadius: '8px', padding: '0.85rem 1rem', border: `1px solid ${COLORS.border}` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: COLORS.textMuted }}>Controladores viales</span>
                      <TrafficCone size={15} color={COLORS.doradoOscuro} />
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: COLORS.text, marginTop: '0.3rem' }}>{inventario.controladoresSemaforo.total}</div>
                    <div style={{ fontSize: '0.75rem', color: COLORS.textSec }}>Cruces registrados</div>
                  </div>

                  <div style={{ backgroundColor: COLORS.bg, borderRadius: '8px', padding: '0.85rem 1rem', border: `1px solid ${COLORS.border}` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: COLORS.textMuted }}>Almacén / existencias</span>
                      <Package size={15} color={COLORS.ambar} />
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: COLORS.text, marginTop: '0.3rem' }}>
                      {inventario.existencias.totalUnidades} <span style={{ fontSize: '0.8rem', fontWeight: 500, color: COLORS.textMuted }}>uds</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: inventario.existencias.bajoStock > 0 ? COLORS.rojo : COLORS.textSec }}>
                      {inventario.existencias.registros} claves · {inventario.existencias.bajoStock} stock bajo
                    </div>
                  </div>

                  <div style={{ backgroundColor: COLORS.bg, borderRadius: '8px', padding: '0.85rem 1rem', border: `1px solid ${COLORS.border}` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: COLORS.textMuted }}>Mobiliario</span>
                      <Armchair size={15} color={COLORS.textSec} />
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: COLORS.text, marginTop: '0.3rem' }}>{inventario.mobiliario.total}</div>
                    <div style={{ fontSize: '0.75rem', color: COLORS.textSec }}>Bienes muebles</div>
                  </div>

                  <div style={{ backgroundColor: COLORS.bg, borderRadius: '8px', padding: '0.85rem 1rem', border: `1px solid ${COLORS.border}` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: COLORS.textMuted }}>Resguardos</span>
                      <FileCheck2 size={15} color={COLORS.verdeOscuro} />
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: COLORS.text, marginTop: '0.3rem' }}>{inventario.resguardos.total}</div>
                    <div style={{ fontSize: '0.75rem', color: COLORS.textSec }}>
                      {inventario.resguardos.activos} activos · {inventario.resguardos.firmados} digitalizados
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* FILA 5B: ATENCIÓN POR TÉCNICO (SOLO PERSONAL CON >= 1 REPORTE ATENDIDO) */}
            <div style={CARD}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.95rem', flexWrap: 'wrap' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: COLORS.guinda, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Users size={16} color={COLORS.guinda} />
                    Atención por técnico
                  </h2>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.78rem', color: COLORS.textMuted }}>
                    Personal con al menos un reporte atendido o resuelto en el periodo · Haz clic en un técnico para ver sus reportes
                  </p>
                </div>
                <span style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  padding: '0.22rem 0.65rem',
                  borderRadius: '999px',
                  backgroundColor: COLORS.guindaSuave,
                  color: COLORS.guinda,
                  flexShrink: 0
                }}>
                  {tecnicosLista.length} {tecnicosLista.length === 1 ? 'técnico' : 'técnicos'}
                </span>
              </div>

              {tecnicosLista.length === 0 ? (
                <div style={{ padding: '1.5rem 1rem', textAlign: 'center', color: COLORS.textMuted, fontSize: '0.86rem', backgroundColor: COLORS.bg, borderRadius: '8px', border: `1px solid ${COLORS.border}` }}>
                  Sin reportes atendidos por técnicos en este periodo.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: tecnicosLista.length === 1 ? '1fr' : 'repeat(auto-fit, minmax(360px, 1fr))',
                    gap: '0.7rem'
                  }}>
                    {(() => {
                      const totalAtendidosGlobal = tecnicosLista.reduce((acc, t) => acc + t.atendidos, 0) || 1
                      return tecnicosLista.map((tec, idx) => {
                        const pctBarraResueltos = (tec.resueltos / totalAtendidosGlobal) * 100
                        const pctBarraProceso = (tec.enProceso / totalAtendidosGlobal) * 100
                        const activo = tecnicoFiltro === tec.nombre
                        const esLider = idx === 0
                        const nombreTecFmt = formatearNombrePorApellido(tec.nombre)
                        const iniciales = nombreTecFmt
                          .split(/\s+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map(w => w[0]?.toUpperCase() || '')
                          .join('')

                        const partesMod = []
                        if (moduloFiltro === 'todos') {
                          if (tec.porModulo?.oficina > 0) partesMod.push(`${tec.porModulo.oficina} Tec.`)
                          if (tec.porModulo?.semaforo > 0) partesMod.push(`${tec.porModulo.semaforo} Sem.`)
                          if (tec.porModulo?.infraestructura > 0) partesMod.push(`${tec.porModulo.infraestructura} Infra.`)
                        }

                        return (
                          <button
                            key={`${tec.nombre}-${idx}`}
                            type="button"
                            onClick={() => seleccionarTecnico(tec.nombre)}
                            style={{
                              width: '100%',
                              textAlign: 'left',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              gap: '0.5rem',
                              padding: '0.75rem 0.9rem',
                              borderRadius: '10px',
                              backgroundColor: activo ? COLORS.guindaSuave : esLider ? '#FDFBF7' : COLORS.bg,
                              border: `1px solid ${activo ? COLORS.guinda : esLider ? '#E2CFAF' : COLORS.border}`,
                              cursor: 'pointer',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
                                <span style={{
                                  fontSize: '0.74rem',
                                  fontWeight: 700,
                                  color: esLider ? COLORS.guinda : COLORS.textMuted,
                                  minWidth: '18px'
                                }}>
                                  #{idx + 1}
                                </span>
                                <span style={{
                                  width: '30px',
                                  height: '30px',
                                  borderRadius: '50%',
                                  backgroundColor: esLider ? COLORS.guinda : COLORS.dorado,
                                  color: '#FFFFFF',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  flexShrink: 0
                                }}>
                                  {iniciales || 'T'}
                                </span>
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: COLORS.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {nombreTecFmt}
                                  </div>
                                  <div style={{ fontSize: '0.74rem', color: COLORS.textMuted, marginTop: '0.08rem' }}>
                                    <strong style={{ color: COLORS.guinda }}>{tec.resueltos}</strong> {tec.resueltos === 1 ? 'resuelto' : 'resueltos'}
                                    {tec.enProceso > 0 ? ` · ${tec.enProceso} falta firma` : ''}
                                    {partesMod.length > 0 ? ` · ${partesMod.join(' · ')}` : ''}
                                  </div>
                                </div>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
                                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: COLORS.textSec }}>
                                  {tec.participacion}%
                                </span>
                                <span style={{
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  color: COLORS.guinda,
                                  backgroundColor: '#FFFFFF',
                                  border: `1px solid ${activo ? COLORS.guinda : esLider ? '#DFC8A2' : '#E5E7EB'}`,
                                  padding: '0.2rem 0.55rem',
                                  borderRadius: '8px',
                                  whiteSpace: 'nowrap'
                                }}>
                                  {tec.atendidos} {tec.atendidos === 1 ? 'reporte' : 'reportes'}
                                </span>
                              </div>
                            </div>

                            <div style={{ width: '100%', height: '7px', backgroundColor: '#E5E7EB', borderRadius: '4px', overflow: 'hidden', display: 'flex' }}>
                              {pctBarraResueltos > 0 && (
                                <div style={{ width: `${pctBarraResueltos}%`, height: '100%', backgroundColor: COLORS.guinda }} />
                              )}
                              {pctBarraProceso > 0 && (
                                <div style={{ width: `${pctBarraProceso}%`, height: '100%', backgroundColor: COLORS.dorado }} />
                              )}
                            </div>
                          </button>
                        )
                      })
                    })()}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', fontSize: '0.73rem', color: COLORS.textSec }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: COLORS.guinda }} /> Resueltos
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: COLORS.dorado }} /> En proceso (falta firma)
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* FILA 6: ALERTAS DE REZAGO (> 48 HRS) + REINCIDENCIAS DETECTADAS */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.15rem' }}>

              {/* Reportes rezagados */}
              <div style={CARD}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.9rem' }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: COLORS.guinda, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <AlertTriangle size={16} color={rezagados.total > 0 ? COLORS.rojo : COLORS.verdeOscuro} />
                      Reportes rezagados (+{etiquetaSlaLarga})
                    </h2>
                    <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.78rem', color: COLORS.textMuted }}>
                      {slaEsHabil
                        ? 'Reportes pendientes sin atender que exceden 16 horas hábiles (2 días laborales)'
                        : 'Reportes pendientes sin atender que exceden el plazo establecido'}
                    </p>
                  </div>
                  <span style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    padding: '0.2rem 0.6rem',
                    borderRadius: '999px',
                    backgroundColor: rezagados.total > 0 ? COLORS.rojoSuave : COLORS.verdeSuave,
                    color: rezagados.total > 0 ? COLORS.rojo : COLORS.verdeOscuro,
                    flexShrink: 0
                  }}>
                    {rezagados.total} {rezagados.total === 1 ? 'alerta' : 'alertas'}
                  </span>
                </div>

                {rezagados.lista.length === 0 ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '1.75rem 1rem', backgroundColor: COLORS.verdeSuave, borderRadius: '8px', color: COLORS.verdeOscuro, fontSize: '0.86rem', fontWeight: 600 }}>
                    <CheckCircle2 size={17} /> Sin reportes rezagados mayores a {etiquetaSlaLarga}.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                    {rezagados.lista.map(r => (
                      <div
                        key={`rez-${r.tipo}-${r.id}`}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '0.75rem',
                          padding: '0.6rem 0.8rem',
                          borderRadius: '8px',
                          backgroundColor: COLORS.bg,
                          border: `1px solid ${COLORS.border}`
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 700, color: COLORS.guinda, fontSize: '0.84rem' }}>{r.folio}</span>
                            <span style={{ fontSize: '0.76rem', color: COLORS.text, fontWeight: 600 }}>{r.categoria}</span>
                            <span style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '0.08rem 0.45rem',
                              borderRadius: '6px',
                              backgroundColor: r.estado === 'en_proceso' ? '#EFF6FF' : '#FFFBEB',
                              color: r.estado === 'en_proceso' ? '#1E40AF' : '#92400E'
                            }}>
                              {r.estado === 'en_proceso' ? 'En Proceso' : 'Pendiente'}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.74rem', color: COLORS.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: '0.15rem' }}>
                            {r.ubicacion}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <span style={{
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            color: COLORS.rojo,
                            backgroundColor: COLORS.rojoSuave,
                            padding: '0.2rem 0.55rem',
                            borderRadius: '6px',
                            whiteSpace: 'nowrap'
                          }}>
                            {r.diasAbierto >= 1 ? `${r.diasAbierto} día${r.diasAbierto === 1 ? '' : 's'}` : `${r.horasAbierto} hrs`}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Cruceros / Equipos con fallas frecuentes (contextual al módulo) */}
              <div style={CARD}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.9rem' }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: COLORS.guinda, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <Repeat size={16} color={COLORS.doradoOscuro} />
                      {moduloFiltro === 'oficina'
                        ? 'Equipos con fallas frecuentes'
                        : moduloFiltro === 'infraestructura'
                          ? 'Sedes con fallas frecuentes'
                          : moduloFiltro === 'semaforo'
                            ? 'Cruceros con fallas frecuentes'
                            : 'Cruceros y equipos con fallas frecuentes'}
                    </h2>
                    <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.78rem', color: COLORS.textMuted }}>
                      {moduloFiltro === 'oficina'
                        ? 'Equipos tecnológicos con 2 o más reportes registrados en el periodo'
                        : moduloFiltro === 'infraestructura'
                          ? 'Sedes o instalaciones con 2 o más reportes registrados en el periodo'
                          : moduloFiltro === 'semaforo'
                            ? 'Cruceros semafóricos con 2 o más reportes registrados en el periodo'
                            : 'Cruceros o equipos con 2 o más reportes registrados en el periodo'}
                    </p>
                  </div>
                  <span style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    padding: '0.2rem 0.6rem',
                    borderRadius: '999px',
                    backgroundColor: reincidencias.length > 0 ? COLORS.doradoSuave : COLORS.verdeSuave,
                    color: reincidencias.length > 0 ? COLORS.doradoOscuro : COLORS.verdeOscuro,
                    flexShrink: 0
                  }}>
                    {reincidencias.length} {reincidencias.length === 1 ? 'caso' : 'casos'}
                  </span>
                </div>

                {reincidencias.length === 0 ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '1.75rem 1rem', backgroundColor: COLORS.verdeSuave, borderRadius: '8px', color: COLORS.verdeOscuro, fontSize: '0.86rem', fontWeight: 600 }}>
                    <CheckCircle2 size={17} />{' '}
                    {moduloFiltro === 'oficina'
                      ? 'Sin equipos con fallas frecuentes en este periodo.'
                      : moduloFiltro === 'infraestructura'
                        ? 'Sin sedes con fallas frecuentes en este periodo.'
                        : moduloFiltro === 'semaforo'
                          ? 'Sin cruceros con fallas frecuentes en este periodo.'
                          : 'Sin cruceros o equipos con fallas frecuentes en este periodo.'}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                    {reincidencias.map((item, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '0.75rem',
                          padding: '0.6rem 0.8rem',
                          borderRadius: '8px',
                          backgroundColor: COLORS.bg,
                          border: `1px solid ${COLORS.border}`
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, color: COLORS.text, fontSize: '0.84rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.nombre}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: COLORS.textMuted, marginTop: '0.15rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.tipo}{item.detalle ? ` · ${item.detalle}` : ''}
                          </div>
                        </div>
                        <span style={{
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          color: COLORS.guinda,
                          backgroundColor: COLORS.guindaSuave,
                          padding: '0.2rem 0.6rem',
                          borderRadius: '6px',
                          whiteSpace: 'nowrap',
                          flexShrink: 0
                        }}>
                          {item.cantidad} reportes
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* FILA 7: LISTADO DE REPORTES (MISMO DISEÑO QUE PANELES DE REPORTES) */}
            <div ref={tablaDetalleRef} style={{ backgroundColor: 'white', borderRadius: '16px', border: '1px solid #E5E7EB', boxShadow: '0 4px 15px -3px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.85rem', padding: '1.15rem 1.25rem', borderBottom: '1px solid #E5E7EB' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: COLORS.guinda }}>
                    Detalle de reportes
                  </h2>
                  <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.78rem', color: COLORS.textMuted }}>
                    Mostrando {reportesFiltrados.length} de {totales.total} reportes
                    {soloFueraDeTiempo ? ` · Filtrado por fuera de tiempo (+${etiquetaSlaCorta})` : ''}
                    {soloSinFirma ? ' · Filtrado por resueltos sin firma' : ''}
                    {tecnicoFiltro ? ` · Técnico: ${formatearNombrePorApellido(tecnicoFiltro)}` : ''}
                  </p>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.55rem' }}>
                  {tecnicoFiltro && (
                    <button
                      type="button"
                      onClick={() => setTecnicoFiltro('')}
                      style={{
                        padding: '0.4rem 0.78rem',
                        borderRadius: '8px',
                        border: `1px solid ${COLORS.guinda}`,
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        backgroundColor: COLORS.guinda,
                        color: '#FFFFFF'
                      }}
                    >
                      Técnico: {formatearNombrePorApellido(tecnicoFiltro)} ×
                    </button>
                  )}
                  {moduloFiltro !== 'semaforo' && ((totales.resueltos - kpis.resueltosConFirma) > 0 || soloSinFirma) && (
                    <button
                      type="button"
                      onClick={() => setSoloSinFirma(prev => !prev)}
                      style={{
                        padding: '0.4rem 0.78rem',
                        borderRadius: '8px',
                        border: `1px solid ${soloSinFirma ? '#B45309' : '#FDE68A'}`,
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        backgroundColor: soloSinFirma ? '#B45309' : '#FFFBEB',
                        color: soloSinFirma ? '#FFFFFF' : '#92400E'
                      }}
                    >
                      Sin firma: {Math.max(0, (totales.resueltos || 0) - (kpis.resueltosConFirma || 0))}
                    </button>
                  )}
                  {(kpis.slaFuera > 0 || soloFueraDeTiempo) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSoloFueraDeTiempo(prev => !prev)
                        if (soloFueraDeTiempo) setBusqueda('')
                      }}
                      style={{
                        padding: '0.4rem 0.78rem',
                        borderRadius: '8px',
                        border: `1px solid ${soloFueraDeTiempo ? '#DC2626' : '#FCA5A5'}`,
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        backgroundColor: soloFueraDeTiempo ? '#DC2626' : '#FEF2F2',
                        color: soloFueraDeTiempo ? '#FFFFFF' : '#B91C1C'
                      }}
                    >
                      Fuera de tiempo (+{etiquetaSlaCorta}): {kpis.slaFuera}
                    </button>
                  )}

                  <div style={{ position: 'relative' }}>
                    <Search size={14} color={COLORS.textMuted} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input
                      type="text"
                      value={busqueda}
                      onChange={e => setBusqueda(e.target.value)}
                      placeholder="Buscar folio, área, técnico..."
                      style={{
                        padding: '0.45rem 0.75rem 0.45rem 1.95rem',
                        borderRadius: '10px',
                        border: '1px solid #D1D5DB',
                        fontSize: '0.84rem',
                        outline: 'none',
                        width: '215px',
                        backgroundColor: '#FFFFFF'
                      }}
                    />
                  </div>

                  {moduloFiltro === 'todos' && (
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                      {[
                        { id: 'total', label: 'Todos' },
                        { id: 'Oficina', label: 'Tecnológicos' },
                        { id: 'Semáforo', label: 'Semáforos' },
                        { id: 'Infraestructura', label: 'Infraestructura' }
                      ].map(btn => (
                        <button
                          key={btn.id}
                          onClick={() => setFiltroLista(btn.id)}
                          style={{
                            padding: '0.4rem 0.8rem',
                            borderRadius: '8px',
                            border: `1px solid ${filtroLista === btn.id ? COLORS.guinda : '#D1D5DB'}`,
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            backgroundColor: filtroLista === btn.id ? COLORS.guinda : '#FFFFFF',
                            color: filtroLista === btn.id ? '#FFFFFF' : '#374151'
                          }}
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '1020px', fontSize: '0.9rem' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1.5px solid #E5E7EB' }}>
                      <th style={{ padding: '0.9rem 1rem', textAlign: 'left', fontWeight: '700', color: '#374151' }}>Folio</th>
                      <th style={{ padding: '0.9rem 1rem', textAlign: 'left', fontWeight: '700', color: '#374151' }}>Fecha</th>
                      <th style={{ padding: '0.9rem 1rem', textAlign: 'left', fontWeight: '700', color: '#374151' }}>Solicitante</th>
                      <th style={{ padding: '0.9rem 1rem', textAlign: 'left', fontWeight: '700', color: '#374151' }}>Área / Sede</th>
                      <th style={{ padding: '0.9rem 1rem', textAlign: 'left', fontWeight: '700', color: '#374151' }}>Equipo / Serie</th>
                      <th style={{ padding: '0.9rem 1rem', textAlign: 'left', fontWeight: '700', color: '#374151' }}>Categoría</th>
                      <th style={{ padding: '0.9rem 1rem', textAlign: 'left', fontWeight: '700', color: '#374151' }}>Técnico que atendió</th>
                      <th style={{ padding: '0.9rem 1rem', textAlign: 'center', fontWeight: '700', color: '#374151' }}>Prioridad</th>
                      <th style={{ padding: '0.9rem 1rem', textAlign: 'center', fontWeight: '700', color: '#374151' }}>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportesFiltrados.length === 0 ? (
                      <tr>
                        <td colSpan={9} style={{ padding: '3rem', textAlign: 'center', color: '#6B7280' }}>
                          No se encontraron reportes que coincidan con la búsqueda o filtros.
                        </td>
                      </tr>
                    ) : (
                      reportesFiltrados.slice(0, 50).map(r => {
                        const prio = (r.prioridad || '').toLowerCase()
                        const estiloPri = prio === 'baja'
                          ? { bg: '#FEF9C3', color: '#854D0E', label: 'Baja' }
                          : prio === 'media'
                            ? { bg: '#FFEDD5', color: '#9A3412', label: 'Media' }
                            : prio === 'alta'
                              ? { bg: '#FEE2E2', color: '#991B1B', label: 'Alta' }
                              : { bg: '#F3F4F6', color: '#4B5563', label: r.prioridad || 'N/A' }

                        const estiloEst = r.estado === 'resuelto'
                          ? { bg: '#ECFDF5', color: '#065F46', label: 'Resuelto' }
                          : r.estado === 'en_proceso'
                            ? { bg: '#EFF6FF', color: '#1E40AF', label: 'En Proceso' }
                            : { bg: '#FFFBEB', color: '#92400E', label: 'Pendiente' }

                        const esSemaforo = r.tipo === 'Semáforo'
                        const lineaPrincipalUbicacion = esSemaforo ? (r.crucero || '—') : (r.area || '—')
                        const lineaSecundariaUbicacion = esSemaforo
                          ? (r.estacion && r.estacion !== 'N/A' ? r.estacion : 'Red Semafórica')
                          : (r.sede || '—')

                        return (
                          <tr
                            key={`${r.tipo}-${r.id}`}
                            style={{ borderBottom: '1px solid #F3F4F6', transition: 'background-color 0.15s ease' }}
                            onMouseOver={e => { e.currentTarget.style.backgroundColor = '#F9FAFB' }}
                            onMouseOut={e => { e.currentTarget.style.backgroundColor = 'transparent' }}
                          >
                            <td style={{ padding: '0.85rem 1rem', fontWeight: '700', color: '#691B31' }}>
                              {r.folio}
                            </td>
                            <td style={{ padding: '0.85rem 1rem', color: '#4B5563', whiteSpace: 'nowrap' }}>
                              {r.fecha ? new Date(r.fecha).toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'}
                            </td>
                            <td style={{ padding: '0.85rem 1rem', fontWeight: '600', color: '#111827' }}>
                              {r.solicitante ? formatearNombrePorApellido(r.solicitante) : '—'}
                            </td>
                            <td style={{ padding: '0.85rem 1rem', color: '#4B5563' }}>
                              <div>{lineaPrincipalUbicacion}</div>
                              <span style={{ fontSize: '0.775rem', color: '#9CA3AF' }}>{lineaSecundariaUbicacion}</span>
                            </td>
                            <td style={{ padding: '0.85rem 1rem', color: '#4B5563' }}>
                              {esSemaforo ? (
                                <span style={{ fontSize: '0.85rem', color: '#6B7280' }}>Semáforos</span>
                              ) : (
                                <>
                                  {r.equipo && r.equipo !== 'N/A' && (
                                    <div style={{ fontSize: '0.85rem' }}>
                                      <strong style={{ color: '#6B7280' }}>Inv:</strong> {r.equipo}
                                    </div>
                                  )}
                                  {r.numeroSerie && (
                                    <div style={{ fontSize: '0.85rem', marginTop: r.equipo && r.equipo !== 'N/A' ? '0.2rem' : '0' }}>
                                      <strong style={{ color: '#6B7280' }}>Serie:</strong> {r.numeroSerie}
                                    </div>
                                  )}
                                  {(!r.equipo || r.equipo === 'N/A') && !r.numeroSerie && '—'}
                                </>
                              )}
                            </td>
                            <td style={{ padding: '0.85rem 1rem', color: '#4B5563' }}>
                              {r.categoriaDetalle || r.categoria || '—'}
                            </td>
                            <td style={{ padding: '0.85rem 1rem' }}>
                              {r.tecnicoNombre ? (
                                <span style={{ fontWeight: '600', color: '#1F2937', fontSize: '0.86rem' }}>
                                  {r.tecnicoNombre}
                                </span>
                              ) : (
                                <span style={{ color: '#9CA3AF', fontStyle: 'italic', fontSize: '0.82rem' }}>
                                  Sin asignar
                                </span>
                              )}
                            </td>
                            <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                              <span style={{
                                padding: '0.25rem 0.65rem',
                                borderRadius: '12px',
                                backgroundColor: estiloPri.bg,
                                color: estiloPri.color,
                                fontWeight: '700',
                                fontSize: '0.775rem',
                                display: 'inline-block'
                              }}>
                                {estiloPri.label}
                              </span>
                            </td>
                            <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                              <span style={{
                                padding: '0.35rem 0.75rem',
                                border: '1px solid #D1D5DB',
                                borderRadius: '8px',
                                backgroundColor: estiloEst.bg,
                                color: estiloEst.color,
                                fontWeight: '700',
                                fontSize: '0.8rem',
                                display: 'inline-block',
                                whiteSpace: 'nowrap'
                              }}>
                                {estiloEst.label}
                              </span>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}
      </div>
    </div>
  )
}
