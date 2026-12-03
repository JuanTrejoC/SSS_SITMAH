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
  Footer
} from 'docx';
import logoSitmahResguardo from '../assets/logo_sitmah_resguardo.png';
import escudoHidalgoResguardo from '../assets/escudo_hidalgo_resguardo.png';

const FONT_FAMILY = 'Montserrat';
const COLOR_VINO = '691B31';
const SIZE_BODY = 20; // 10pt en half-points
const SIZE_TITLE = 24; // 12pt
const SIZE_SIGN_SUB = 16; // 8pt para leyenda secundaria bajo firma
const SIZE_FOOTER = 15; // 7.5pt

function formatearFechaEspanol(fecha) {
  const f = fecha ? new Date(fecha) : new Date();
  const meses = [
    'ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO',
    'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'
  ];
  const dia = f.getDate().toString().padStart(2, '0');
  const mes = meses[f.getMonth()];
  const anio = f.getFullYear();
  return `PACHUCA DE SOTO, HIDALGO, A ${dia} DE ${mes} DE ${anio}.`;
}

function formatearFechaCorta(fecha) {
  const f = fecha ? new Date(fecha) : new Date();
  if (isNaN(f.getTime())) return '';
  const dia = f.getDate().toString().padStart(2, '0');
  const mes = (f.getMonth() + 1).toString().padStart(2, '0');
  const anio = f.getFullYear();
  return `${dia}/${mes}/${anio}`;
}

// Diccionario de acentos frecuentes en nombres, apellidos y áreas institucionales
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
  veronica: 'verónica',
  monica: 'mónica',
  angelica: 'angélica',
  patricio: 'patricio',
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
  informatica: 'informática',
  comunicacion: 'comunicación',
  coordinacion: 'coordinación',
  tecnico: 'técnico',
  tecnica: 'técnica',
  ubicacion: 'ubicación',
  asignacion: 'asignación',
  numero: 'número',
  fisica: 'física',
  administrativa: 'administrativa'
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
    [/\bwindows\b/gi, 'Windows'],
    [/\bintel\b/gi, 'Intel'],
    [/\bamd\b/gi, 'AMD'],
    [/\belitedesk\b/gi, 'EliteDesk'],
    [/\bprodesk\b/gi, 'ProDesk'],
    [/\boptiplex\b/gi, 'OptiPlex'],
    [/\bthinkpad\b/gi, 'ThinkPad']
  ];
  for (const [regex, reemplazo] of reemplazos) {
    s = s.replace(regex, reemplazo);
  }
  return s;
}

/**
 * Capitaliza nombres propios de personas (cada palabra con inicial mayúscula,
 * respetando preposiciones en minúscula y acentos comunes).
 * Ej.: "MORENO GOMEZ ISRAEL" -> "Moreno Gómez Israel"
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
 * conservando legibles códigos alfanuméricos después de Inv:/Serie:/S/N:.
 */
function formatearLineaDescripcion(linea) {
  const s = String(linea || '').trim();
  if (!s) return '';
  const tieneVineta = s.startsWith('•') || s.startsWith('-');
  const prefijo = tieneVineta ? `${s[0]} ` : '';
  const cuerpo = tieneVineta ? s.slice(1).trim() : s;

  const codigos = [];
  const protegido = cuerpo.replace(
    /((?:inv|no\.?\s*inv(?:entario)?|serie|s\/n)\s*[:.]\s*)([A-Za-z0-9\-/_.]+)/gi,
    (_m, label, code) => {
      const idx = codigos.length;
      codigos.push(code);
      return `${label.toLowerCase()}__CODE_${idx}__`;
    }
  );

  let resultado = primeraMayuscula(protegido);
  codigos.forEach((code, idx) => {
    resultado = resultado.replace(new RegExp(`__code_${idx}__`, 'gi'), code);
  });

  return `${prefijo}${resultado}`;
}

export async function generarResguardoDocx(resguardo) {
  let sitmahBuffer = null;
  let escudoBuffer = null;

  try {
    const [resSitmah, resEscudo] = await Promise.all([
      fetch(logoSitmahResguardo),
      fetch(escudoHidalgoResguardo)
    ]);
    if (resSitmah.ok) sitmahBuffer = await resSitmah.arrayBuffer();
    if (resEscudo.ok) escudoBuffer = await resEscudo.arrayBuffer();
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
  const nombreResguardanteFormateado = capitalizarNombrePropio(nombreResguardanteRaw);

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

  const areaFormateada = primeraMayuscula(areaAdministrativaRaw);

  const ubicacionFisicaRaw = (
    resguardo.ubicacionFisica ||
    resguardo.areaUbicacion ||
    resguardo.equipoTecnologico?.areaUbicacion ||
    resguardo.area ||
    resguardo.mobiliario?.area ||
    areaAdministrativaRaw ||
    ''
  ).trim();
  const ubicacionFormateada = primeraMayuscula(ubicacionFisicaRaw);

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

  // Párrafos para la celda de Número de serie
  const serieLineas = (numeroSerie || 'S/S').split('\n').map(l => l.trim()).filter(Boolean);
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
  const invLineas = (numeroInventario || 'S/N').split('\n').map(l => l.trim()).filter(Boolean);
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
  if (tituloBien) {
    descripcionParagraphs.push(
      new Paragraph({
        spacing: { before: 0, after: detalleDesc ? 45 : 0, line: 225 },
        children: [
          new TextRun({
            text: primeraMayuscula(tituloBien),
            font: FONT_FAMILY,
            size: SIZE_BODY,
            bold: true,
            color: '000000'
          })
        ]
      })
    );
  }
  if (detalleDesc) {
    const lineas = detalleDesc.split('\n').map(l => l.trim()).filter(Boolean);
    lineas.forEach((linea, index) => {
      descripcionParagraphs.push(
        new Paragraph({
          spacing: { before: 0, after: index === lineas.length - 1 ? 0 : 30, line: 225 },
          children: [
            new TextRun({
              text: formatearLineaDescripcion(linea),
              font: FONT_FAMILY,
              size: SIZE_BODY,
              color: '000000'
            })
          ]
        })
      );
    });
  }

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
      margins: { top: 45, bottom: 45, left: 90, right: 90 },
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

  // Cláusulas 1 a 5: título en negrita y color vino institucional (#691B31), Montserrat 10pt compacto para ajustar en 1 hoja
  const crearClausula = (titulo, cuerpo, afterSpacing = 55) =>
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      spacing: { before: 0, after: afterSpacing, line: 225 },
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

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: FONT_FAMILY,
            size: SIZE_BODY,
            color: '000000'
          }
        }
      }
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 380,    // ~0.26 in
              right: 720,  // 0.50 in
              bottom: 620, // espacio limpio para pie de página de 4 líneas
              left: 720,   // 0.50 in
              footer: 180
            }
          }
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
          // 1. LOGOS DE CABECERA: SITMAH A LA IZQUIERDA, ESCUDO DE HIDALGO A LA DERECHA
          new Table({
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
                              width: 148,
                              height: 55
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
                              width: 48,
                              height: 58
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
          }),

          // 2. FECHA Y LUGAR
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 60, after: 60 },
            children: [
              new TextRun({
                text: fechaTexto,
                font: FONT_FAMILY,
                size: SIZE_BODY,
                color: '000000'
              })
            ]
          }),

          // 3. TÍTULO PRINCIPAL
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 80 },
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

          // 4. CUADRO DE ORGANISMO Y DEPENDENCIA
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
                    margins: { top: 55, bottom: 25, left: 100, right: 50 },
                    children: [
                      new Paragraph({
                        spacing: { before: 0, after: 0, line: 220 },
                        children: [
                          new TextRun({
                            text: 'ORGANISMO',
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
                    margins: { top: 55, bottom: 25, left: 50, right: 100 },
                    children: [
                      new Paragraph({
                        spacing: { before: 0, after: 0, line: 220 },
                        children: [
                          new TextRun({
                            text: 'MOVILIDAD Y TRANSPORTE',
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
                    margins: { top: 25, bottom: 55, left: 100, right: 50 },
                    children: [
                      new Paragraph({
                        spacing: { before: 0, after: 0, line: 220 },
                        children: [
                          new TextRun({
                            text: 'DEPENDENCIA',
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
                    margins: { top: 25, bottom: 55, left: 50, right: 100 },
                    children: [
                      new Paragraph({
                        spacing: { before: 0, after: 20, line: 220 },
                        children: [
                          new TextRun({
                            text: 'SISTEMA INTEGRADO DE TRANSPORTE MASIVO DE HIDALGO',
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
                            text: 'DIRECCIÓN DE LOGÍSTICA E INGENIERÍA',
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

          // Espacio separador compacto
          new Paragraph({ spacing: { before: 80, after: 0 } }),

          // 5. TABLA PRINCIPAL UNIFICADA (autoajustada al contenido para caber en 1 sola hoja)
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
                    margins: { top: 55, bottom: 55, left: 90, right: 90 },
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
                    margins: { top: 55, bottom: 55, left: 70, right: 70 },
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
                    margins: { top: 55, bottom: 55, left: 70, right: 70 },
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
              // Fila 5: Contenido autoajustado al texto (sin altura mínima sobrante)
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: 80, bottom: 80, left: 100, right: 100 },
                    children: descripcionParagraphs
                  }),
                  new TableCell({
                    width: { size: 25, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    borders: { left: bordeSolido, right: bordeSolido },
                    margins: { top: 80, bottom: 80, left: 70, right: 70 },
                    children: serieParagraphs
                  }),
                  new TableCell({
                    width: { size: 25, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    borders: { left: bordeSolido, right: bordeSolido },
                    margins: { top: 80, bottom: 80, left: 70, right: 70 },
                    children: inventarioParagraphs
                  })
                ]
              })
            ]
          }),

          // Espacio tras tabla
          new Paragraph({ spacing: { before: 90, after: 0 } }),

          // 6. ADVERTENCIA Y CLÁUSULAS (1 al 5 en negrita y color vino institucional #691B31)
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { before: 0, after: 30, line: 225 },
            children: [
              new TextRun({
                text: 'ESTE DISPOSITIVO SE DESTINA EXCLUSIVAMENTE A ACTIVIDADES LABORALES DEL SISTEMA INTEGRADO DE TRANSPORTE MASIVO DE HIDALGO.',
                font: FONT_FAMILY,
                size: SIZE_BODY,
                bold: true,
                color: '111111'
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { before: 0, after: 30, line: 225 },
            children: [
              new TextRun({
                text: 'EN CASO DE DAÑO O ROBO, EL USUARIO SERÁ RESPONSABLE DE SU REPOSICIÓN TOTAL, CUBRIENDO EL 100% DEL COSTO.',
                font: FONT_FAMILY,
                size: SIZE_BODY,
                bold: true,
                color: '111111'
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { before: 0, after: 80, line: 225 },
            children: [
              new TextRun({
                text: 'QUEDA PROHIBIDO CUALQUIER OTRO USO NO AUTORIZADO.',
                font: FONT_FAMILY,
                size: SIZE_BODY,
                bold: true,
                color: '111111'
              })
            ]
          }),

          crearClausula(
            '1.- CLÁUSULA DE RESGUARDO, CUSTODIA Y CONSERVACIÓN.',
            'La persona resguardante se compromete a mantener en buen estado físico y de funcionamiento el equipo tecnológico, sus componentes y accesorios, procurando su uso adecuado, limpieza, conservación y protección, y destinándolo exclusivamente al cumplimiento de las actividades institucionales del área de adscripción.'
          ),
          crearClausula(
            '2.- UBICACIÓN Y PROHIBICIÓN DE MOVIMIENTO.',
            'El equipo deberá permanecer en la ubicación señalada en el presente resguardo. Queda prohibido moverlo, reubicarlo, intercambiarlo, prestarlo, cederlo, retirarlo o transferirlo, así como separar o modificar sus componentes y accesorios, sin autorización previa y por escrito de las instancias administrativas competentes.'
          ),
          crearClausula(
            '3.- REPORTE DE INCIDENCIAS.',
            'La persona resguardante deberá informar oportunamente cualquier falla, daño, deterioro, extravío o robo. Asimismo, deberá abstenerse de realizar reparaciones, modificaciones o intervenciones técnicas por cuenta propia o mediante personal no autorizado.'
          ),
          crearClausula(
            '4.- AUTORIZACIÓN Y ACTUALIZACIÓN.',
            'Todo cambio de ubicación, asignación de usuario, sustitución o modificación de los bienes deberá contar previamente con autorización y quedar documentado, realizando la actualización del inventario y del resguardo correspondiente.'
          ),
          crearClausula(
            '5.- ACEPTACIÓN.',
            'Con su firma, la persona resguardante manifiesta recibir el bien descrito y conocer y aceptar las obligaciones de uso, custodia, conservación y cuidado, así como las restricciones establecidas en el presente documento. El incumplimiento se hará del conocimiento de las instancias administrativas competentes para los efectos que correspondan conforme a la normatividad aplicable.',
            140
          ),

          // 7. BLOQUE DE FIRMAS ALINEADO Y SEPARADO DEL PUNTO 5 (ajustado para caber en 1 sola hoja)
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: [5400, 5400],
            borders: sinBordes,
            rows: [
              // Fila 1: ambas líneas de firma exactamente alineadas horizontalmente, con espacio amplio arriba para firmar
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.BOTTOM,
                    margins: { top: 460, bottom: 25, left: 80, right: 140 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        keepNext: true,
                        spacing: { before: 0, after: 0 },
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
                    margins: { top: 460, bottom: 25, left: 140, right: 80 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        keepNext: true,
                        spacing: { before: 0, after: 0 },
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
              // Fila 2: nombres, cargos y leyendas alineados desde arriba
              new TableRow({
                cantSplit: true,
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    verticalAlign: VerticalAlign.TOP,
                    margins: { top: 15, bottom: 0, left: 80, right: 140 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 20, line: 220 },
                        children: [
                          new TextRun({
                            text: nombreResguardanteFormateado ? nombreResguardanteFormateado.toUpperCase() : 'NOMBRE Y FIRMA DEL RESGUARDANTE',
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
                      ] : []),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 15, after: 0 },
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
                    margins: { top: 15, bottom: 0, left: 140, right: 80 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 20, line: 220 },
                        children: [
                          new TextRun({
                            text: 'MONZALVO MUÑOZ MIGUEL ÁNGEL',
                            font: FONT_FAMILY,
                            size: SIZE_BODY,
                            bold: true,
                            color: '000000'
                          })
                        ]
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 0, after: 20, line: 220 },
                        children: [
                          new TextRun({
                            text: 'Dirección de Logística e Ingeniería',
                            font: FONT_FAMILY,
                            size: SIZE_BODY,
                            color: '333333'
                          })
                        ]
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 15, after: 0 },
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

  // Generar Blob y descargar
  const blob = await Packer.toBlob(doc);
  const nombreLimpio = nombreResguardanteRaw.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 30);
  const nombreArchivo = `Resguardo_${nombreLimpio || 'Bienes'}.docx`;

  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}
