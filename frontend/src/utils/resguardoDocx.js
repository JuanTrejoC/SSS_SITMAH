import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  ImageRun,
  VerticalAlign,
  Header,
  Footer
} from 'docx';
import logoSitmahResguardo from '../assets/logo_sitmah_resguardo.png';
import escudoHidalgoResguardo from '../assets/escudo_hidalgo_resguardo.png';
import { leerVedaElectoralCacheada } from './temaGlobal';
import { formatearNombrePorApellido } from './formatoNombre';
import { abrirVistaPreviaDocxBlob } from './visorPdf';

const FONT_FAMILY = 'Montserrat';
const COLOR_VINO = '691B31';
const SIZE_BODY = 20; // 10pt en half-points
const SIZE_TITLE = 24; // 12pt
const SIZE_SIGN_SUB = 16; // 8pt para leyenda secundaria bajo firma

function formatearFechaEspanol(fecha) {
  const f = fecha ? new Date(fecha) : new Date();
  const meses = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ];
  const dia = f.getDate().toString().padStart(2, '0');
  const mes = meses[f.getMonth()];
  const anio = f.getFullYear();
  return `Pachuca de Soto, Hidalgo, a ${dia} de ${mes} de ${anio}.`;
}

function formatearFechaCorta(fecha) {
  const f = fecha ? new Date(fecha) : new Date();
  if (isNaN(f.getTime())) return '';
  const dia = f.getDate().toString().padStart(2, '0');
  const mes = (f.getMonth() + 1).toString().padStart(2, '0');
  const anio = f.getFullYear();
  return `${dia}/${mes}/${anio}`;
}

// Diccionario de acentos frecuentes en nombres, apellidos, cargos, áreas y bienes institucionales
const ACENTOS_COMUNES = {
  gomez: 'gómez',
  hernandez: 'hernández',
  martinez: 'martínez',
  garcia: 'garcía',
  lopez: 'lópez',
  perez: 'pérez',
  rodriguez: 'rodríguez',
  sanchez: 'sánchez',
  ramirez: 'ramírez',
  gonzalez: 'gonzález',
  vazquez: 'vázquez',
  jimenez: 'jiménez',
  diaz: 'díaz',
  chavez: 'chávez',
  nunez: 'núñez',
  guzman: 'guzmán',
  beltran: 'beltrán',
  cortes: 'cortés',
  mendez: 'méndez',
  juarez: 'juárez',
  suarez: 'suárez',
  tellez: 'téllez',
  marquez: 'márquez',
  dominguez: 'domínguez',
  benitez: 'benítez',
  velazquez: 'velázquez',
  enriquez: 'enríquez',
  rios: 'ríos',
  mejia: 'mejía',
  garces: 'garcés',
  valdes: 'valdés',
  calderon: 'calderón',
  leon: 'león',
  barron: 'barrón',
  rendon: 'rendón',
  pena: 'peña',
  munoz: 'muñoz',
  castaneda: 'castañeda',
  montano: 'montaño',
  saldana: 'saldaña',
  avina: 'aviña',
  ordonez: 'ordóñez',
  trevino: 'treviño',
  ibanez: 'ibáñez',
  alpizar: 'alpízar',
  zarate: 'zárate',
  avila: 'ávila',
  alvarez: 'álvarez',
  aragon: 'aragón',
  padron: 'padrón',
  chacon: 'chacón',
  gaitan: 'gaitán',
  galvan: 'galván',
  duran: 'durán',
  moran: 'morán',
  teran: 'terán',
  millan: 'millán',
  solis: 'solís',
  pina: 'piña',
  acuna: 'acuña',
  patino: 'patiño',
  angel: 'ángel',
  jose: 'josé',
  maria: 'maría',
  jesus: 'jesús',
  ramon: 'ramón',
  raul: 'raúl',
  martin: 'martín',
  andres: 'andrés',
  hector: 'héctor',
  oscar: 'óscar',
  cesar: 'césar',
  ruben: 'rubén',
  victor: 'víctor',
  adrian: 'adrián',
  fabian: 'fabián',
  ivan: 'iván',
  moises: 'moisés',
  isaias: 'isaías',
  elias: 'elías',
  matias: 'matías',
  nicolas: 'nicolás',
  tomas: 'tomás',
  agustin: 'agustín',
  joaquin: 'joaquín',
  benjamin: 'benjamín',
  valentin: 'valentín',
  efrain: 'efraín',
  saul: 'saúl',
  alvaro: 'álvaro',
  german: 'germán',
  hernan: 'hernán',
  roman: 'román',
  julian: 'julián',
  damian: 'damián',
  sebastian: 'sebastián',
  veronica: 'verónica',
  monica: 'mónica',
  angelica: 'angélica',
  noemi: 'noemí',
  sofia: 'sofía',
  lucia: 'lucía',
  rocio: 'rocío',
  fatima: 'fátima',
  barbara: 'bárbara',
  estefania: 'estefanía',
  direccion: 'dirección',
  subdireccion: 'subdirección',
  logistica: 'logística',
  ingenieria: 'ingeniería',
  juridica: 'jurídica',
  administracion: 'administración',
  operacion: 'operación',
  planeacion: 'planeación',
  supervision: 'supervisión',
  tecnologia: 'tecnología',
  tecnologias: 'tecnologías',
  informacion: 'información',
  informatica: 'informática',
  comunicacion: 'comunicación',
  coordinacion: 'coordinación',
  inspeccion: 'inspección',
  comercializacion: 'comercialización',
  vinculacion: 'vinculación',
  capacitacion: 'capacitación',
  evaluacion: 'evaluación',
  contratacion: 'contratación',
  gestion: 'gestión',
  atencion: 'atención',
  verificacion: 'verificación',
  recaudacion: 'recaudación',
  secretaria: 'secretaría',
  contraloria: 'contraloría',
  tesoreria: 'tesorería',
  auditoria: 'auditoría',
  asesoria: 'asesoría',
  oficialia: 'oficialía',
  tecnico: 'técnico',
  tecnica: 'técnica',
  tecnologico: 'tecnológico',
  tecnologica: 'tecnológica',
  tecnologicos: 'tecnológicos',
  tecnologicas: 'tecnológicas',
  ubicacion: 'ubicación',
  asignacion: 'asignación',
  numero: 'número',
  fisica: 'física',
  area: 'área',
  semaforos: 'semáforos',
  semaforico: 'semafórico',
  semaforica: 'semafórica',
  senalamiento: 'señalamiento',
  estacion: 'estación',
  vehiculo: 'vehículo',
  vehiculos: 'vehículos',
  autobus: 'autobús',
  transito: 'tránsito',
  electrico: 'eléctrico',
  electrica: 'eléctrica',
  electronico: 'electrónico',
  electronica: 'electrónica',
  telefonico: 'telefónico',
  telefonica: 'telefónica',
  telefono: 'teléfono',
  computo: 'cómputo',
  periferico: 'periférico',
  perifericos: 'periféricos',
  optico: 'óptico',
  optica: 'óptica',
  inalambrico: 'inalámbrico',
  inalambrica: 'inalámbrica',
  portatil: 'portátil',
  bateria: 'batería',
  camara: 'cámara',
  escaner: 'escáner',
  codigo: 'código',
  modulo: 'módulo',
  basico: 'básico',
  publico: 'público',
  publica: 'pública',
  sillon: 'sillón',
  cajon: 'cajón',
  metalico: 'metálico',
  metalica: 'metálica',
  plastico: 'plástico',
  plastica: 'plástica',
  ergonomico: 'ergonómico',
  ergonomica: 'ergonómica',
  lapiz: 'lápiz',
  maletin: 'maletín',
  almacen: 'almacén',
  movil: 'móvil',
  mecanico: 'mecánico',
  mecanica: 'mecánica',
  hidraulico: 'hidráulico',
  estadistica: 'estadística',
  mexico: 'méxico'
};

function aplicarAcentosComunes(texto) {
  return String(texto || '').replace(/[A-Za-zÁÉÍÓÚáéíóúÑñ]+/g, (palabra) => {
    const key = palabra.toLowerCase();
    const corregida = ACENTOS_COMUNES[key];
    if (!corregida) return palabra;
    if (palabra === palabra.toUpperCase()) return corregida.toUpperCase();
    if (palabra[0] === palabra[0].toUpperCase()) {
      return corregida.charAt(0).toUpperCase() + corregida.slice(1);
    }
    return corregida;
  });
}

/**
 * Normaliza espacios y conserva siglas/marcas correctamente escritas.
 */
function corregirSiglasYMarcas(texto) {
  let s = String(texto || '')
    .replace(/\s+,/g, ',')
    .replace(/\s+\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!s) return '';

  const reemplazos = [
    [/\bccgo\b/gi, 'CCGO'],
    [/\bcetram\b/gi, 'CETRAM'],
    [/\bsitmah\b/gi, 'SITMAH'],
    [/\bwi-?fi\b/gi, 'Wi-Fi'],
    [/\busb\b/gi, 'USB'],
    [/\bram\b/gi, 'RAM'],
    [/\bssd\b/gi, 'SSD'],
    [/\bhdd\b/gi, 'HDD'],
    [/\bhdmi\b/gi, 'HDMI'],
    [/\bvga\b/gi, 'VGA'],
    [/\bled\b/gi, 'LED'],
    [/\bpc\b/gi, 'PC'],
    [/\bso:/gi, 'SO:'],
    [/\bs\/s\b/gi, 'S/S'],
    [/\bs\/n\b/gi, 'S/N'],
    [/\bs\/m\b/gi, 'S/M'],
    [/(\d+)\s*gb\b/gi, '$1 GB'],
    [/(\d+)\s*tb\b/gi, '$1 TB'],
    [/(\d+)\s*mb\b/gi, '$1 MB'],
    [/\bsteren\b/gi, 'Steren'],
    [/\bhp\b/gi, 'HP'],
    [/\bdell\b/gi, 'Dell'],
    [/\blenovo\b/gi, 'Lenovo'],
    [/\bepson\b/gi, 'Epson'],
    [/\bbrother\b/gi, 'Brother'],
    [/\bsamsung\b/gi, 'Samsung'],
    [/\blg\b/gi, 'LG'],
    [/\basus\b/gi, 'Asus'],
    [/\bacer\b/gi, 'Acer'],
    [/\blogitech\b/gi, 'Logitech'],
    [/\bcisco\b/gi, 'Cisco'],
    [/\btp-?link\b/gi, 'TP-Link'],
    [/\bhikvision\b/gi, 'Hikvision'],
    [/\bdahua\b/gi, 'Dahua'],
    [/\bubiquiti\b/gi, 'Ubiquiti'],
    [/\bmikrotik\b/gi, 'MikroTik'],
    [/\bkoblenz\b/gi, 'Koblenz'],
    [/\bzkteco\b/gi, 'ZKTeco'],
    [/\bcanon\b/gi, 'Canon'],
    [/\bxerox\b/gi, 'Xerox'],
    [/\bricoh\b/gi, 'Ricoh'],
    [/\bkyocera\b/gi, 'Kyocera'],
    [/\bmotorola\b/gi, 'Motorola'],
    [/\bxiaomi\b/gi, 'Xiaomi'],
    [/\bredmi\b/gi, 'Redmi'],
    [/\bhuawei\b/gi, 'Huawei'],
    [/\bhonor\b/gi, 'Honor'],
    [/\bapple\b/gi, 'Apple'],
    [/\biphone\b/gi, 'iPhone'],
    [/\bipad\b/gi, 'iPad'],
    [/\bgalaxy\b/gi, 'Galaxy'],
    [/\bandroid\b/gi, 'Android'],
    [/\bios\b/gi, 'iOS'],
    [/\bmacos\b/gi, 'macOS'],
    [/\blinux\b/gi, 'Linux'],
    [/\bwindows\b/gi, 'Windows'],
    [/\bwindows\s+(\d+)\s+pro\b/gi, 'Windows $1 Pro'],
    [/\bintel\s+core\b/gi, 'Intel Core'],
    [/\bintel\b/gi, 'Intel'],
    [/\bamd\b/gi, 'AMD'],
    [/\|\s*almacenamiento:/gi, '| Almacenamiento:'],
    [/\belitedesk\b/gi, 'EliteDesk'],
    [/\bprodesk\b/gi, 'ProDesk'],
    [/\bprobook\b/gi, 'ProBook'],
    [/\belitebook\b/gi, 'EliteBook'],
    [/\boptiplex\b/gi, 'OptiPlex'],
    [/\blatitude\b/gi, 'Latitude'],
    [/\binspiron\b/gi, 'Inspiron'],
    [/\bvostro\b/gi, 'Vostro'],
    [/\bthinkpad\b/gi, 'ThinkPad'],
    [/\bthinkcentre\b/gi, 'ThinkCentre'],
    [/\bideapad\b/gi, 'IdeaPad'],
    [/\bpro\s+micro\b/gi, 'Pro Micro'],
    [/\bwi-?fi\s+6\b/gi, 'Wi-Fi 6']
  ];
  for (const [regex, reemplazo] of reemplazos) {
    s = s.replace(regex, reemplazo);
  }

  // Conservar en mayúsculas códigos alfanuméricos de modelo/inventario (ej. a07 -> A07, qu-1156 -> QU-1156, e221ghv -> E221GHV, ec-5191-21 -> EC-5191-21)
  const unidadesMin = new Set(['gb', 'tb', 'mb', 'kb', 'ghz', 'mhz', 'hz', 'mp', 'mm', 'cm', 'km', 'kg', 'va', 'kva', 'mah', 'w', 'v', 'a', 'h', 'm', 's', 'g']);
  s = s.replace(/\b(?:[a-zA-Z]+[-_]?[0-9]+[a-zA-Z0-9\-_]*|[0-9]+[-_]?[a-zA-Z]+[a-zA-Z0-9\-_]*)\b/g, (tok) => {
    const low = tok.toLowerCase();
    if (/^i[3579]$/.test(low)) return low; // Intel Core i3/i5/i7/i9
    const mUnidad = low.match(/^\d+(gb|tb|mb|kb|ghz|mhz|hz|mp|mm|cm|km|kg|va|kva|mah|w|v|a|h|m|s|g)$/);
    if (mUnidad && unidadesMin.has(mUnidad[1])) return tok;
    if (/^\d+(a|o|er|da|do|ra|ro|to|vo|no)$/.test(low)) return tok; // ordinales ej. 1ro, 2da
    return tok.toUpperCase();
  });

  return s;
}

/**
 * Capitaliza nombres propios de personas y nombres de áreas/cargos en firmas.
 * Ej.: "JIMENEZ GARCIA CESAR EDUARDO" -> "Jiménez García César Eduardo"
 */
function capitalizarNombrePropio(texto) {
  const s = String(texto || '').replace(/\s{2,}/g, ' ').trim();
  if (!s) return '';
  const conectores = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e']);
  const palabras = s.toLowerCase().split(' ').map((w, idx) => {
    const conAcento = ACENTOS_COMUNES[w] || w;
    if (idx > 0 && conectores.has(conAcento)) return conAcento;
    return conAcento.charAt(0).toUpperCase() + conAcento.slice(1);
  });
  return corregirSiglasYMarcas(palabras.join(' '));
}

/**
 * Primera letra en mayúscula y las demás en minúsculas (Sentence case),
 * preservando acentos comunes, siglas oficiales y marcas técnicas.
 */
function primeraMayuscula(texto) {
  const s = String(texto || '').trim();
  if (!s) return '';
  const lower = s.toLowerCase();
  const base = lower.charAt(0).toUpperCase() + lower.slice(1);
  return corregirSiglasYMarcas(aplicarAcentosComunes(base));
}

/**
 * Aplica formato "Primera letra mayúscula, demás minúsculas" a líneas de descripción,
 * conservando intactos los códigos alfanuméricos después de Inv:/Serie:/S/N: (incluso si tienen espacios como "DP/N 0RH4CV").
 */
function normalizarCodigoInventario(code) {
  const c = String(code || '').trim();
  if (!c) return 'S/N';
  const low = c.toLowerCase().replace(/\s+/g, '');
  if (low === 'sn' || low === 's/n' || low === 's.n' || low === 'sinnumero') return 'S/N';
  if (low === 'ss' || low === 's/s' || low === 's.s') return 'S/S';
  if (low === 'na' || low === 'n/a') return 'N/A';
  return c.toUpperCase();
}

function formatearLineaDescripcion(linea) {
  const s = String(linea || '').trim();
  if (!s) return '';
  const tieneVineta = s.startsWith('•') || s.startsWith('-');
  const prefijo = tieneVineta ? `${s[0]} ` : '';
  const cuerpo = tieneVineta ? s.slice(1).trim() : s;

  // Si la línea es "Ubicación: ...", formatear el nombre del área/sede con mayúsculas propias
  const mUbic = cuerpo.match(/^ubicaci[oó]n\s*:\s*(.+)$/i);
  if (mUbic) {
    return `${prefijo}Ubicación: ${capitalizarNombrePropio(mUbic[1])}`;
  }

  const codigos = [];
  const protegido = cuerpo.replace(
    /((?:inv|no\.?\s*inv(?:entario)?|serie|s\/n)\s*[:.]\s*)([^,)|]+)/gi,
    (_m, label, code) => {
      const idx = codigos.length;
      codigos.push(normalizarCodigoInventario(code));
      return `${label.toLowerCase()}__CODE_${idx}__`;
    }
  );

  let resultado = primeraMayuscula(protegido);
  codigos.forEach((code, idx) => {
    resultado = resultado.replace(new RegExp(`__code_${idx}__`, 'gi'), code);
  });

  return `${prefijo}${resultado}`;
}

/**
 * Estima cuántas líneas visuales ocupará un arreglo de textos dentro de un ancho dado en caracteres.
 */
function estimarLineasColumna(lineas, charsPorLinea) {
  return lineas.reduce((acc, txt) => {
    const len = String(txt || '').trim().length;
    return acc + Math.max(1, Math.ceil(len / charsPorLinea));
  }, 0);
}

export async function generarResguardoDocx(resguardo) {
  let sitmahBuffer = null;
  let escudoBuffer = null;

  try {
    const vedaActiva = leerVedaElectoralCacheada();
    const [resSitmah, resEscudo] = await Promise.all([
      vedaActiva ? Promise.resolve(null) : fetch(logoSitmahResguardo),
      fetch(escudoHidalgoResguardo)
    ]);
    if (resSitmah?.ok) sitmahBuffer = await resSitmah.arrayBuffer();
    if (resEscudo?.ok) escudoBuffer = await resEscudo.arrayBuffer();
  } catch (e) {
    console.warn('No se pudieron cargar los logos de cabecera para Word', e);
  }

  // Fecha superior: fecha de emisión del documento
  const fechaTexto = formatearFechaEspanol(new Date());

  // Fecha de asignación jalada del sistema
  const fechaAsignacion = formatearFechaCorta(
    resguardo.fechaAsignacion || resguardo.fechaPrestamo || resguardo.createdAt || new Date()
  );

  // Extraer datos del resguardante, área administrativa, cargo, ubicación física y número único de resguardo
  const nombreResguardanteRaw = (
    resguardo.nombreResguardante ||
    resguardo.responsable ||
    resguardo.mobiliario?.nombreResguardante ||
    resguardo.equipoTecnologico?.responsable ||
    resguardo.existencia?.responsable ||
    ''
  ).trim();
  const nombreResguardanteFormateado = capitalizarNombrePropio(formatearNombrePorApellido(nombreResguardanteRaw));

  const cargoRaw = (
    resguardo.cargo ||
    resguardo.cargoResponsable ||
    resguardo.mobiliario?.cargo ||
    resguardo.equipoTecnologico?.cargoResponsable ||
    resguardo.existencia?.cargoResponsable ||
    ''
  ).trim();
  const cargoFormateado = primeraMayuscula(cargoRaw);

  const areaAdministrativaRaw = (
    resguardo.direccion ||
    resguardo.mobiliario?.direccion ||
    resguardo.equipoTecnologico?.direccion ||
    resguardo.area ||
    resguardo.equipoTecnologico?.areaUbicacion ||
    ''
  ).trim();
  const cargoFirma = capitalizarNombrePropio(cargoRaw);
  const areaFirma = capitalizarNombrePropio(areaAdministrativaRaw);
  const areaFormateada = capitalizarNombrePropio(areaAdministrativaRaw);

  const ubicacionFisicaRaw = (
    resguardo.ubicacionFisica ||
    resguardo.areaUbicacion ||
    resguardo.equipoTecnologico?.areaUbicacion ||
    resguardo.area ||
    resguardo.mobiliario?.area ||
    areaAdministrativaRaw ||
    ''
  ).trim();
  const ubicacionFormateada = capitalizarNombrePropio(ubicacionFisicaRaw);

  const idResguardo =
    resguardo.numeroResguardo ||
    resguardo.resguardoId ||
    (resguardo.tipoInventario && resguardo.id && !resguardo.itemId ? resguardo.id : null);
  const numeroResguardo = idResguardo
    ? String(idResguardo).padStart(4, '0')
    : '0000';

  // Número de serie (soporta multi-línea en kits)
  let numeroSerie = (
    resguardo.numeroSeriePdf ||
    resguardo.numeroSerie ||
    resguardo.mobiliario?.numeroSerie ||
    resguardo.equipoTecnologico?.numeroSerie ||
    resguardo.existencia?.numeroSerie ||
    'S/S'
  ).trim();

  if (resguardo.equipoTecnologico?.componentes?.length > 0 && !numeroSerie.includes('\n')) {
    const seriesList = [];
    const mainTipo = primeraMayuscula((resguardo.equipoTecnologico.tipo || 'Equipo').replace(/_/g, ' '));
    if (numeroSerie && numeroSerie.toUpperCase() !== 'S/S' && numeroSerie.toUpperCase() !== 'N/A') {
      seriesList.push(`${mainTipo}: ${numeroSerie}`);
    }
    resguardo.equipoTecnologico.componentes.forEach(c => {
      if (c.numeroSerie && c.numeroSerie.toUpperCase() !== 'S/S' && c.numeroSerie.toUpperCase() !== 'N/A') {
        const cTipo = primeraMayuscula((c.tipo || 'Periférico').replace(/_/g, ' '));
        seriesList.push(`${cTipo}: ${c.numeroSerie}`);
      }
    });
    if (seriesList.length > 0) {
      numeroSerie = seriesList.join('\n');
    }
  }

  // Número de inventario jalado del sistema
  let numeroInventario = (
    resguardo.numeroInventario ||
    resguardo.equipoTecnologico?.numeroInventario ||
    resguardo.mobiliario?.numeroInventario ||
    resguardo.existencia?.numeroInventario ||
    ''
  ).trim();

  if (!numeroInventario) {
    const rawDescSearch = resguardo.descripcionPdf || resguardo.descripcion || '';
    const mInv = rawDescSearch.match(/no\.?\s*(?:de\s*)?inventario\s*:\s*([^\n,|]+)/i);
    if (mInv && mInv[1]) {
      numeroInventario = mInv[1].trim();
    }
  }
  if (!numeroInventario) {
    numeroInventario = 'S/N';
  } else {
    numeroInventario = numeroInventario
      .split('\n')
      .map(l => normalizarCodigoInventario(l))
      .join('\n');
  }

  // Preparar título y detalle de descripción
  let tituloBien = '';
  let detalleDesc = '';

  const rawDesc = (resguardo.descripcionPdf || resguardo.descripcion || resguardo.observaciones || '').trim();

  if (rawDesc.includes('\n')) {
    const partes = rawDesc.split('\n').map(p => p.trim()).filter(Boolean);
    tituloBien = partes[0] || '';
    detalleDesc = partes.slice(1).join('\n');
  } else if (rawDesc) {
    if ((resguardo.tipoInventario === 'mobiliario' || resguardo.bien) && (resguardo.mobiliario?.bien || resguardo.bien)) {
      tituloBien = resguardo.mobiliario?.bien || resguardo.bien;
      detalleDesc = rawDesc;
    } else if ((resguardo.tipoInventario === 'tecnologico' || resguardo.tipo) && (resguardo.equipoTecnologico?.tipo || resguardo.tipo)) {
      const tipo = resguardo.equipoTecnologico?.tipo || resguardo.tipo;
      const marca = resguardo.equipoTecnologico?.marca || resguardo.marca || '';
      const modelo = resguardo.equipoTecnologico?.modelo || resguardo.modelo || '';
      tituloBien = `${tipo.replace(/_/g, ' ')} ${marca} ${modelo}`.trim();
      detalleDesc = rawDesc;
    } else {
      tituloBien = rawDesc;
    }
  } else if (resguardo.bien) {
    tituloBien = resguardo.bien;
    detalleDesc = `Marca ${resguardo.marca || 'S/M'}, modelo ${resguardo.modelo || 'S/M'}`;
  } else if (resguardo.tipo) {
    tituloBien = `${resguardo.tipo.replace(/_/g, ' ')} ${resguardo.marca || ''} ${resguardo.modelo || ''}`.trim();
    detalleDesc = `Marca ${resguardo.marca || 'S/M'}, modelo ${resguardo.modelo || 'S/M'}`;
  } else {
    tituloBien = 'Bien en resguardo';
  }

  // Limpieza de cualquier palabra "OTRO" residual
  tituloBien = tituloBien.replace(/_/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (tituloBien.toUpperCase().startsWith('OTRO ') || tituloBien.toUpperCase().startsWith('EQUIPO OTRO ')) {
    const det = resguardo.equipoTecnologico?.detalles || resguardo.detalles;
    const nombreOtro = (typeof det === 'object' && det) ? (det.nombre || det.nombreEquipo || det.especificarTipo || det.otroTipo || '') : '';
    if (nombreOtro) {
      tituloBien = tituloBien
        .replace(/^EQUIPO\s+OTRO\s+/i, `${nombreOtro} `)
        .replace(/^OTRO\s+/i, `${nombreOtro} `)
        .trim();
    } else {
      tituloBien = tituloBien
        .replace(/^EQUIPO\s+OTRO\s+/i, '')
        .replace(/^OTRO\s+/i, '')
        .trim();
    }
  }

  if (detalleDesc) {
    detalleDesc = detalleDesc
      .replace(/^Otro MARCA/im, 'Marca')
      .replace(/^OTRO MARCA/im, 'Marca')
      .replace(/\bOtro\s+MARCA\b/g, 'Marca')
      .replace(/\bOTRO\s+MARCA\b/g, 'Marca');
  }

  // Componentes vinculados (Kit de cómputo)
  if (
    resguardo.equipoTecnologico?.componentes?.length > 0 &&
    !detalleDesc.toLowerCase().includes('componentes vinculados') &&
    !detalleDesc.toLowerCase().includes('accesorios y equipamiento')
  ) {
    const kitLines = ['Componentes vinculados:'];
    resguardo.equipoTecnologico.componentes.forEach(c => {
      const cTipo = primeraMayuscula((c.tipo || 'Periférico').replace(/_/g, ' '));
      const cMarcaMod = [c.marca, c.modelo].filter(Boolean).join(' ');
      const cInv = c.numeroInventario ? `Inv: ${c.numeroInventario}` : 'Inv: S/N';
      const cSer = `Serie: ${(c.numeroSerie && c.numeroSerie !== 'N/A') ? c.numeroSerie : 'S/S'}`;
      kitLines.push(`• ${cTipo}${cMarcaMod ? `: ${cMarcaMod}` : ''} (${cInv}, ${cSer})`);
    });
    detalleDesc = detalleDesc ? `${detalleDesc}\n${kitLines.join('\n')}` : kitLines.join('\n');
  }

  // Observaciones / accesorios adicionales del resguardo (si no están ya incluidos en la descripción)
  const obsRaw = String(resguardo.observaciones || '').trim();
  if (
    obsRaw &&
    obsRaw !== rawDesc &&
    !detalleDesc.toLowerCase().includes(obsRaw.toLowerCase())
  ) {
    const obsTieneEncabezado = /^(observaciones|accesorios|equipamiento|incluye|•|-)/i.test(obsRaw);
    const bloqueObs = obsTieneEncabezado
      ? obsRaw
      : (obsRaw.includes('\n') ? `Observaciones / Accesorios:\n${obsRaw}` : `Observaciones: ${obsRaw}`);
    detalleDesc = detalleDesc ? `${detalleDesc}\n${bloqueObs}` : bloqueObs;
  }

  // Preparar líneas finales para estimar si el documento cabe holgado en 1 hoja o se adapta a 2 hojas equilibradas
  const tituloFormateado = tituloBien ? primeraMayuscula(tituloBien) : '';
  const detalleLineasFormateadas = detalleDesc
    ? detalleDesc.split('\n').map(l => formatearLineaDescripcion(l)).filter(Boolean)
    : [];
  const serieLineas = (numeroSerie || 'S/S').split('\n').map(l => l.trim()).filter(Boolean);
  const invLineas = (numeroInventario || 'S/N').split('\n').map(l => normalizarCodigoInventario(l)).filter(Boolean);

  const lineasDescEst = estimarLineasColumna(
    [...(tituloFormateado ? [tituloFormateado] : []), ...detalleLineasFormateadas],
    44
  );
  const lineasSerieEst = estimarLineasColumna(serieLineas, 18);
  const lineasInvEst = estimarLineasColumna(invLineas, 18);
  const alturaTablaLineas = Math.max(lineasDescEst, lineasSerieEst, lineasInvEst);

  // Si la tabla supera 6 líneas visuales, el contenido + cláusulas + firmas no cabe cómodo en 1 hoja:
  // activamos el modo multihoja equilibrado; si cabe en 1 hoja, optimizamos el ritmo vertical para mantener
  // todo en 1 sola hoja conservando ~2.3 a 3.0 cm libres entre la cláusula 5 y la línea de firma.
  const usarDosHojas = alturaTablaLineas > 6;

  const lineSpacingTexto = usarDosHojas ? 225 : 210;
  const espacioEntreClausulas = usarDosHojas ? 65 : 42;
  const paddingCeldaMeta = usarDosHojas ? 45 : 35;
  const paddingCeldaDetalle = usarDosHojas ? 80 : 55;
  const afterClausula5 = usarDosHojas ? 320 : 180;
  const margenTopFirma = usarDosHojas ? 260 : 160;
  const margenBottomFirma = usarDosHojas ? 90 : 75;
  // 1 hoja: ~2.3–3.0 cm libres arriba de la línea de firma; 2+ hojas: ~4.2 cm libres
  const espacioSobreFirmas = usarDosHojas
    ? 1800
    : (alturaTablaLineas <= 3 ? 1360 : alturaTablaLineas <= 5 ? 1120 : 960);

  // Párrafos para la celda de Número de serie
  const serieParagraphs = serieLineas.length > 0 ? serieLineas.map((linea, index) =>
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: index === 0 ? 0 : 25, after: index === serieLineas.length - 1 ? 0 : 25 },
      children: [
        new TextRun({
          text: linea,
          font: FONT_FAMILY,
          size: SIZE_BODY,
          bold: linea.includes(':'),
          color: '000000'
        })
      ]
    })
  ) : [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: 'S/S',
          font: FONT_FAMILY,
          size: SIZE_BODY,
          color: '000000'
        })
      ]
    })
  ];

  // Párrafos para la celda de Número de inventario
  const inventarioParagraphs = invLineas.map((linea, index) =>
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: index === 0 ? 0 : 25, after: index === invLineas.length - 1 ? 0 : 25 },
      children: [
        new TextRun({
          text: linea,
          font: FONT_FAMILY,
          size: SIZE_BODY,
          color: '000000'
        })
      ]
    })
  );

  // Párrafos para la celda de Descripción (autoajustada al contenido)
  const descripcionParagraphs = [];
  if (tituloFormateado) {
    descripcionParagraphs.push(
      new Paragraph({
        spacing: { before: 0, after: detalleLineasFormateadas.length > 0 ? (usarDosHojas ? 70 : 45) : 0, line: lineSpacingTexto },
        children: [
          new TextRun({
            text: tituloFormateado,
            font: FONT_FAMILY,
            size: SIZE_BODY,
            bold: true,
            color: '000000'
          })
        ]
      })
    );
  }
  detalleLineasFormateadas.forEach((linea, index) => {
    descripcionParagraphs.push(
      new Paragraph({
        spacing: {
          before: 0,
          after: index === detalleLineasFormateadas.length - 1 ? 0 : (usarDosHojas ? 45 : 30),
          line: lineSpacingTexto
        },
        children: [
          new TextRun({
            text: linea,
            font: FONT_FAMILY,
            size: SIZE_BODY,
            color: '000000'
          })
        ]
      })
    );
  });

  const bordeSolido = { style: BorderStyle.SINGLE, size: 6, color: '333333' };
  const sinBordes = {
    top: { style: BorderStyle.NONE },
    bottom: { style: BorderStyle.NONE },
    left: { style: BorderStyle.NONE },
    right: { style: BorderStyle.NONE },
    insideHorizontal: { style: BorderStyle.NONE },
    insideVertical: { style: BorderStyle.NONE }
  };

  const crearCeldaMeta = (etiqueta, valor, columnSpan = 1, anchoPct = 50) =>
    new TableCell({
      columnSpan,
      width: { size: anchoPct, type: WidthType.PERCENTAGE },
      verticalAlign: VerticalAlign.CENTER,
      margins: { top: paddingCeldaMeta, bottom: paddingCeldaMeta, left: 90, right: 90 },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 20, line: 220 },
          children: [
            new TextRun({
              text: etiqueta,
              font: FONT_FAMILY,
              size: SIZE_BODY,
              bold: true,
              color: '000000'
            })
          ]
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 0, line: 220 },
          children: [
            new TextRun({
              text: valor || '—',
              font: FONT_FAMILY,
              size: SIZE_BODY,
              color: '000000'
            })
          ]
        })
      ]
    });

  // Cláusulas 1 a 5: título en negrita y color vino institucional (#691B31), Montserrat 10pt
  const crearClausula = (titulo, cuerpo, afterSpacing = espacioEntreClausulas, keepNext = false) =>
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      keepLines: true,
      keepNext,
      spacing: { before: 0, after: afterSpacing, line: lineSpacingTexto },
      children: [
        new TextRun({
          text: titulo,
          font: FONT_FAMILY,
          size: SIZE_BODY,
          bold: true,
          color: COLOR_VINO
        }),
        new TextRun({
          text: ` ${cuerpo}`,
          font: FONT_FAMILY,
          size: SIZE_BODY,
          color: '1F2937'
        })
      ]
    });

  // Tabla de logos de cabecera (SITMAH izquierda, Escudo de Hidalgo derecha) colocada en el Header
  // para aparecer en 1 hoja o automáticamente en ambas hojas cuando el resguardo se adapta a 2 hojas.
  const tablaLogosCabecera = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: sinBordes,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 65, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 0, bottom: 0, left: 0, right: 0 },
            children: sitmahBuffer ? [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 0, after: 0 },
                children: [
                  new ImageRun({
                    data: sitmahBuffer,
                    transformation: {
                      width: usarDosHojas ? 156 : 148,
                      height: usarDosHojas ? 58 : 55
                    },
                    type: 'png'
                  })
                ]
              })
            ] : [new Paragraph({})]
          }),
          new TableCell({
            width: { size: 35, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 0, bottom: 0, left: 0, right: 0 },
            children: escudoBuffer ? [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 0, after: 0 },
                children: [
                  new ImageRun({
                    data: escudoBuffer,
                    transformation: {
                      width: usarDosHojas ? 50 : 48,
                      height: usarDosHojas ? 60 : 58
                    },
                    type: 'png'
                  })
                ]
              })
            ] : [new Paragraph({})]
          })
        ]
      })
    ]
  });

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: FONT_FAMILY,
            size: SIZE_BODY,
            color: '000000',
            language: { value: 'es-MX' }
          }
        }
      }
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: usarDosHojas ? 1320 : 1120, // espacio limpio debajo del Header institucional
              right: 720,  // 0.50 in
              bottom: usarDosHojas ? 760 : 680, // espacio limpio arriba del pie de página de 4 líneas
              left: 720,   // 0.50 in
              header: 260,
              footer: 180
            }
          }
        },
        headers: {
          default: new Header({
            children: [tablaLogosCabecera]
          })
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 0, after: 0, line: 195 },
                children: [
                  new TextRun({
                    text: 'Blvd. Felipe Ángeles Km 86 + 040',
                    font: FONT_FAMILY,
                    size: 14, // 7pt
                    color: '64748B'
                  }),
                  new TextRun({
                    text: 'Col. Venta Prieta',
                    break: 1,
                    font: FONT_FAMILY,
                    size: 14,
                    color: '64748B'
                  }),
                  new TextRun({
                    text: 'Pachuca de Soto, Hgo.,',
                    break: 1,
                    font: FONT_FAMILY,
                    size: 14,
                    color: '64748B'
                  }),
                  new TextRun({
                    text: 'C. P. 42083.',
                    break: 1,
                    font: FONT_FAMILY,
                    size: 14,
                    color: '64748B'
                  })
                ]
              })
            ]
          })
        },
        children: [
          // 1. FECHA Y LUGAR
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 0, after: usarDosHojas ? 110 : 60 },
            children: [
              new TextRun({
                text: fechaTexto,
                font: FONT_FAMILY,
                size: SIZE_BODY,
                color: '000000'
              })
            ]
          }),

          // 2. TÍTULO PRINCIPAL
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: usarDosHojas ? 140 : 80 },
            children: [
              new TextRun({
                text: 'RESGUARDO DE BIENES',
                font: FONT_FAMILY,
                size: SIZE_TITLE,
                bold: true,
                color: COLOR_VINO
              })
            ]
          }),

          // 3. CUADRO DE DEPENDENCIA Y ORGANISMO
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: bordeSolido,
              bottom: bordeSolido,
              left: bordeSolido,
              right: bordeSolido,
              insideHorizontal: { style: BorderStyle.NONE },
              insideVertical: { style: BorderStyle.NONE }
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 25, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.CENTER,
                    margins: { top: usarDosHojas ? 75 : 55, bottom: 25, left: 100, right: 50 },
                    children: [
                      new Paragraph({
                        spacing: { before: 0, after: 0, line: 220 },
                        children: [
                          new TextRun({
                            text: 'Dependencia',
                            font: FONT_FAMILY,
                            size: SIZE_BODY,
                            bold: true,
                            color: '000000'
                          })
                        ]
                      })
                    ]
                  }),
                  new TableCell({
                    width: { size: 75, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.CENTER,
                    margins: { top: usarDosHojas ? 75 : 55, bottom: 25, left: 50, right: 100 },
                    children: [
                      new Paragraph({
                        spacing: { before: 0, after: 0, line: 220 },
                        children: [
                          new TextRun({
                            text: 'Secretaría de Movilidad y Transporte',
                            font: FONT_FAMILY,
                            size: SIZE_BODY,
                            color: '000000'
                          })
                        ]
                      })
                    ]
                  })
                ]
              }),
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 25, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: 25, bottom: usarDosHojas ? 75 : 55, left: 100, right: 50 },
                    children: [
                      new Paragraph({
                        spacing: { before: 0, after: 0, line: 220 },
                        children: [
                          new TextRun({
                            text: 'Organismo',
                            font: FONT_FAMILY,
                            size: SIZE_BODY,
                            bold: true,
                            color: '000000'
                          })
                        ]
                      })
                    ]
                  }),
                  new TableCell({
                    width: { size: 75, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: 25, bottom: usarDosHojas ? 75 : 55, left: 50, right: 100 },
                    children: [
                      new Paragraph({
                        spacing: { before: 0, after: 25, line: 220 },
                        children: [
                          new TextRun({
                            text: 'Sistema Integrado de Transporte Masivo de Hidalgo',
                            font: FONT_FAMILY,
                            size: SIZE_BODY,
                            color: '000000'
                          })
                        ]
                      }),
                      new Paragraph({
                        spacing: { before: 0, after: 0, line: 220 },
                        children: [
                          new TextRun({
                            text: 'Dirección de Logística e Ingeniería',
                            font: FONT_FAMILY,
                            size: SIZE_BODY,
                            color: '000000'
                          })
                        ]
                      })
                    ]
                  })
                ]
              })
            ]
          }),

          // Espacio separador
          new Paragraph({ spacing: { before: usarDosHojas ? 140 : 80, after: 0 } }),

          // 4. TABLA PRINCIPAL UNIFICADA (autoajustada al contenido)
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: [5400, 2700, 2700],
            borders: {
              top: bordeSolido,
              bottom: bordeSolido,
              left: bordeSolido,
              right: bordeSolido,
              insideHorizontal: bordeSolido,
              insideVertical: bordeSolido
            },
            rows: [
              // Fila 1: Nombre del resguardante | Área administrativa
              new TableRow({
                children: [
                  crearCeldaMeta('Nombre del resguardante:', nombreResguardanteFormateado, 1, 50),
                  crearCeldaMeta('Área administrativa:', areaFormateada, 2, 50)
                ]
              }),
              // Fila 2: Cargo | Fecha de asignación
              new TableRow({
                children: [
                  crearCeldaMeta('Cargo:', cargoFormateado, 1, 50),
                  crearCeldaMeta('Fecha de asignación:', fechaAsignacion, 2, 50)
                ]
              }),
              // Fila 3: Ubicación física del equipo | Número de resguardo
              new TableRow({
                children: [
                  crearCeldaMeta('Ubicación física del equipo:', ubicacionFormateada, 1, 50),
                  crearCeldaMeta('Número de resguardo:', numeroResguardo, 2, 50)
                ]
              }),
              // Fila 4: Encabezados de 3 columnas con división vertical explícita
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.CENTER,
                    margins: { top: usarDosHojas ? 75 : 55, bottom: usarDosHojas ? 75 : 55, left: 90, right: 90 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 0 },
                        children: [
                          new TextRun({
                            text: 'Descripción',
                            font: FONT_FAMILY,
                            size: SIZE_BODY,
                            bold: true,
                            color: '000000'
                          })
                        ]
                      })
                    ]
                  }),
                  new TableCell({
                    width: { size: 25, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.CENTER,
                    borders: { left: bordeSolido, right: bordeSolido },
                    margins: { top: usarDosHojas ? 75 : 55, bottom: usarDosHojas ? 75 : 55, left: 70, right: 70 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 0 },
                        children: [
                          new TextRun({
                            text: 'Número de serie',
                            font: FONT_FAMILY,
                            size: SIZE_BODY,
                            bold: true,
                            color: '000000'
                          })
                        ]
                      })
                    ]
                  }),
                  new TableCell({
                    width: { size: 25, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.CENTER,
                    borders: { left: bordeSolido, right: bordeSolido },
                    margins: { top: usarDosHojas ? 75 : 55, bottom: usarDosHojas ? 75 : 55, left: 70, right: 70 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 0 },
                        children: [
                          new TextRun({
                            text: 'Número de inventario',
                            font: FONT_FAMILY,
                            size: SIZE_BODY,
                            bold: true,
                            color: '000000'
                          })
                        ]
                      })
                    ]
                  })
                ]
              }),
              // Fila 5: Contenido autoajustado al texto
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: paddingCeldaDetalle, bottom: paddingCeldaDetalle, left: 100, right: 100 },
                    children: descripcionParagraphs
                  }),
                  new TableCell({
                    width: { size: 25, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    borders: { left: bordeSolido, right: bordeSolido },
                    margins: { top: paddingCeldaDetalle, bottom: paddingCeldaDetalle, left: 70, right: 70 },
                    children: serieParagraphs
                  }),
                  new TableCell({
                    width: { size: 25, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    borders: { left: bordeSolido, right: bordeSolido },
                    margins: { top: paddingCeldaDetalle, bottom: paddingCeldaDetalle, left: 70, right: 70 },
                    children: inventarioParagraphs
                  })
                ]
              })
            ]
          }),

          // 5. ADVERTENCIA Y CLÁUSULAS (1 al 5 en negrita y color vino institucional #691B31)
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            keepLines: true,
            spacing: { before: usarDosHojas ? 140 : 90, after: usarDosHojas ? 30 : 20, line: lineSpacingTexto },
            children: [
              new TextRun({
                text: 'Este dispositivo se destina exclusivamente a actividades laborales del Sistema Integrado de Transporte Masivo de Hidalgo.',
                font: FONT_FAMILY,
                size: SIZE_BODY,
                bold: true,
                color: '111111'
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            keepLines: true,
            spacing: { before: 0, after: usarDosHojas ? 30 : 20, line: lineSpacingTexto },
            children: [
              new TextRun({
                text: 'En caso de daño o robo, el usuario será responsable de su reposición total, cubriendo el 100% del costo.',
                font: FONT_FAMILY,
                size: SIZE_BODY,
                bold: true,
                color: '111111'
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            keepLines: true,
            spacing: { before: 0, after: usarDosHojas ? 75 : 50, line: lineSpacingTexto },
            children: [
              new TextRun({
                text: 'Queda prohibido cualquier otro uso no autorizado.',
                font: FONT_FAMILY,
                size: SIZE_BODY,
                bold: true,
                color: '111111'
              })
            ]
          }),

          crearClausula(
            '1.- Cláusula de resguardo, custodia y conservación.',
            'La persona resguardante se compromete a mantener en buen estado físico y de funcionamiento el equipo tecnológico, sus componentes y accesorios, procurando su uso adecuado, limpieza, conservación y protección, y destinándolo exclusivamente al cumplimiento de las actividades institucionales del área de adscripción.'
          ),
          crearClausula(
            '2.- Ubicación y prohibición de movimiento.',
            'El equipo deberá permanecer en la ubicación señalada en el presente resguardo. Queda prohibido moverlo, reubicarlo, intercambiarlo, prestarlo, cederlo, retirarlo o transferirlo, así como separar o modificar sus componentes y accesorios, sin autorización previa y por escrito de las instancias administrativas competentes.'
          ),
          crearClausula(
            '3.- Reporte de incidencias.',
            'La persona resguardante deberá informar oportunamente cualquier falla, daño, deterioro, extravío o robo. Asimismo, deberá abstenerse de realizar reparaciones, modificaciones o intervenciones técnicas por cuenta propia o mediante personal no autorizado.'
          ),
          crearClausula(
            '4.- Autorización y actualización.',
            'Todo cambio de ubicación, asignación de usuario, sustitución o modificación de los bienes deberá contar previamente con autorización y quedar documentado, realizando la actualización del inventario y del resguardo correspondiente.',
            espacioEntreClausulas,
            usarDosHojas
          ),
          // keepNext: true garantiza que la cláusula 5 siempre permanezca unida al bloque de firmas;
          // si no cabe completa con el espacio amplio de firma en la hoja actual, Word pasa ambas a la siguiente hoja.
          crearClausula(
            '5.- Aceptación.',
            'Con su firma, la persona resguardante manifiesta recibir el bien descrito y conocer y aceptar las obligaciones de uso, custodia, conservación y cuidado, así como las restricciones establecidas en el presente documento. El incumplimiento se hará del conocimiento de las instancias administrativas competentes para los efectos que correspondan conforme a la normatividad aplicable.',
            afterClausula5,
            true
          ),

          // 6. BLOQUE DE FIRMAS ALINEADO Y ADAPTABLE A 1 HOJA O MULTIHOJA
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: [5400, 5400],
            borders: sinBordes,
            rows: [
              // Fila 1: ambas líneas de firma exactamente alineadas horizontalmente
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.BOTTOM,
                    margins: { top: margenTopFirma, bottom: margenBottomFirma, left: 80, right: 140 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        keepNext: true,
                        spacing: { before: espacioSobreFirmas, after: 0 },
                        children: [
                          new TextRun({
                            text: '___________________________',
                            font: FONT_FAMILY,
                            size: SIZE_BODY,
                            bold: true,
                            color: '000000'
                          })
                        ]
                      })
                    ]
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.BOTTOM,
                    margins: { top: margenTopFirma, bottom: margenBottomFirma, left: 140, right: 80 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        keepNext: true,
                        spacing: { before: espacioSobreFirmas, after: 0 },
                        children: [
                          new TextRun({
                            text: '___________________________',
                            font: FONT_FAMILY,
                            size: SIZE_BODY,
                            bold: true,
                            color: '000000'
                          })
                        ]
                      })
                    ]
                  })
                ]
              }),
              // Fila 2: nombres, cargos y áreas alineados desde arriba
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: margenBottomFirma, bottom: 0, left: 80, right: 140 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        keepNext: true,
                        spacing: { before: 0, after: 20, line: 220 },
                        children: [
                          new TextRun({
                            text: nombreResguardanteFormateado || 'Nombre y firma del resguardante',
                            font: FONT_FAMILY,
                            size: SIZE_BODY,
                            bold: true,
                            color: '000000'
                          })
                        ]
                      }),
                      ...(cargoFirma ? [
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          keepNext: true,
                          spacing: { before: 0, after: 15, line: 220 },
                          children: [
                            new TextRun({
                              text: cargoFirma,
                              font: FONT_FAMILY,
                              size: SIZE_BODY,
                              color: '333333'
                            })
                          ]
                        })
                      ] : []),
                      ...(areaFirma && areaFirma.toUpperCase() !== 'S/N' ? [
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          keepNext: true,
                          spacing: { before: 0, after: 20, line: 220 },
                          children: [
                            new TextRun({
                              text: areaFirma,
                              font: FONT_FAMILY,
                              size: SIZE_BODY,
                              color: '333333'
                            })
                          ]
                        })
                      ] : [])
                    ]
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: margenBottomFirma, bottom: 0, left: 140, right: 80 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        keepNext: true,
                        spacing: { before: 0, after: 20, line: 220 },
                        children: [
                          new TextRun({
                            text: 'Monzalvo Muñoz Miguel Ángel',
                            font: FONT_FAMILY,
                            size: SIZE_BODY,
                            bold: true,
                            color: '000000'
                          })
                        ]
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        keepNext: true,
                        spacing: { before: 0, after: 20, line: 220 },
                        children: [
                          new TextRun({
                            text: 'Dirección de Logística e Ingeniería',
                            font: FONT_FAMILY,
                            size: SIZE_BODY,
                            color: '333333'
                          })
                        ]
                      })
                    ]
                  })
                ]
              }),
              // Fila 3: leyendas inferiores siempre a la misma altura horizontal
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: 40, bottom: 0, left: 80, right: 140 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 0 },
                        children: [
                          new TextRun({
                            text: 'Nombre y firma del resguardante',
                            font: FONT_FAMILY,
                            size: SIZE_SIGN_SUB,
                            color: '64748B'
                          })
                        ]
                      })
                    ]
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: 40, bottom: 0, left: 140, right: 80 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 0 },
                        children: [
                          new TextRun({
                            text: 'Nombre y firma de quien entrega / área responsable',
                            font: FONT_FAMILY,
                            size: SIZE_SIGN_SUB,
                            color: '64748B'
                          })
                        ]
                      })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      }
    ]
  });

  // Generar Blob y abrir vista previa dentro del sistema (con botón de descarga .docx)
  const blob = await Packer.toBlob(doc);
  const nombreLimpio = nombreResguardanteRaw.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 30);
  const nombreArchivo = `Resguardo_${nombreLimpio || 'Bienes'}.docx`;

  abrirVistaPreviaDocxBlob(
    blob,
    nombreArchivo,
    `Resguardo de Bienes — ${nombreResguardanteFormateado || 'Vista previa'}`
  );
}

/**
 * Extrae título, líneas de descripción, series y número de inventario de un resguardo individual
 * para reutilizarlo en el Resguardo Consolidado por persona.
 */
function extraerBloqueBienParaTabla(resguardo) {
  let numeroSerie = (
    resguardo.numeroSeriePdf ||
    resguardo.numeroSerie ||
    resguardo.mobiliario?.numeroSerie ||
    resguardo.equipoTecnologico?.numeroSerie ||
    resguardo.existencia?.numeroSerie ||
    'S/S'
  ).trim();

  if (resguardo.equipoTecnologico?.componentes?.length > 0 && !numeroSerie.includes('\n')) {
    const seriesList = [];
    const mainTipo = primeraMayuscula((resguardo.equipoTecnologico.tipo || 'Equipo').replace(/_/g, ' '));
    if (numeroSerie && numeroSerie.toUpperCase() !== 'S/S' && numeroSerie.toUpperCase() !== 'N/A') {
      seriesList.push(`${mainTipo}: ${numeroSerie}`);
    }
    resguardo.equipoTecnologico.componentes.forEach(c => {
      if (c.numeroSerie && c.numeroSerie.toUpperCase() !== 'S/S' && c.numeroSerie.toUpperCase() !== 'N/A') {
        const cTipo = primeraMayuscula((c.tipo || 'Periférico').replace(/_/g, ' '));
        seriesList.push(`${cTipo}: ${c.numeroSerie}`);
      }
    });
    if (seriesList.length > 0) {
      numeroSerie = seriesList.join('\n');
    }
  }

  let numeroInventario = (
    resguardo.numeroInventario ||
    resguardo.equipoTecnologico?.numeroInventario ||
    resguardo.mobiliario?.numeroInventario ||
    resguardo.existencia?.numeroInventario ||
    ''
  ).trim();
  if (!numeroInventario) {
    const rawDescSearch = resguardo.descripcionPdf || resguardo.descripcion || '';
    const mInv = rawDescSearch.match(/no\.?\s*(?:de\s*)?inventario\s*:\s*([^\n,|]+)/i);
    if (mInv && mInv[1]) numeroInventario = mInv[1].trim();
  }
  if (!numeroInventario) numeroInventario = 'S/N';

  let tituloBien = '';
  let detalleDesc = '';
  const rawDesc = (resguardo.descripcionPdf || resguardo.descripcion || resguardo.observaciones || '').trim();

  if (rawDesc.includes('\n')) {
    const partes = rawDesc.split('\n').map(p => p.trim()).filter(Boolean);
    tituloBien = partes[0] || '';
    detalleDesc = partes.slice(1).join('\n');
  } else if (rawDesc) {
    if ((resguardo.tipoInventario === 'mobiliario' || resguardo.bien) && (resguardo.mobiliario?.bien || resguardo.bien)) {
      tituloBien = resguardo.mobiliario?.bien || resguardo.bien;
      detalleDesc = rawDesc;
    } else if ((resguardo.tipoInventario === 'tecnologico' || resguardo.tipo) && (resguardo.equipoTecnologico?.tipo || resguardo.tipo)) {
      const tipo = resguardo.equipoTecnologico?.tipo || resguardo.tipo;
      const marca = resguardo.equipoTecnologico?.marca || resguardo.marca || '';
      const modelo = resguardo.equipoTecnologico?.modelo || resguardo.modelo || '';
      tituloBien = `${tipo.replace(/_/g, ' ')} ${marca} ${modelo}`.trim();
      detalleDesc = rawDesc;
    } else {
      tituloBien = rawDesc;
    }
  } else if (resguardo.mobiliario?.bien) {
    tituloBien = resguardo.mobiliario.bien;
    detalleDesc = `Marca ${resguardo.mobiliario.marca || 'S/M'}, modelo ${resguardo.mobiliario.modelo || 'S/M'}`;
  } else if (resguardo.equipoTecnologico?.tipo) {
    const eq = resguardo.equipoTecnologico;
    tituloBien = `${eq.tipo.replace(/_/g, ' ')} ${eq.marca || ''} ${eq.modelo || ''}`.trim();
    detalleDesc = `Marca ${eq.marca || 'S/M'}, modelo ${eq.modelo || 'S/M'}`;
  } else {
    tituloBien = 'Bien en resguardo';
  }

  tituloBien = tituloBien.replace(/_/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (tituloBien.toUpperCase().startsWith('OTRO ') || tituloBien.toUpperCase().startsWith('EQUIPO OTRO ')) {
    const det = resguardo.equipoTecnologico?.detalles || resguardo.detalles;
    const nombreOtro = (typeof det === 'object' && det) ? (det.nombre || det.nombreEquipo || det.especificarTipo || det.otroTipo || '') : '';
    tituloBien = nombreOtro
      ? tituloBien.replace(/^EQUIPO\s+OTRO\s+/i, `${nombreOtro} `).replace(/^OTRO\s+/i, `${nombreOtro} `).trim()
      : tituloBien.replace(/^EQUIPO\s+OTRO\s+/i, '').replace(/^OTRO\s+/i, '').trim();
  }

  if (detalleDesc) {
    detalleDesc = detalleDesc
      .replace(/^Otro MARCA/im, 'Marca')
      .replace(/^OTRO MARCA/im, 'Marca')
      .replace(/\bOtro\s+MARCA\b/g, 'Marca')
      .replace(/\bOTRO\s+MARCA\b/g, 'Marca');
  }

  if (
    resguardo.equipoTecnologico?.componentes?.length > 0 &&
    !detalleDesc.toLowerCase().includes('componentes vinculados') &&
    !detalleDesc.toLowerCase().includes('accesorios y equipamiento')
  ) {
    const kitLines = ['Componentes vinculados:'];
    resguardo.equipoTecnologico.componentes.forEach(c => {
      const cTipo = primeraMayuscula((c.tipo || 'Periférico').replace(/_/g, ' '));
      const cMarcaMod = [c.marca, c.modelo].filter(Boolean).join(' ');
      const cInv = c.numeroInventario ? `Inv: ${c.numeroInventario}` : 'Inv: S/N';
      const cSer = `Serie: ${(c.numeroSerie && c.numeroSerie !== 'N/A') ? c.numeroSerie : 'S/S'}`;
      kitLines.push(`• ${cTipo}${cMarcaMod ? `: ${cMarcaMod}` : ''} (${cInv}, ${cSer})`);
    });
    detalleDesc = detalleDesc ? `${detalleDesc}\n${kitLines.join('\n')}` : kitLines.join('\n');
  }

  const obsRaw = String(resguardo.observaciones || '').trim();
  if (
    obsRaw &&
    obsRaw !== rawDesc &&
    !detalleDesc.toLowerCase().includes(obsRaw.toLowerCase())
  ) {
    const obsTieneEncabezado = /^(observaciones|accesorios|equipamiento|incluye|•|-)/i.test(obsRaw);
    const bloqueObs = obsTieneEncabezado
      ? obsRaw
      : (obsRaw.includes('\n') ? `Observaciones / Accesorios:\n${obsRaw}` : `Observaciones: ${obsRaw}`);
    detalleDesc = detalleDesc ? `${detalleDesc}\n${bloqueObs}` : bloqueObs;
  }

  const tituloFormateado = primeraMayuscula(tituloBien);
  const detalleLineas = detalleDesc
    ? detalleDesc.split('\n').map(l => formatearLineaDescripcion(l)).filter(Boolean)
    : [];
  const serieLineas = (numeroSerie || 'S/S').split('\n').map(l => l.trim()).filter(Boolean);
  const invLineas = (numeroInventario || 'S/N').split('\n').map(l => normalizarCodigoInventario(l)).filter(Boolean);

  return {
    folio: resguardo.id ? String(resguardo.id).padStart(4, '0') : '0000',
    tituloFormateado,
    detalleLineas,
    serieLineas,
    invLineas,
    ubicacion: (
      resguardo.equipoTecnologico?.areaUbicacion ||
      resguardo.area ||
      resguardo.mobiliario?.area ||
      resguardo.direccion ||
      ''
    ).trim()
  };
}

/**
 * Genera un único documento Word consolidado con TODOS los bienes asignados a una persona,
 * respetando exactamente el formato oficial SITMAH (Montserrat 10, logos en extremos, cláusulas 1-5 en vino,
 * firmas alineadas y adaptación automática a 1 o 2+ hojas).
 */
export async function generarResguardoConsolidadoDocx(persona, listaResguardos = []) {
  if (!Array.isArray(listaResguardos) || listaResguardos.length === 0) {
    throw new Error('No hay bienes activos para generar el resguardo consolidado.');
  }
  if (listaResguardos.length === 1) {
    return generarResguardoDocx({
      ...listaResguardos[0],
      nombreResguardante: listaResguardos[0].nombreResguardante || persona?.nombre,
      cargo: listaResguardos[0].cargo || persona?.cargo,
      direccion: listaResguardos[0].direccion || persona?.direccion
    });
  }

  let sitmahBuffer = null;
  let escudoBuffer = null;
  try {
    const vedaActiva = leerVedaElectoralCacheada();
    const [resSitmah, resEscudo] = await Promise.all([
      vedaActiva ? Promise.resolve(null) : fetch(logoSitmahResguardo),
      fetch(escudoHidalgoResguardo)
    ]);
    if (resSitmah?.ok) sitmahBuffer = await resSitmah.arrayBuffer();
    if (resEscudo?.ok) escudoBuffer = await resEscudo.arrayBuffer();
  } catch (e) {
    console.warn('No se pudieron cargar los logos de cabecera para Word consolidado', e);
  }

  const fechaTexto = formatearFechaEspanol(new Date());
  const fechaAsignacion = formatearFechaCorta(new Date());

  const nombreRaw = (persona?.nombre || listaResguardos[0]?.nombreResguardante || '').trim();
  const cargoRaw = (persona?.cargo || listaResguardos[0]?.cargo || '').trim();
  const areaRaw = (persona?.direccion || listaResguardos[0]?.direccion || listaResguardos[0]?.area || '').trim();

  const nombreFormateado = capitalizarNombrePropio(formatearNombrePorApellido(nombreRaw));
  const cargoFormateado = primeraMayuscula(cargoRaw);
  const areaFormateada = capitalizarNombrePropio(areaRaw);
  const cargoFirma = capitalizarNombrePropio(cargoRaw);
  const areaFirma = capitalizarNombrePropio(areaRaw);

  const bloques = listaResguardos.map(r => extraerBloqueBienParaTabla(r));
  const ubicacionRaw = bloques.find(b => b.ubicacion)?.ubicacion || areaRaw;
  const ubicacionFormateada = capitalizarNombrePropio(ubicacionRaw);

  const foliosUnicos = [...new Set(bloques.map(b => b.folio))];
  const numeroResguardo = foliosUnicos.length <= 4
    ? foliosUnicos.join(', ')
    : `${foliosUnicos[0]} – ${foliosUnicos[foliosUnicos.length - 1]} (${foliosUnicos.length})`;

  const totalLineasEst = bloques.reduce((acc, b) => {
    const lDesc = estimarLineasColumna([b.tituloFormateado, ...b.detalleLineas], 44);
    const lSer = estimarLineasColumna(b.serieLineas, 18);
    const lInv = estimarLineasColumna(b.invLineas, 18);
    return acc + Math.max(lDesc, lSer, lInv) + 1;
  }, 0);

  const usarDosHojas = totalLineasEst > 6;
  const lineSpacingTexto = usarDosHojas ? 225 : 210;
  const espacioEntreClausulas = usarDosHojas ? 65 : 42;
  const paddingCeldaMeta = usarDosHojas ? 45 : 35;
  const paddingCeldaDetalle = usarDosHojas ? 70 : 50;
  const afterClausula5 = usarDosHojas ? 320 : 180;
  const margenTopFirma = usarDosHojas ? 260 : 160;
  const margenBottomFirma = usarDosHojas ? 90 : 75;
  // 1 hoja: ~2.3–3.0 cm libres arriba de la línea de firma; 2+ hojas: ~4.2 cm libres
  const espacioSobreFirmas = usarDosHojas
    ? 1800
    : (totalLineasEst <= 3 ? 1360 : totalLineasEst <= 5 ? 1120 : 960);

  const bordeSolido = { style: BorderStyle.SINGLE, size: 6, color: '333333' };
  const sinBordes = {
    top: { style: BorderStyle.NONE },
    bottom: { style: BorderStyle.NONE },
    left: { style: BorderStyle.NONE },
    right: { style: BorderStyle.NONE },
    insideHorizontal: { style: BorderStyle.NONE },
    insideVertical: { style: BorderStyle.NONE }
  };

  const crearCeldaMeta = (etiqueta, valor, columnSpan = 1, anchoPct = 50) =>
    new TableCell({
      columnSpan,
      width: { size: anchoPct, type: WidthType.PERCENTAGE },
      verticalAlign: VerticalAlign.CENTER,
      margins: { top: paddingCeldaMeta, bottom: paddingCeldaMeta, left: 90, right: 90 },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 20, line: 220 },
          children: [new TextRun({ text: etiqueta, font: FONT_FAMILY, size: SIZE_BODY, bold: true, color: '000000' })]
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 0, line: 220 },
          children: [new TextRun({ text: valor || '—', font: FONT_FAMILY, size: SIZE_BODY, color: '000000' })]
        })
      ]
    });

  const crearClausula = (titulo, cuerpo, afterSpacing = espacioEntreClausulas, keepNext = false) =>
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      keepLines: true,
      keepNext,
      spacing: { before: 0, after: afterSpacing, line: lineSpacingTexto },
      children: [
        new TextRun({ text: titulo, font: FONT_FAMILY, size: SIZE_BODY, bold: true, color: COLOR_VINO }),
        new TextRun({ text: ` ${cuerpo}`, font: FONT_FAMILY, size: SIZE_BODY, color: '1F2937' })
      ]
    });

  const filasBienes = bloques.map((b, idx) =>
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          width: { size: 50, type: WidthType.PERCENTAGE },
          verticalAlign: VerticalAlign.TOP,
          margins: { top: paddingCeldaDetalle, bottom: paddingCeldaDetalle, left: 100, right: 100 },
          children: [
            new Paragraph({
              spacing: { before: 0, after: b.detalleLineas.length > 0 ? 45 : 0, line: lineSpacingTexto },
              children: [
                new TextRun({
                  text: `${idx + 1}. ${b.tituloFormateado}`,
                  font: FONT_FAMILY,
                  size: SIZE_BODY,
                  bold: true,
                  color: '000000'
                })
              ]
            }),
            ...b.detalleLineas.map((linea, i) =>
              new Paragraph({
                spacing: { before: 0, after: i === b.detalleLineas.length - 1 ? 0 : 28, line: lineSpacingTexto },
                children: [new TextRun({ text: linea, font: FONT_FAMILY, size: SIZE_BODY, color: '000000' })]
              })
            )
          ]
        }),
        new TableCell({
          width: { size: 25, type: WidthType.PERCENTAGE },
          verticalAlign: VerticalAlign.TOP,
          borders: { left: bordeSolido, right: bordeSolido },
          margins: { top: paddingCeldaDetalle, bottom: paddingCeldaDetalle, left: 70, right: 70 },
          children: b.serieLineas.map((linea, i) =>
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: i === 0 ? 0 : 25, after: i === b.serieLineas.length - 1 ? 0 : 25 },
              children: [new TextRun({ text: linea, font: FONT_FAMILY, size: SIZE_BODY, bold: linea.includes(':'), color: '000000' })]
            })
          )
        }),
        new TableCell({
          width: { size: 25, type: WidthType.PERCENTAGE },
          verticalAlign: VerticalAlign.TOP,
          borders: { left: bordeSolido, right: bordeSolido },
          margins: { top: paddingCeldaDetalle, bottom: paddingCeldaDetalle, left: 70, right: 70 },
          children: b.invLineas.map((linea, i) =>
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: i === 0 ? 0 : 25, after: i === b.invLineas.length - 1 ? 0 : 25 },
              children: [new TextRun({ text: linea, font: FONT_FAMILY, size: SIZE_BODY, color: '000000' })]
            })
          )
        })
      ]
    })
  );

  const tablaLogosCabecera = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: sinBordes,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 65, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 0, bottom: 0, left: 0, right: 0 },
            children: sitmahBuffer ? [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 0, after: 0 },
                children: [new ImageRun({ data: sitmahBuffer, transformation: { width: 152, height: 56 }, type: 'png' })]
              })
            ] : [new Paragraph({})]
          }),
          new TableCell({
            width: { size: 35, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 0, bottom: 0, left: 0, right: 0 },
            children: escudoBuffer ? [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 0, after: 0 },
                children: [new ImageRun({ data: escudoBuffer, transformation: { width: 49, height: 59 }, type: 'png' })]
              })
            ] : [new Paragraph({})]
          })
        ]
      })
    ]
  });

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: FONT_FAMILY, size: SIZE_BODY, color: '000000', language: { value: 'es-MX' } }
        }
      }
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: usarDosHojas ? 1280 : 1120,
              right: 720,
              bottom: usarDosHojas ? 760 : 680,
              left: 720,
              header: 260,
              footer: 180
            }
          }
        },
        headers: {
          default: new Header({ children: [tablaLogosCabecera] })
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 0, after: 0, line: 195 },
                children: [
                  new TextRun({ text: 'Blvd. Felipe Ángeles Km 86 + 040', font: FONT_FAMILY, size: 14, color: '64748B' }),
                  new TextRun({ text: 'Col. Venta Prieta', break: 1, font: FONT_FAMILY, size: 14, color: '64748B' }),
                  new TextRun({ text: 'Pachuca de Soto, Hgo.,', break: 1, font: FONT_FAMILY, size: 14, color: '64748B' }),
                  new TextRun({ text: 'C. P. 42083.', break: 1, font: FONT_FAMILY, size: 14, color: '64748B' })
                ]
              })
            ]
          })
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 0, after: 90 },
            children: [new TextRun({ text: fechaTexto, font: FONT_FAMILY, size: SIZE_BODY, color: '000000' })]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 110 },
            children: [new TextRun({ text: 'RESGUARDO DE BIENES', font: FONT_FAMILY, size: SIZE_TITLE, bold: true, color: COLOR_VINO })]
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: bordeSolido,
              bottom: bordeSolido,
              left: bordeSolido,
              right: bordeSolido,
              insideHorizontal: { style: BorderStyle.NONE },
              insideVertical: { style: BorderStyle.NONE }
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 25, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.CENTER,
                    margins: { top: 65, bottom: 25, left: 100, right: 50 },
                    children: [new Paragraph({ children: [new TextRun({ text: 'Dependencia', font: FONT_FAMILY, size: SIZE_BODY, bold: true, color: '000000' })] })]
                  }),
                  new TableCell({
                    width: { size: 75, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.CENTER,
                    margins: { top: 65, bottom: 25, left: 50, right: 100 },
                    children: [new Paragraph({ children: [new TextRun({ text: 'Secretaría de Movilidad y Transporte', font: FONT_FAMILY, size: SIZE_BODY, color: '000000' })] })]
                  })
                ]
              }),
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 25, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: 25, bottom: 65, left: 100, right: 50 },
                    children: [new Paragraph({ children: [new TextRun({ text: 'Organismo', font: FONT_FAMILY, size: SIZE_BODY, bold: true, color: '000000' })] })]
                  }),
                  new TableCell({
                    width: { size: 75, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: 25, bottom: 65, left: 50, right: 100 },
                    children: [
                      new Paragraph({ spacing: { before: 0, after: 20, line: 220 }, children: [new TextRun({ text: 'Sistema Integrado de Transporte Masivo de Hidalgo', font: FONT_FAMILY, size: SIZE_BODY, color: '000000' })] }),
                      new Paragraph({ spacing: { before: 0, after: 0, line: 220 }, children: [new TextRun({ text: 'Dirección de Logística e Ingeniería', font: FONT_FAMILY, size: SIZE_BODY, color: '000000' })] })
                    ]
                  })
                ]
              })
            ]
          }),
          new Paragraph({ spacing: { before: 110, after: 0 } }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: [5400, 2700, 2700],
            borders: {
              top: bordeSolido,
              bottom: bordeSolido,
              left: bordeSolido,
              right: bordeSolido,
              insideHorizontal: bordeSolido,
              insideVertical: bordeSolido
            },
            rows: [
              new TableRow({
                children: [
                  crearCeldaMeta('Nombre del resguardante:', nombreFormateado, 1, 50),
                  crearCeldaMeta('Área administrativa:', areaFormateada, 2, 50)
                ]
              }),
              new TableRow({
                children: [
                  crearCeldaMeta('Cargo:', cargoFormateado, 1, 50),
                  crearCeldaMeta('Fecha de asignación:', fechaAsignacion, 2, 50)
                ]
              }),
              new TableRow({
                children: [
                  crearCeldaMeta('Ubicación física del equipo:', ubicacionFormateada, 1, 50),
                  crearCeldaMeta('Número de resguardo:', numeroResguardo, 2, 50)
                ]
              }),
              new TableRow({
                tableHeader: true,
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.CENTER,
                    margins: { top: 65, bottom: 65, left: 90, right: 90 },
                    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Descripción', font: FONT_FAMILY, size: SIZE_BODY, bold: true, color: '000000' })] })]
                  }),
                  new TableCell({
                    width: { size: 25, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.CENTER,
                    borders: { left: bordeSolido, right: bordeSolido },
                    margins: { top: 65, bottom: 65, left: 70, right: 70 },
                    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Número de serie', font: FONT_FAMILY, size: SIZE_BODY, bold: true, color: '000000' })] })]
                  }),
                  new TableCell({
                    width: { size: 25, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.CENTER,
                    borders: { left: bordeSolido, right: bordeSolido },
                    margins: { top: 65, bottom: 65, left: 70, right: 70 },
                    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Número de inventario', font: FONT_FAMILY, size: SIZE_BODY, bold: true, color: '000000' })] })]
                  })
                ]
              }),
              ...filasBienes
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            keepLines: true,
            spacing: { before: usarDosHojas ? 140 : 90, after: usarDosHojas ? 30 : 20, line: lineSpacingTexto },
            children: [new TextRun({ text: 'Este dispositivo se destina exclusivamente a actividades laborales del Sistema Integrado de Transporte Masivo de Hidalgo.', font: FONT_FAMILY, size: SIZE_BODY, bold: true, color: '111111' })]
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            keepLines: true,
            spacing: { before: 0, after: usarDosHojas ? 30 : 20, line: lineSpacingTexto },
            children: [new TextRun({ text: 'En caso de daño o robo, el usuario será responsable de su reposición total, cubriendo el 100% del costo.', font: FONT_FAMILY, size: SIZE_BODY, bold: true, color: '111111' })]
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            keepLines: true,
            spacing: { before: 0, after: usarDosHojas ? 75 : 50, line: lineSpacingTexto },
            children: [new TextRun({ text: 'Queda prohibido cualquier otro uso no autorizado.', font: FONT_FAMILY, size: SIZE_BODY, bold: true, color: '111111' })]
          }),
          crearClausula('1.- Cláusula de resguardo, custodia y conservación.', 'La persona resguardante se compromete a mantener en buen estado físico y de funcionamiento el equipo tecnológico, sus componentes y accesorios, procurando su uso adecuado, limpieza, conservación y protección, y destinándolo exclusivamente al cumplimiento de las actividades institucionales del área de adscripción.'),
          crearClausula('2.- Ubicación y prohibición de movimiento.', 'El equipo deberá permanecer en la ubicación señalada en el presente resguardo. Queda prohibido moverlo, reubicarlo, intercambiarlo, prestarlo, cederlo, retirarlo o transferirlo, así como separar o modificar sus componentes y accesorios, sin autorización previa y por escrito de las instancias administrativas competentes.'),
          crearClausula('3.- Reporte de incidencias.', 'La persona resguardante deberá informar oportunamente cualquier falla, daño, deterioro, extravío o robo. Asimismo, deberá abstenerse de realizar reparaciones, modificaciones o intervenciones técnicas por cuenta propia o mediante personal no autorizado.'),
          crearClausula('4.- Autorización y actualización.', 'Todo cambio de ubicación, asignación de usuario, sustitución o modificación de los bienes deberá contar previamente con autorización y quedar documentado, realizando la actualización del inventario y del resguardo correspondiente.', espacioEntreClausulas, usarDosHojas),
          crearClausula('5.- Aceptación.', 'Con su firma, la persona resguardante manifiesta recibir los bienes descritos y conocer y aceptar las obligaciones de uso, custodia, conservación y cuidado, así como las restricciones establecidas en el presente documento. El incumplimiento se hará del conocimiento de las instancias administrativas competentes para los efectos que correspondan conforme a la normatividad aplicable.', afterClausula5, true),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: [5400, 5400],
            borders: sinBordes,
            rows: [
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.BOTTOM,
                    margins: { top: margenTopFirma, bottom: margenBottomFirma, left: 80, right: 140 },
                    children: [new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: espacioSobreFirmas, after: 0 }, children: [new TextRun({ text: '___________________________', font: FONT_FAMILY, size: SIZE_BODY, bold: true, color: '000000' })] })]
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.BOTTOM,
                    margins: { top: margenTopFirma, bottom: margenBottomFirma, left: 140, right: 80 },
                    children: [new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: espacioSobreFirmas, after: 0 }, children: [new TextRun({ text: '___________________________', font: FONT_FAMILY, size: SIZE_BODY, bold: true, color: '000000' })] })]
                  })
                ]
              }),
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: margenBottomFirma, bottom: 0, left: 80, right: 140 },
                    children: [
                      new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 0, after: 20, line: 220 }, children: [new TextRun({ text: nombreFormateado || 'Nombre y firma del resguardante', font: FONT_FAMILY, size: SIZE_BODY, bold: true, color: '000000' })] }),
                      ...(cargoFirma ? [new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 0, after: 15, line: 220 }, children: [new TextRun({ text: cargoFirma, font: FONT_FAMILY, size: SIZE_BODY, color: '333333' })] })] : []),
                      ...(areaFirma && areaFirma.toUpperCase() !== 'S/N' ? [new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 0, after: 20, line: 220 }, children: [new TextRun({ text: areaFirma, font: FONT_FAMILY, size: SIZE_BODY, color: '333333' })] })] : [])
                    ]
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: margenBottomFirma, bottom: 0, left: 140, right: 80 },
                    children: [
                      new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 0, after: 20, line: 220 }, children: [new TextRun({ text: 'Monzalvo Muñoz Miguel Ángel', font: FONT_FAMILY, size: SIZE_BODY, bold: true, color: '000000' })] }),
                      new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 0, after: 20, line: 220 }, children: [new TextRun({ text: 'Dirección de Logística e Ingeniería', font: FONT_FAMILY, size: SIZE_BODY, color: '333333' })] })
                    ]
                  })
                ]
              }),
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: 40, bottom: 0, left: 80, right: 140 },
                    children: [
                      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 0 }, children: [new TextRun({ text: 'Nombre y firma del resguardante', font: FONT_FAMILY, size: SIZE_SIGN_SUB, color: '64748B' })] })
                    ]
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: 40, bottom: 0, left: 140, right: 80 },
                    children: [
                      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 0 }, children: [new TextRun({ text: 'Nombre y firma de quien entrega / área responsable', font: FONT_FAMILY, size: SIZE_SIGN_SUB, color: '64748B' })] })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      }
    ]
  });

  const blob = await Packer.toBlob(doc);
  const nombreLimpio = nombreRaw.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 30);
  const nombreArchivo = `Resguardo_Consolidado_${nombreLimpio || 'Bienes'}.docx`;

  abrirVistaPreviaDocxBlob(
    blob,
    nombreArchivo,
    `Resguardo Consolidado (${listaResguardos.length} bienes) — ${nombreFormateado || 'Vista previa'}`
  );
}
