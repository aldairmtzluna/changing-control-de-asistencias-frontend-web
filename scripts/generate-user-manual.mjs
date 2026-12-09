import { jsPDF } from 'jspdf';
import fs from 'node:fs';

const ROOT = 'C:/promass/Aldair/Changing';
const SHOTS = 'C:/tmp/manual-shots-crop';
const OUTPUT = `${ROOT}/Manual_Usuario_Changing.pdf`;
const LOGO_PATH = `${ROOT}/changingLogo.png`;

const COLORS = {
  text: [42, 35, 52],
  muted: [108, 100, 120],
  faint: [145, 137, 155],
  purple: [104, 40, 173],
  purpleDark: [50, 30, 78],
  pink: [227, 36, 147],
  pinkSoft: [251, 118, 130],
  light: [248, 245, 252],
  lightPink: [254, 242, 247],
  border: [228, 222, 237],
  white: [255, 255, 255],
  green: [30, 139, 94],
  greenSoft: [237, 249, 242],
  amber: [175, 113, 18],
  amberSoft: [255, 248, 230],
};

const doc = new jsPDF({
  unit: 'mm',
  format: 'letter',
  orientation: 'portrait',
  compress: true,
});

const PAGE_W = doc.internal.pageSize.getWidth();
const PAGE_H = doc.internal.pageSize.getHeight();
const M = 18;
const CONTENT_W = PAGE_W - M * 2;
const TOP = 29;
const BOTTOM = PAGE_H - 19;
const TOC_PAGE = 2;

let y = TOP;
let currentSection = '';
const pageSections = {};
const toc = [];
const imageCache = new Map();

const logoData = `data:image/jpeg;base64,${fs.readFileSync(LOGO_PATH).toString('base64')}`;

const exactSpanish = [
  ['Que puedes hacer con el sistema', 'Qué puedes hacer con el sistema'],
  ['Que necesitas para trabajar', 'Qué necesitas para trabajar'],
  ['Como leer este manual', 'Cómo leer este manual'],
  ['Como iniciar sesion', 'Cómo iniciar sesión'],
  ['Como cerrar sesion', 'Cómo cerrar sesión'],
  ['Como salen las tarjetas', 'Cómo salen las tarjetas'],
  ['Como hacer una sustitucion', 'Cómo hacer una sustitución'],
  ['Que revisa el sistema', 'Qué revisa el sistema'],
  ['Olvide mi contrasena. Que hago?', 'Olvidé mi contraseña. ¿Qué hago?'],
  [
    'Por que no aparece un empleado en Llamados?',
    '¿Por qué no aparece un empleado en Llamados?',
  ],
  ['Puede un empleado tener dos horarios?', '¿Puede un empleado tener dos horarios?'],
  [
    'Que pasa cuando sustituyo un llamado?',
    '¿Qué pasa cuando sustituyo un llamado?',
  ],
  [
    'Por que no se importo mi archivo de Excel?',
    '¿Por qué no se importó mi archivo de Excel?',
  ],
  ['Por que el kiosko no reconoce un QR?', '¿Por qué el kiosko no reconoce un QR?'],
  ['Como imprimo varios codigos QR?', '¿Cómo imprimo varios códigos QR?'],
  ['Puedo recuperar un registro eliminado?', '¿Puedo recuperar un registro eliminado?'],
  ['entraraS', 'entrarás'],

  ['Colocate', 'Colócate'],
  ['Manten', 'Mantén'],
  ['campo Correspondiente', 'campo correspondiente'],
  ['que el correo este escrito', 'que el correo esté escrito'],
  ['esten como corresponde', 'estén como corresponde'],
  ['donde esta fisicamente', 'donde está físicamente'],
  ['que esta en linea', 'que está en línea'],
  ['a que hora', 'a qué hora'],
  ['cuanto tiempo', 'cuánto tiempo'],
  ['en que fechas', 'en qué fechas'],
  ['que paso con un gafete', 'qué pasó con un gafete'],
  ['reemplazo el codigo', 'reemplazó el código'],
  ['cual es el codigo vigente y cuando se hizo', 'cuál es el código vigente y cuándo se hizo'],
  ['cual es el codigo vigente', 'cuál es el código vigente'],
  ['controlan quien puede entrar', 'controlan quién puede entrar'],
  ['Si. El sistema lo permite', 'Sí. El sistema lo permite'],
  ['que tu usuario esta desactivado', 'que tu usuario está desactivado'],
  ['que el kiosko este en linea', 'que el kiosko esté en línea'],
  ['que el empleado este activo', 'que el empleado esté activo'],
  ['que la camara este lista', 'que la cámara esté lista'],
  ['que este usando', 'que esté usando'],
  ['el kiosko esta listo', 'el kiosko está listo'],
  ['la jornada ya esta completa', 'la jornada ya está completa'],
  ['esta en linea', 'está en línea'],
  ['esta activo', 'está activo'],
  ['esta disponible', 'está disponible'],
  ['esta escrito', 'está escrito'],
  ['esta en la lista', 'está en la lista'],
  ['esta fuera', 'está fuera'],
  ['esta dentro', 'está dentro'],
  ['esta conectado', 'está conectado'],
  ['esta asignado', 'está asignado'],
  ['cuando estes completamente seguro', 'cuando estés completamente seguro'],
  ['usuario esta desactivado', 'usuario está desactivado'],
  ['cuenta esta desactivada', 'cuenta está desactivada'],
  ['no esta', 'no está'],
  ['ya esta', 'ya está'],
  ['tambien esta', 'también está'],
];

const accentWords = {
  accion: 'acción',
  correccion: 'corrección',
  importacion: 'importación',
  impresion: 'impresión',
  paginacion: 'paginación',
  recomendacion: 'recomendación',
  util: 'útil',
  utiles: 'útiles',
  administracion: 'administración',
  ambientacion: 'ambientación',
  ano: 'año',
  anos: 'años',
  aqui: 'aquí',
  area: 'área',
  areas: 'áreas',
  asi: 'así',
  auditoria: 'auditoría',
  auditorias: 'auditorías',
  automaticamente: 'automáticamente',
  automatico: 'automático',
  automatica: 'automática',
  boton: 'botón',
  botones: 'botones',
  camara: 'cámara',
  capitulo: 'capítulo',
  desactivala: 'desactívala',
  activara: 'activará',
  busqueda: 'búsqueda',
  creara: 'creará',
  cubrira: 'cubrirá',
  estan: 'están',
  extravio: 'extravío',
  lineas: 'líneas',
  mostrara: 'mostrará',
  perdio: 'perdió',
  permitira: 'permitirá',
  podra: 'podrá',
  podras: 'podrás',
  veras: 'verás',
  desactivalo: 'desactívalo',
  fisicamente: 'físicamente',
  mayusculas: 'mayúsculas',
  catalogo: 'catálogo',
  catalogos: 'catálogos',
  codigo: 'código',
  codigos: 'códigos',
  como: 'como',
  continua: 'continúa',
  conexion: 'conexión',
  confirmacion: 'confirmación',
  contrasena: 'contraseña',
  contrasenas: 'contraseñas',
  creacion: 'creación',
  despues: 'después',
  dia: 'día',
  dias: 'días',
  direccion: 'dirección',
  diseno: 'diseño',
  electronico: 'electrónico',
  electronica: 'electrónica',
  eliminacion: 'eliminación',
  emision: 'emisión',
  envia: 'envía',
  facil: 'fácil',
  faciles: 'fáciles',
  fotografia: 'fotografía',
  guia: 'guía',
  indice: 'índice',
  informacion: 'información',
  linea: 'línea',
  mas: 'más',
  menu: 'menú',
  modulo: 'módulo',
  modulos: 'módulos',
  numero: 'número',
  numeros: 'números',
  operacion: 'operación',
  opcion: 'opción',
  pagina: 'página',
  paginas: 'páginas',
  pestana: 'pestaña',
  pestanas: 'pestañas',
  practica: 'práctica',
  practicas: 'prácticas',
  proximo: 'próximo',
  proxima: 'próxima',
  proporciono: 'proporcionó',
  rapido: 'rápido',
  rapida: 'rápida',
  reimpresion: 'reimpresión',
  reune: 'reúne',
  revision: 'revisión',
  seccion: 'sección',
  seleccion: 'selección',
  sesion: 'sesión',
  sustitucion: 'sustitución',
  tambien: 'también',
  tamano: 'tamaño',
  tecnismos: 'tecnicismos',
  telefono: 'teléfono',
  telefonos: 'teléfonos',
  termino: 'término',
  terminos: 'términos',
  titulo: 'título',
  titulos: 'títulos',
  ultimo: 'último',
  ultima: 'última',
  unico: 'único',
  unica: 'única',
  ubicacion: 'ubicación',
  version: 'versión',
};

function fixSpanish(value) {
  let text = String(value);
  exactSpanish.forEach(([from, to]) => {
    text = text.split(from).join(to);
  });
  Object.entries(accentWords).forEach(([word, replacement]) => {
    if (word === 'como') return;
    text = text.replace(new RegExp(`\\b${word}\\b`, 'gi'), (match) => {
      if (match === match.toUpperCase() && match.length > 1) {
        return replacement.toUpperCase();
      }
      if (match[0] === match[0].toUpperCase()) {
        return replacement[0].toUpperCase() + replacement.slice(1);
      }
      return replacement;
    });
  });
  return text;
}

function pageNumber() {
  return doc.getCurrentPageInfo().pageNumber;
}

function setFont(size, style = 'normal', color = COLORS.text) {
  doc.setFont('helvetica', style);
  doc.setFontSize(size);
  doc.setTextColor(color[0], color[1], color[2]);
}

function fill(color) {
  doc.setFillColor(color[0], color[1], color[2]);
}

function stroke(color) {
  doc.setDrawColor(color[0], color[1], color[2]);
}

function brandGradient(x, y0, w, h, steps = 90) {
  for (let i = 0; i < steps; i += 1) {
    const t = i / (steps - 1);
    const r = Math.round(50 + (251 - 50) * t);
    const g = Math.round(30 + (88 - 30) * t);
    const b = Math.round(78 + (121 - 78) * t);
    doc.setFillColor(r, g, b);
    doc.rect(x + (w * i) / steps, y0, w / steps + 0.05, h, 'F');
  }
}

function addPage() {
  doc.addPage();
  y = TOP;
  pageSections[pageNumber()] = currentSection;
}

function ensureSpace(height) {
  if (y + height > BOTTOM) addPage();
}

function paragraph(text, options = {}) {
  text = fixSpanish(text);
  const size = options.size ?? 10.2;
  const lineHeight = options.lineHeight ?? 5.15;
  const x = options.x ?? M;
  const width = options.width ?? CONTENT_W - (x - M);
  setFont(size, options.bold ? 'bold' : 'normal', options.color ?? COLORS.text);
  const lines = doc.splitTextToSize(text, width);
  ensureSpace(lines.length * lineHeight + 3);
  lines.forEach((line, index) => {
    doc.text(line, x, y + 3.2 + index * lineHeight);
  });
  y += lines.length * lineHeight + 2.2;
}

function h2(text) {
  text = fixSpanish(text);
  ensureSpace(24);
  y += 2.5;
  setFont(11.3, 'bold', COLORS.purple);
  doc.text(text, M, y + 3.6);
  y += 7.3;
}

function section(number, title, tocTitle = title) {
  title = fixSpanish(title);
  tocTitle = fixSpanish(tocTitle);
  const startsNewPage = y + 60 > BOTTOM;
  if (startsNewPage) addPage();
  const isFirstSection = pageNumber() === 3 && y === TOP;
  currentSection = tocTitle;
  if (startsNewPage || isFirstSection || pageSections[pageNumber()] === undefined) {
    pageSections[pageNumber()] = tocTitle;
  }
  toc.push({ number, title: tocTitle, page: pageNumber() });

  fill(COLORS.purple);
  doc.roundedRect(M, y, 12, 12, 3, 3, 'F');
  setFont(10.5, 'bold', COLORS.white);
  doc.text(String(number).padStart(2, '0'), M + 6, y + 7.7, { align: 'center' });

  setFont(21, 'bold', COLORS.text);
  doc.text(title, M + 17, y + 8.4);
  y += 15;
  brandGradient(M, y, CONTENT_W, 1.1, 80);
  y += 7;
}

function bullets(items, options = {}) {
  const size = options.size ?? 9.9;
  const lineHeight = options.lineHeight ?? 4.9;
  items.forEach((item) => {
    item = fixSpanish(item);
    const textX = M + 7;
    const width = CONTENT_W - 7;
    setFont(size, 'normal', COLORS.text);
    const lines = doc.splitTextToSize(item, width);
    ensureSpace(lines.length * lineHeight + 3.2);
    fill(COLORS.pink);
    doc.circle(M + 1.8, y + 1.7, 1.05, 'F');
    lines.forEach((line, index) => {
      doc.text(line, textX, y + 3 + index * lineHeight);
    });
    y += lines.length * lineHeight + 2.1;
  });
  y += 1;
}

function steps(items, options = {}) {
  const size = options.size ?? 9.9;
  const lineHeight = options.lineHeight ?? 4.9;
  items.forEach((item, index) => {
    item = fixSpanish(item);
    const textX = M + 9;
    const width = CONTENT_W - 9;
    setFont(size, 'normal', COLORS.text);
    const lines = doc.splitTextToSize(item, width);
    ensureSpace(lines.length * lineHeight + 4.3);
    fill(COLORS.purple);
    doc.circle(M + 3, y + 2.1, 2.6, 'F');
    setFont(8, 'bold', COLORS.white);
    doc.text(String(index + 1), M + 3, y + 3.25, { align: 'center' });
    setFont(size, 'normal', COLORS.text);
    lines.forEach((line, lineIndex) => {
      doc.text(line, textX, y + 3.2 + lineIndex * lineHeight);
    });
    y += lines.length * lineHeight + 2.5;
  });
  y += 1;
}

function note(title, text, tone = 'purple') {
  title = fixSpanish(title);
  text = fixSpanish(text);
  const palette = {
    purple: {
      bg: COLORS.light,
      bar: COLORS.purple,
      title: COLORS.purple,
    },
    pink: {
      bg: COLORS.lightPink,
      bar: COLORS.pink,
      title: COLORS.pink,
    },
    green: {
      bg: COLORS.greenSoft,
      bar: COLORS.green,
      title: COLORS.green,
    },
    amber: {
      bg: COLORS.amberSoft,
      bar: COLORS.amber,
      title: COLORS.amber,
    },
  };
  const p = palette[tone] ?? palette.purple;
  setFont(9.2, 'normal', COLORS.text);
  const lines = doc.splitTextToSize(text, CONTENT_W - 13);
  const boxH = 10 + lines.length * 4.7;
  ensureSpace(boxH + 4);
  fill(p.bg);
  doc.roundedRect(M, y, CONTENT_W, boxH, 3, 3, 'F');
  fill(p.bar);
  doc.roundedRect(M, y, 2.2, boxH, 1, 1, 'F');
  setFont(8.7, 'bold', p.title);
  doc.text(title.toUpperCase(), M + 7, y + 5.2);
  setFont(9.1, 'normal', COLORS.text);
  lines.forEach((line, index) => {
    doc.text(line, M + 7, y + 9.6 + index * 4.7);
  });
  y += boxH + 4;
}

function screenshot(file, caption, width = 158) {
  caption = fixSpanish(caption);
  const data = `data:image/png;base64,${fs.readFileSync(`${SHOTS}/${file}`).toString('base64')}`;
  let info = imageCache.get(file);
  if (!info) {
    const props = doc.getImageProperties(data);
    info = { data, ratio: props.height / props.width };
    imageCache.set(file, info);
  }
  const imgW = width;
  const imgH = imgW * info.ratio;
  ensureSpace(imgH + 13);
  const x = (PAGE_W - imgW) / 2;
  stroke(COLORS.border);
  doc.setLineWidth(0.25);
  doc.roundedRect(x - 1.2, y - 1.2, imgW + 2.4, imgH + 2.4, 2.2, 2.2, 'S');
  doc.addImage(info.data, 'PNG', x, y, imgW, imgH, undefined, 'FAST');
  y += imgH + 4.2;
  setFont(8.2, 'italic', COLORS.faint);
  doc.text(caption, PAGE_W / 2, y, { align: 'center' });
  y += 8;
}

function drawCover() {
  doc.setFillColor(250, 248, 253);
  doc.rect(0, 0, PAGE_W, PAGE_H, 'F');
  brandGradient(0, 0, PAGE_W, 7.5, 100);

  doc.addImage(logoData, 'JPEG', M, 19, 21, 21);
  setFont(8.5, 'bold', COLORS.purple);
  doc.text('CHANGING', M + 25, 26.5);
  setFont(7.1, 'normal', COLORS.muted);
  doc.text('CONTROL DE ASISTENCIAS', M + 25, 31.4);

  setFont(10, 'bold', COLORS.pink);
  doc.text(fixSpanish('GUIA PARA USUARIOS FINALES'), M, 63);

  setFont(33, 'bold', COLORS.text);
  doc.text('Manual de', M, 81);
  setFont(33, 'bold', COLORS.purple);
  doc.text('Usuario', M, 94);

  setFont(13, 'normal', COLORS.muted);
  doc.text('Todo lo que necesitas para administrar el sistema.', M, 108);
  setFont(9.8, 'normal', COLORS.muted);
  const intro = doc.splitTextToSize(
    fixSpanish('Empleados, horarios, llamados, asistencias, gafetes y reportes en una guia sencilla, escrita paso a paso y sin tecnicismos.'),
    CONTENT_W - 8,
  );
  intro.forEach((line, index) => {
    doc.text(line, M, 117 + index * 5);
  });

  const cards = [
    ['Empleados', 'Altas, bajas y consulta'],
    ['Horarios y llamados', 'Turnos, tolerancias y sustituciones'],
    ['Asistencias', 'Entradas, salidas y retardos'],
    ['Gafetes QR', 'Emisión, reimpresión y control'],
  ];
  const cardW = (CONTENT_W - 8) / 2;
  const cardH = 30;
  const startY = 147;
  cards.forEach(([title, subtitle], index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const cx = M + col * (cardW + 8);
    const cy = startY + row * (cardH + 8);
    fill(COLORS.white);
    doc.roundedRect(cx, cy, cardW, cardH, 4, 4, 'F');
    fill(index % 2 === 0 ? COLORS.purple : COLORS.pink);
    doc.roundedRect(cx, cy, 2.4, cardH, 1.2, 1.2, 'F');
    setFont(10.5, 'bold', COLORS.text);
    doc.text(title, cx + 9, cy + 11);
    setFont(8.4, 'normal', COLORS.muted);
    doc.text(subtitle, cx + 9, cy + 18);
    setFont(7.1, 'normal', COLORS.faint);
    doc.text(index % 2 === 0 ? '01' : '02', cx + cardW - 8, cy + 10, { align: 'right' });
  });

  doc.setDrawColor(224, 218, 234);
  doc.setLineWidth(0.3);
  doc.line(M, 228, PAGE_W - M, 228);
  setFont(8.7, 'normal', COLORS.muted);
  doc.text(fixSpanish('Version 1.0  |  Noviembre de 2026'), M, 236);
  doc.text('Documento de uso interno', PAGE_W - M, 236, { align: 'right' });
  setFont(7.3, 'normal', COLORS.faint);
  doc.text('Changing by Lighting  |  Control de asistencias', M, 243);

  brandGradient(0, PAGE_H - 5, PAGE_W, 5, 100);
}

function drawToc() {
  doc.setPage(TOC_PAGE);
  let ty = 34;
  setFont(24, 'bold', COLORS.text);
  doc.text('Contenido', M, ty);
  ty += 7;
  setFont(9.2, 'normal', COLORS.muted);
  doc.text(fixSpanish('Encuentra cada tema y ve directo a la pagina que necesitas.'), M, ty);
  ty += 11;
  brandGradient(M, ty, CONTENT_W, 1, 70);
  ty += 8;

  toc.forEach((item) => {
    fill(COLORS.light);
    doc.roundedRect(M, ty - 4.3, 8, 8, 2, 2, 'F');
    setFont(8, 'bold', COLORS.purple);
    doc.text(String(item.number).padStart(2, '0'), M + 4, ty + 0.8, { align: 'center' });
    setFont(10.1, 'normal', COLORS.text);
    doc.text(item.title, M + 12, ty + 1.1);
    const titleWidth = doc.getTextWidth(item.title);
    const dotsStart = M + 13 + titleWidth;
    const dotsEnd = PAGE_W - M - 12;
    if (dotsEnd > dotsStart + 2) {
      doc.setDrawColor(218, 211, 229);
      doc.setLineWidth(0.35);
      doc.setLineDashPattern([0.5, 1.4], 0);
      doc.line(dotsStart, ty - 0.2, dotsEnd, ty - 0.2);
      doc.setLineDashPattern([], 0);
    }
    setFont(9.2, 'bold', COLORS.purple);
    doc.text(String(item.page), PAGE_W - M, ty + 1.2, { align: 'right' });
    ty += 10.1;
  });

  setFont(8, 'italic', COLORS.faint);
  doc.text(
    fixSpanish('Las pantallas pueden verse en ambientacion clara u oscura. Este manual usa la ambientacion oscura como referencia.'),
    M,
    PAGE_H - 26,
  );
}

function drawHeaderFooter() {
  const total = doc.getNumberOfPages();
  for (let page = 2; page <= total; page += 1) {
    doc.setPage(page);
    brandGradient(M, 8, CONTENT_W, 0.8, 70);
    doc.addImage(logoData, 'JPEG', M, 10.5, 5.8, 5.8);
    setFont(7.4, 'bold', COLORS.text);
    doc.text('MANUAL DE USUARIO', M + 8.4, 14.7);
    setFont(7.2, 'normal', COLORS.muted);
    const label = page === TOC_PAGE ? 'Contenido' : pageSections[page] ?? '';
    if (label) {
      const clipped = doc.splitTextToSize(label, 86)[0];
      doc.text(clipped, PAGE_W - M, 14.7, { align: 'right' });
    }
    doc.setDrawColor(231, 226, 239);
    doc.setLineWidth(0.3);
    doc.line(M, PAGE_H - 13, PAGE_W - M, PAGE_H - 13);
    setFont(7.1, 'normal', COLORS.faint);
    doc.text('Changing by Lighting  |  Control de asistencias', M, PAGE_H - 8);
    setFont(7.4, 'bold', COLORS.muted);
    doc.text(`Página ${page} de ${total}`, PAGE_W - M, PAGE_H - 8, { align: 'right' });
  }
}

/* ------------------------------------------------------------------ */
/* Portada, contenido y paginas de capitulo                           */
/* ------------------------------------------------------------------ */

drawCover();
doc.addPage();
pageSections[TOC_PAGE] = 'Contenido';
doc.addPage();
y = TOP;

section(1, 'Antes de comenzar', 'Antes de comenzar');
paragraph(
  'Changing reune en un solo lugar la informacion del personal y el registro de asistencias. Desde aqui puedes dar de alta empleados, organizar horarios, controlar gafetes QR y consultar lo que ocurre durante la jornada.',
);
h2('Que puedes hacer con el sistema');
bullets([
  'Registrar y mantener actualizada la informacion de los empleados.',
  'Asignar horarios y llamados, incluso a varias personas en el mismo horario.',
  'Sustituir a un empleado que no pueda cubrir su llamado.',
  'Consultar entradas, salidas, retardos y salidas anticipadas.',
  'Emitir, reemplazar e imprimir los codigos QR de los gafetes.',
  'Administrar usuarios, areas, puestos, kioscos y avisos internos.',
]);
h2('Lo que necesitas para trabajar');
bullets([
  'Tu correo electronico y contrasena de acceso.',
  'Un navegador actualizado, como Chrome, Edge o Safari.',
  'Conexion a internet o a la red de la empresa.',
  'Una impresora si vas a imprimir gafetes o codigos QR.',
  'Excel si vas a usar la importacion masiva de empleados.',
]);
note(
  'Consejo',
  'No necesitas instalar programas adicionales. El sistema se usa desde el navegador y guarda los cambios al confirmar cada accion.',
  'green',
);
h2('Como leer este manual');
paragraph(
  'Los nombres de botones, campos y secciones aparecen tal como los veras en pantalla. Los pasos estan numerados y los avisos importantes se muestran en recuadros de color.',
);
note(
  'Importante',
  'Las acciones que cambian informacion, como guardar, desactivar o sustituir, siempre muestran una ventana de confirmacion antes de aplicarse.',
  'amber',
);

section(2, 'Ingresar y salir del sistema', 'Ingresar al sistema');
paragraph(
  'Para comenzar, abre el navegador y entra a la direccion del sistema que te proporciono el administrador. Veras la pantalla de inicio de sesion.',
);
h2('Como iniciar sesion');
steps([
  'Escribe tu correo electronico en el campo Correspondiente.',
  'Captura tu contrasena. Puedes usar Mostrar para revisar lo que escribiste.',
  'Si lo deseas, cambia el idioma entre ES y EN, o elige la ambientacion clara u oscura.',
  'Presiona Iniciar sesion. Si los datos son correctos, entraraS al panel principal.',
]);
note(
  'Si olvidaste tu contrasena',
  'El sistema no envia contrasenas automaticamente. Contacta al administrador o al area de Recursos Humanos para que restablezcan tu acceso.',
  'purple',
);
screenshot('01-login.png', 'Pantalla de inicio de sesion con acceso al idioma y a la ambientacion.', 148);
ensureSpace(38);
h2('Si no puedes entrar');
bullets([
  'Revisa que el correo este escrito completo y sin espacios.',
  'Verifica que la contrasena sea correcta y que las mayusculas esten como corresponde.',
  'Si el mensaje indica que tu usuario esta desactivado, solicita apoyo al administrador.',
  'Si aparece un aviso de conexion, revisa tu red e intenta de nuevo.',
]);
h2('Como cerrar sesion');
paragraph(
  'Usa el boton Cerrar sesion que aparece en la parte superior derecha. Si trabajas en una computadora compartida, cierra siempre tu sesion al terminar.',
);

section(3, 'Conocer el panel principal', 'Panel principal');
paragraph(
  'Al entrar veras un saludo con tu nombre y un resumen del dia. El panel es el punto de partida para llegar a todos los modulos del sistema.',
);
screenshot('02-panel.png', 'Panel principal con indicadores, modulos y asistencias del dia.');
h2('Indicadores del dia');
bullets([
  'Empleados activos: personas que pueden registrar asistencia.',
  'Presentes hoy: empleados que ya tienen al menos una checada del dia.',
  'Retardos: registros que llegaron fuera del margen permitido.',
  'Kioscos en linea: equipos conectados y listos para recibir checadas.',
]);
h2('Modulos administrativos');
paragraph(
  'Cada tarjeta abre un modulo. Los modulos estan agrupados para facilitar el trabajo: Principal, Administracion, Operacion y Auditoria.',
);
h2('Asistencias de hoy');
paragraph(
  'La tabla muestra a los empleados que ya registraron movimientos. Puedes avanzar y retroceder con los controles de pagina. La tabla muestra siete registros por pagina.',
);
h2('Idioma y ambientacion');
paragraph(
  'En la barra superior puedes cambiar el idioma y la ambientacion. La opcion de tema claro ayuda a trabajar con mas luz; la oscura resalta los colores de la marca. El cambio se aplica de inmediato.',
);

section(4, 'Administrar empleados', 'Empleados');
paragraph(
  'El modulo Empleados concentra la plantilla del personal. Desde aqui puedes registrar personas, consultar su informacion, asignar horarios y revisar su asistencia.',
);
h2('Buscar, ordenar y navegar');
bullets([
  'Usa la barra de busqueda para encontrar por nombre, numero, correo o puesto.',
  'Cambia entre las pestanas Activos e Inactivos.',
  'Haz clic en el encabezado de una columna para ordenar la tabla. Un segundo clic cambia el sentido del orden.',
  'La tabla muestra siete empleados por pagina; usa las flechas para moverte.',
]);
screenshot('03-empleados.png', 'Listado de empleados con busqueda, pestanas, ordenamiento y paginacion.');
h2('Registrar un empleado');
steps([
  'Presiona Nuevo empleado.',
  'Captura el numero de empleado, nombre(s), apellidos, RFC, CURP, correo y telefono.',
  'Selecciona el puesto con el buscador. Tambien puedes elegir la fecha de ingreso.',
  'Revisa los datos y presiona Guardar empleado.',
  'Confirma el registro. El sistema genera automaticamente el codigo del gafete.',
]);
note(
  'Numero de empleado',
  'El numero de empleado debe ser unico. Si ya existe, el sistema mostrara un aviso y no permitira guardar el registro.',
  'amber',
);
h2('Editar y consultar');
bullets([
  'El icono de lapiz abre la ventana para editar los datos.',
  'El icono del ojo muestra el detalle completo del empleado.',
  'El menu de tres puntos reune Horarios, Asistencia diaria, Historico y Codigo QR.',
  'En la parte superior de cada ventana aparece el nombre de la persona para evitar confusiones.',
]);
h2('Desactivar, reactivar o eliminar');
bullets([
  'Desactivar mueve al empleado a la pestana Inactivos y evita que registre nuevas checadas.',
  'Reactivar lo devuelve a la lista de activos y a sus servicios.',
  'Eliminar permanentemente borra sus horarios, asistencias e historial de gafete. Esta accion no se puede deshacer.',
]);
note(
  'Recomendacion',
  'Cuando una persona deje de laborar, primero desactivala. Usa la eliminacion permanente solo cuando estes completamente seguro.',
  'pink',
);

section(5, 'Gafetes y codigos QR', 'Gafetes y codigos QR');
paragraph(
  'Cada empleado tiene un codigo unico que se usa para identificarse en el kiosko. El sistema conserva el historial de emisiones y reemplazos para que siempre puedas saber cual es el codigo vigente.',
);
h2('Consultar el gafete de un empleado');
steps([
  'En la lista de empleados, abre el menu de tres puntos de la persona.',
  'Selecciona Codigo QR.',
  'Revisa el estado del gafete: Primer QR pendiente, Gafete activo o Reportado como extraviado.',
  'Desde esta ventana puedes generar el primer QR, reportar un extravio o imprimir la credencial.',
]);
h2('Generar, reportar y actualizar');
steps([
  'Si es la primera vez, presiona Generar primer QR y confirma.',
  'Si el gafete se perdio, presiona Reportar extraviado y confirma. El codigo actual deja de considerarse vigente.',
  'Despues de reportarlo, usa Actualizar QR para generar uno nuevo. El codigo anterior deja de funcionar.',
  'Imprime el nuevo gafete y entrega la credencial actualizada.',
]);
note(
  'Importante',
  'Un gafete reportado como extraviado no debe volver a usarse. Si se encuentra, solicita al administrador que lo revise antes de reactivarlo.',
  'amber',
);
h2('Imprimir una credencial individual');
steps([
  'Abre el detalle del Codigo QR del empleado.',
  'Presiona Imprimir / Guardar PDF.',
  'Selecciona la impresora o guarda el archivo para imprimirlo despues.',
  'Verifica que el nombre y el codigo se vean completos antes de entregarlo.',
]);

section(6, 'Importar empleados desde Excel', 'Importar empleados');
paragraph(
  'Si necesitas dar de alta a muchas personas al mismo tiempo, usa la importacion masiva. El sistema revisa el archivo completo antes de guardar y genera el codigo QR de cada empleado.',
);
h2('Preparar el archivo');
steps([
  'En Empleados, presiona Importacion masiva.',
  'Descarga la plantilla oficial en formato Excel .xlsx.',
  'Captura una fila por empleado. No cambies los encabezados de las columnas.',
  'Llena los datos obligatorios: numero de empleado, nombre, apellidos, RFC, CURP y fecha de ingreso.',
  'Guarda el archivo en tu computadora.',
]);
screenshot('04-importar.png', 'Ventana de importacion masiva con descarga de plantilla y carga del archivo.', 146);
h2('Importar el archivo');
steps([
  'Presiona Seleccionar archivo o arrastra el Excel a la ventana.',
  'Revisa el nombre del archivo y presiona Importar empleados.',
  'Confirma la importacion. El sistema creara a los empleados y activara su QR.',
  'Espera el mensaje de confirmacion con el numero de empleados creados.',
]);
note(
  'Todo o nada',
  'Si una sola fila tiene un error, no se importa ninguna. El sistema muestra una tabla con la fila, la celda, la columna y el motivo del error para que puedas corregir el archivo.',
  'amber',
);
h2('Si aparecen errores');
bullets([
  'Revisa la tabla de errores: indica la fila y la celda exacta que debes corregir.',
  'Si todos los errores estan en la misma columna, el aviso te lo indica para facilitar la correccion.',
  'Corrige el archivo y vuelve a cargarlo completo.',
  'No recortes filas ni cambies el orden de las columnas de la plantilla.',
]);
note(
  'Consejo',
  'Antes de importar, verifica que los numeros de empleado no existan y que las fechas tengan el formato dia/mes/ano que muestra la plantilla.',
  'green',
);

section(7, 'Imprimir codigos QR en lote', 'Imprimir codigos QR');
paragraph(
  'Cuando necesites entregar varios gafetes, el sistema puede generar un solo archivo PDF con los codigos de los empleados que elijas.',
);
h2('Seleccionar empleados');
steps([
  'En Empleados, presiona Imprimir Codigos.',
  'Busca por nombre o numero de empleado.',
  'Marca la casilla de cada persona que quieras incluir.',
  'Puedes usar Seleccionar todos o Quitar seleccion para ajustar la lista.',
  'Elige el tamano de hoja: Carta o A4.',
  'Presiona Generar PDF y espera a que termine la descarga.',
]);
screenshot('06-imprimir-seleccion.png', 'Seleccion de empleados para generar el PDF de codigos QR.', 146);
h2('Como salen las tarjetas');
bullets([
  'Cada hoja contiene nueve tarjetas, acomodadas en tres filas y tres columnas.',
  'Cada tarjeta incluye el nombre, el numero de empleado y su codigo QR.',
  'Las tarjetas estan separadas por lineas para facilitar el corte.',
  'El PDF conserva el mismo diseno para todas las personas seleccionadas.',
]);
note(
  'Para una buena impresion',
  'Imprime al 100% o a tamano real, sin ajustar a la hoja. Usa papel blanco y, si es posible, papel grueso. Revisa la primera hoja antes de imprimir todo el lote.',
  'green',
);

section(8, 'Horarios y llamados', 'Horarios y llamados');
paragraph(
  'Un horario define a que hora debe entrar y salir una persona, cuanto tiempo tiene de tolerancia y en que fechas aplica. Los empleados asignados a un horario se llaman Llamados.',
);
h2('Crear un horario');
steps([
  'Entra a Horarios y presiona Nuevo registro.',
  'Escribe un nombre claro, por ejemplo Turno matutino o Turno general.',
  'Selecciona la fecha de inicio. La fecha de fin es opcional.',
  'Ajusta los cuatro conceptos: entrada, salida a comer, regreso de comer y salida.',
  'Si el horario no tiene comida, desactiva Incluir horario de comida.',
  'Define la tolerancia en minutos y agrega uno o varios llamados.',
  'Presiona Guardar y confirma.',
]);
screenshot('07-horario-llamados.png', 'Formulario de horario con conceptos, tolerancia y seccion de Llamados.', 132);
h2('Agregar llamados');
steps([
  'En la seccion Llamados, abre el buscador de empleados.',
  'Selecciona a la persona y presiona Agregar llamado.',
  'Repite el paso para cada empleado que deba cubrir el horario.',
  'Para quitar a alguien antes de guardar, usa la X de su nombre.',
]);
note(
  'Reglas de los llamados',
  'Un empleado puede tener mas de un horario, siempre que las fechas y las horas no se empalmen. Tampoco puede estar llamado dos veces en el mismo horario. Si hay un empalme, el sistema no permite guardar.',
  'amber',
);
h2('Consultar y administrar horarios');
bullets([
  'La tabla muestra los empleados llamados en cada horario.',
  'El detalle presenta los llamados y los datos completos del horario.',
  'Puedes editar, desactivar y reactivar un horario desde sus acciones.',
  'Para quitar el ultimo llamado de un horario, desactiva el horario; no borres el registro.',
  'Un horario desactivado deja de aplicar, pero conserva su informacion.',
]);
screenshot('09-horario-detalle.png', 'Detalle de un horario con sus llamados y el boton Sustituir.', 130);

section(9, 'Sustituir un llamado', 'Sustituir un llamado');
paragraph(
  'Si un empleado no llego o no podra asistir, puedes sustituirlo por otra persona que no tenga llamados en ese mismo horario.',
);
h2('Como hacer una sustitucion');
steps([
  'Entra a Horarios y abre el detalle del horario.',
  'Localiza al empleado que necesita ser sustituido.',
  'Presiona Sustituir en su llamado.',
  'Elige al empleado sustituto en la lista de disponibles.',
  'Revisa el cambio y confirma la sustitucion.',
]);
screenshot('10-sustituir-llamado.png', 'Ventana para elegir al empleado que cubrira un llamado.', 130);
h2('Que revisa el sistema');
bullets([
  'El sustituto debe estar activo.',
  'No debe estar llamado ya en ese mismo horario.',
  'No debe tener otro horario que se empalme en fecha u hora.',
  'Si no aparece la persona que buscas, revisa primero sus otros horarios o llamados.',
]);
note(
  'Despues de sustituir',
  'El llamado cambia de empleado. La persona anterior deja de estar asignada y la nueva aparece en el detalle del horario. El sustituto puede registrar su asistencia con su propio gafete.',
  'green',
);

section(10, 'Consultar asistencias', 'Asistencias');
paragraph(
  'El modulo Asistencias es el historial de checadas que generan los kioscos. La informacion se consulta; no se captura manualmente desde esta pantalla.',
);
h2('Desde el modulo Asistencias');
bullets([
  'Consulta empleado, movimiento, estado de checada, fecha y hora, kiosco, horario y origen.',
  'Usa la busqueda para localizar a una persona o un registro.',
  'La tabla muestra siete registros por pagina.',
  'Puedes revisar la informacion de dias anteriores sin modificarla.',
]);
screenshot('11-asistencias.png', 'Historial de asistencias generado por los kioscos.');
h2('Desde el empleado');
bullets([
  'Abre el menu de tres puntos de un empleado y elige Asistencia diaria para ver el dia actual.',
  'Selecciona Historico para consultar meses anteriores.',
  'El detalle muestra entradas, salidas, retardos y movimientos registrados.',
]);
h2('Estados que puedes encontrar');
bullets([
  'En tiempo: la checada ocurrio dentro del margen permitido.',
  'Retardo: la entrada fue posterior a la tolerancia.',
  'Salida anticipada: la salida ocurrio antes de lo esperado.',
  'Fuera de ventana: el movimiento se registro fuera del tiempo del horario.',
  'Registro manual: el movimiento fue capturado por una persona autorizada.',
]);
note(
  'Si falta una checada',
  'Revisa que el empleado tenga horario y llamado vigente, que el kiosko este en linea y que su gafete sea el actual. Evita registrar la misma checada dos veces.',
  'amber',
);

section(11, 'Catalogos y usuarios', 'Catalogos y usuarios');
paragraph(
  'Estos modulos organizan la estructura de la empresa y controlan quien puede entrar al sistema. Todos usan buscador, pestanas de activos e inactivos y paginacion.',
);
h2('Roles');
paragraph(
  'Un rol define el perfil de acceso de un usuario. Crea nombres claros, por ejemplo Administrador, Supervisor o Recursos Humanos, y asigna el rol correcto a cada cuenta.',
);
h2('Departamentos y puestos');
bullets([
  'Departamentos organiza las areas de la empresa.',
  'Puestos registra los cargos y el departamento al que pertenecen.',
  'Al crear un empleado, el puesto se elige con un buscador.',
  'Si un area o puesto deja de usarse, desactivalo en lugar de eliminarlo.',
]);
h2('Usuarios');
bullets([
  'Cada usuario tiene nombre, correo, rol, contrasena y estado.',
  'Asigna solo el acceso necesario para sus funciones.',
  'Desactiva a quien ya no deba entrar al sistema.',
  'No compartas contrasenas ni uses la misma cuenta entre varias personas.',
]);
screenshot('12-roles.png', 'Modulo de Roles, uno de los catalogos de administracion.');

section(12, 'Kioscos y notificaciones', 'Kioscos y notificaciones');
h2('Kioscos');
paragraph(
  'Un kiosko es el equipo autorizado para registrar asistencias. En este modulo se administran su nombre, ubicacion, identificador y estado.',
);
bullets([
  'Registra un nombre reconocible, por ejemplo Kiosko entrada principal.',
  'Indica la ubicacion para saber donde esta fisicamente el equipo.',
  'Revisa la ultima conexion para confirmar que esta en linea.',
  'Si un kiosko no aparece en el panel, revisa su conexion y solicita apoyo.',
]);
h2('Notificaciones');
paragraph(
  'Las notificaciones sirven para enviar avisos internos a los usuarios del sistema. Puedes crear un titulo, un mensaje y elegir el tipo de aviso.',
);
bullets([
  'Usa titulos cortos y mensajes claros.',
  'Revisa el estado de lectura cuando necesites confirmar que un aviso fue visto.',
  'Desactiva los avisos que ya no sean utiles.',
]);

section(13, 'Auditoria del sistema', 'Auditoria');
paragraph(
  'Los modulos de auditoria te ayudan a investigar que paso con un gafete o un codigo QR. La informacion es de consulta y conserva la trazabilidad de los cambios.',
);
h2('Historial de codigos');
bullets([
  'Muestra el empleado, el codigo emitido, el motivo y la persona que reemplazo el codigo.',
  'Permite buscar por empleado o codigo.',
  'Ayuda a confirmar cual es el codigo vigente y cuando se hizo un cambio.',
]);
h2('Eventos de gafetes');
bullets([
  'Registra emisiones, reportes de extravio y reemplazos.',
  'Muestra la fecha de cada evento y el codigo anterior cuando aplica.',
  'Sirve para dar seguimiento a un gafete perdido o reemplazado.',
]);
screenshot('13-eventos-gafetes.png', 'Eventos de gafetes con el historial de emisiones y reemplazos.');

section(14, 'Uso del kiosko', 'Uso del kiosko');
paragraph(
  'El kiosko es la pantalla que el personal usa para registrar su entrada, salida o comida. La persona solo necesita acercar su gafete; el sistema identifica el movimiento y muestra el resultado.',
);
h2('Registrar una checada');
steps([
  'Colocate frente al kiosko y espera a que la camara este lista.',
  'Coloca el codigo QR dentro del recuadro que aparece en pantalla.',
  'Espera la confirmacion. El kiosko muestra una tarjeta con tu nombre y el movimiento registrado.',
  'Revisa que el movimiento sea el correcto y que el estado sea En tiempo o Retardo.',
  'Retira el gafete y deja pasar a la siguiente persona. La tarjeta desaparece sola.',
]);
h2('Mensajes que puedes ver');
bullets([
  'Acerca tu gafete: el kiosko esta listo para leer.',
  'Gafete no reconocido: el codigo no corresponde a un empleado activo.',
  'No tienes un horario asignado para hoy: falta un horario o llamado vigente.',
  'Ya registraste todas las checadas de tus horarios para hoy: la jornada ya esta completa.',
  'Este gafete ya fue registrado hace menos de 5 minutos: espera antes de volver a escanear.',
  'Permiso de camara no concedido: pide al encargado que habilite la camara del kiosko.',
  'Error al procesar el gafete: puede ser un problema de conexion; avisa al administrador.',
]);
note(
  'Buen uso del gafete',
  'Cada persona debe usar su propio gafete. No compartas el codigo ni permitas que otra persona registre tu asistencia.',
  'pink',
);

section(15, 'Preguntas frecuentes', 'Preguntas frecuentes');
h2('Olvide mi contrasena. Que hago?');
paragraph(
  'Contacta al administrador o a Recursos Humanos. Ellos pueden restablecer tu acceso. Por seguridad, no compartas tu contrasena con otras personas.',
);
h2('Por que no aparece un empleado en Llamados?');
paragraph(
  'Puede estar inactivo, ya estar llamado en ese horario o tener otro horario con fechas y horas que se empalman. Revisa primero sus horarios y su estado.',
);
h2('Puede un empleado tener dos horarios?');
paragraph(
  'Si. El sistema lo permite siempre que las fechas de vigencia y las horas no se crucen. Si se empalman, mostrara un aviso y no permitira guardar.',
);
h2('Que pasa cuando sustituyo un llamado?');
paragraph(
  'El llamado se asigna al nuevo empleado y la persona anterior deja de estar llamada en ese horario. El sustituto usa su propio gafete para registrar asistencia.',
);
h2('Por que no se importo mi archivo de Excel?');
paragraph(
  'Si una fila tiene un error, no se importa ninguna. Revisa la tabla de errores, corrige la fila y la celda indicadas, y vuelve a cargar el archivo completo.',
);
h2('Por que el kiosko no reconoce un QR?');
paragraph(
  'Verifica que el empleado este activo, que el gafete no haya sido reportado como extraviado o reemplazado y que este usando el codigo vigente. Si el problema continua, revisa el kiosko.',
);
h2('Como imprimo varios codigos QR?');
paragraph(
  'Entra a Empleados, presiona Imprimir Codigos, selecciona a las personas, elige Carta o A4 y genera el PDF. Imprime el archivo al 100% para conservar el tamano de las tarjetas.',
);
h2('Puedo recuperar un registro eliminado?');
paragraph(
  'La eliminacion permanente no se puede deshacer. Si solo necesitas ocultar a un empleado o un registro, usa Desactivar; podras reactivarlo despues.',
);

section(16, 'Glosario y recomendaciones', 'Glosario y recomendaciones');
h2('Glosario de terminos');
bullets([
  'Empleado: persona registrada en el sistema para controlar su asistencia.',
  'Llamado: empleado asignado a un horario para cubrirlo.',
  'Horario: conjunto de horas, tolerancia y fechas en las que aplica un turno.',
  'Tolerancia: margen de minutos antes de que una entrada cuente como retardo.',
  'Gafete: credencial con el codigo QR que identifica al empleado.',
  'Checada: registro de entrada, salida o comida realizado en el kiosko.',
  'Kiosko: equipo autorizado para leer los gafetes y registrar asistencias.',
  'Retardo: entrada registrada despues del margen permitido.',
]);
h2('Recomendaciones para el dia a dia');
bullets([
  'Manten actualizados los datos de los empleados y sus puestos.',
  'Revisa los horarios y llamados antes de comenzar la semana.',
  'Confirma que cada empleado tenga su gafete vigente y bien impreso.',
  'Consulta las asistencias del dia y da seguimiento a los retardos.',
  'Usa Desactivar en lugar de Eliminar permanentemente cuando sea posible.',
  'Cierra tu sesion al terminar, sobre todo en equipos compartidos.',
  'Antes de pedir apoyo, anota el mensaje que muestra la pantalla y el nombre del empleado o registro relacionado.',
]);
note(
  'Soporte',
  'Si una pantalla no responde o aparece un mensaje que no comprendes, contacta al administrador del sistema. No intentes repetir una accion varias veces sin revisar el resultado.',
  'purple',
);

/* ------------------------------------------------------------------ */
/* Indice, encabezados y archivo final                                */
/* ------------------------------------------------------------------ */

drawToc();
drawHeaderFooter();

doc.setProperties({
  title: 'Manual de Usuario - Changing',
  subject: 'Guia de uso del sistema de control de asistencias',
  author: 'Changing by Lighting',
  keywords: 'manual, usuario, empleados, horarios, llamados, asistencias, gafetes QR',
  creator: 'Changing',
});

const bytes = doc.output('arraybuffer');
fs.writeFileSync(OUTPUT, Buffer.from(bytes));
console.log(`Manual generado: ${OUTPUT}`);
console.log(`Páginas: ${doc.getNumberOfPages()}`);
console.log(`Tamaño: ${(fs.statSync(OUTPUT).size / 1024 / 1024).toFixed(2)} MB`);
