/* =====================================================================
 * Genera el Manual de usuario (Word) de la Plataforma Atlas Ocoro · Southwinds.
 *   node herramientas/manual/generar-manual.cjs <carpeta-de-capturas> <salida.docx>
 * Las capturas las produce herramientas/manual/capturar-flujos.mjs (plataforma corriendo en
 * http://localhost:3100 con la semilla de demostración).
 * Requiere el paquete npm «docx».
 * ===================================================================== */
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, ShadingType,
  BorderStyle, AlignmentType, HeadingLevel, VerticalAlign, PageBreak, Header, Footer, PageNumber,
  TableOfContents, LevelFormat, TableLayoutType
} = require('docx');

const [CAP, SALIDA] = process.argv.slice(2);
const LOGO = path.join(__dirname, '..', '..', 'frontend', 'assets', 'img', 'logo-southwinds.png');

// ---------- Línea gráfica Southwinds ----------
const NAVY = '002E6D', NAVY2 = '3C6799', GOLD = 'D69929', GOLDINK = '9C6A12', ORANGE = 'E8851A',
  INK = '14213A', MUTED = '566178', LINE = 'DDD8CC', SAND = 'F5F3EE', NAVY100 = 'E6ECF4', OKBG = 'E3F1E8', OK = '2E7D4F', WARNBG = 'FDF3E2';
const ANCHO = 9640; // ancho útil en DXA (Carta, márgenes 0,9")
const SANS = 'Arial', SERIF = 'Georgia';

const t = (text, o = {}) => new TextRun({ text, font: SANS, ...o });
const p = (runs, o = {}) => new Paragraph({ children: Array.isArray(runs) ? runs : [typeof runs === 'string' ? t(runs) : runs], spacing: { after: 120, line: 290 }, ...o });
const sinBorde = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const bordes = (c = LINE, s = 4) => ({ top: { style: BorderStyle.SINGLE, size: s, color: c }, bottom: { style: BorderStyle.SINGLE, size: s, color: c }, left: { style: BorderStyle.SINGLE, size: s, color: c }, right: { style: BorderStyle.SINGLE, size: s, color: c } });
const ninguno = { top: sinBorde, bottom: sinBorde, left: sinBorde, right: sinBorde };
const celda = (children, ancho, o = {}) => new TableCell({ children, width: { size: ancho, type: WidthType.DXA }, margins: { top: 90, bottom: 90, left: 140, right: 140 }, verticalAlign: VerticalAlign.CENTER, ...o });
const sombra = fill => ({ type: ShadingType.CLEAR, color: 'auto', fill });
const tabla = (anchos, filas, o = {}) => new Table({ width: { size: anchos.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: anchos, layout: TableLayoutType.FIXED, rows: filas, ...o });
const H1 = txt => new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [new TextRun({ text: txt })] });
const H2 = txt => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: txt })] });
const H3 = txt => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text: txt })] });
const espacio = (n = 120) => new Paragraph({ children: [], spacing: { after: n } });

let nFig = 0;
// Captura de pantalla con su leyenda (escritorio 1280×800 o teléfono 390×844)
function figura(id, leyenda, telefono = false) {
  const f = path.join(CAP, id + '.jpg');
  if (!fs.existsSync(f)) throw new Error('Falta la captura ' + id);
  nFig++;
  const [w, h] = telefono ? [250, 541] : [560, 350];
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 60 }, keepNext: true,
      children: [new ImageRun({ type: 'jpg', data: fs.readFileSync(f), transformation: { width: w, height: h },
        altText: { title: leyenda, description: leyenda, name: id } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 220 },
      children: [t(`Figura ${nFig}. `, { bold: true, size: 17, color: NAVY }), t(leyenda, { italics: true, size: 17, color: MUTED })] })
  ];
}
// Varias capturas de teléfono lado a lado
function figurasTelefono(items) {
  const ancho = Math.floor(ANCHO / items.length);
  const filas = [new TableRow({ children: items.map(([id]) => celda([new Paragraph({ alignment: AlignmentType.CENTER,
    children: [new ImageRun({ type: 'jpg', data: fs.readFileSync(path.join(CAP, id + '.jpg')), transformation: { width: 190, height: 411 } })] })], ancho, { borders: ninguno })) }),
  new TableRow({ children: items.map(([, ley]) => { nFig++; return celda([new Paragraph({ alignment: AlignmentType.CENTER,
    children: [t(`Figura ${nFig}. `, { bold: true, size: 17, color: NAVY }), t(ley, { italics: true, size: 17, color: MUTED })] })], ancho, { borders: ninguno }); }) })];
  return [tabla(items.map(() => ancho), filas, { borders: { ...ninguno, insideHorizontal: sinBorde, insideVertical: sinBorde } }), espacio(200)];
}

// Diagrama de flujo: cuadros conectados con flechas; el último es el resultado
function flujo(nodos) {
  const FL = 380, n = nodos.length, caja = Math.floor((ANCHO - FL * (n - 1)) / n);
  const anchos = []; const celdas = [];
  nodos.forEach((txt, i) => {
    const fin = i === n - 1;
    anchos.push(caja);
    celdas.push(celda([
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: [t(fin ? 'RESULTADO' : `PASO ${i + 1}`, { bold: true, size: 14, color: fin ? OK : GOLDINK })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 }, children: [t(txt, { bold: true, size: 17, color: fin ? OK : NAVY })] })
    ], caja, { shading: sombra(fin ? OKBG : NAVY100), borders: bordes(fin ? OK : NAVY, 8) }));
    if (!fin) { anchos.push(FL); celdas.push(celda([new Paragraph({ alignment: AlignmentType.CENTER, children: [t('→', { bold: true, size: 30, color: ORANGE })] })], FL, { borders: ninguno, margins: { left: 0, right: 0, top: 0, bottom: 0 } })); }
  });
  return [
    new Paragraph({ keepNext: true, spacing: { before: 160, after: 80 }, children: [t('Flujo del proceso', { bold: true, size: 18, color: GOLDINK })] }),
    tabla(anchos, [new TableRow({ cantSplit: true, children: celdas })], { borders: { ...ninguno, insideHorizontal: sinBorde, insideVertical: sinBorde } }),
    espacio(160)
  ];
}

// Pasos numerados (el número coincide con el recuadro naranja de la captura)
function pasos(lista, etiqueta) {
  const filas = lista.map(([n, accion, detalle]) => new TableRow({ cantSplit: true, children: [
    celda([new Paragraph({ alignment: AlignmentType.CENTER, children: [t(String(n), { bold: true, size: 26, color: 'FFFFFF' })] })], 620, { shading: sombra(ORANGE), borders: bordes('FFFFFF', 8) }),
    celda([new Paragraph({ spacing: { after: detalle ? 40 : 0 }, children: [t(accion, { bold: true, size: 20, color: INK })] }),
      ...(detalle ? [new Paragraph({ spacing: { after: 0 }, children: [t(detalle, { size: 19, color: MUTED })] })] : [])],
      ANCHO - 620, { shading: sombra('FFFFFF'), borders: { ...bordes(LINE, 4), left: sinBorde } })
  ] }));
  return [
    ...(etiqueta ? [new Paragraph({ keepNext: true, spacing: { before: 100, after: 80 }, children: [t(etiqueta, { bold: true, size: 18, color: GOLDINK })] })] : []),
    tabla([620, ANCHO - 620], filas), espacio(60)
  ];
}

// Ficha del proceso: quién, dónde, resultado
function ficha(quien, donde, resultado) {
  const fila = (k, v) => new TableRow({ children: [
    celda([p([t(k, { bold: true, size: 18, color: NAVY })], { spacing: { after: 0 } })], 1900, { shading: sombra(NAVY100), borders: bordes(LINE) }),
    celda([p([t(v, { size: 19 })], { spacing: { after: 0 } })], ANCHO - 1900, { borders: bordes(LINE) })] });
  return [tabla([1900, ANCHO - 1900], [fila('Quién lo hace', quien), fila('Dónde', donde), fila('Resultado', resultado)]), espacio(80)];
}

// Recuadro de nota (consejo, importante)
function nota(tipo, texto) {
  const c = { Importante: [WARNBG, ORANGE], Consejo: [NAVY100, NAVY], Seguridad: [OKBG, OK] }[tipo] || [NAVY100, NAVY];
  return [tabla([ANCHO], [new TableRow({ cantSplit: true, children: [celda([p([t(tipo + '. ', { bold: true, color: c[1], size: 19 }), t(texto, { size: 19 })], { spacing: { after: 0 } })], ANCHO,
    { shading: sombra(c[0]), borders: { top: sinBorde, bottom: sinBorde, right: sinBorde, left: { style: BorderStyle.SINGLE, size: 24, color: c[1] } } })] })]), espacio(160)];
}

// Tabla de datos simple
function tablaDatos(cab, filas, anchos) {
  const fc = (txt, i, head) => celda([p([t(txt, head ? { bold: true, size: 17, color: 'FFFFFF' } : { size: 18 })], { spacing: { after: 0 } })], anchos[i],
    { shading: sombra(head ? NAVY : 'FFFFFF'), borders: bordes(LINE) });
  return [tabla(anchos, [new TableRow({ tableHeader: true, children: cab.map((c, i) => fc(c, i, true)) }), ...filas.map(f => new TableRow({ cantSplit: true, children: f.map((c, i) => fc(c, i)) }))]), espacio(200)];
}

// ===================================================================== CONTENIDO
const C = [];
const add = (...xs) => xs.flat().forEach(x => C.push(x));

// ---------- Portada ----------
add(
  new Paragraph({ spacing: { before: 1400, after: 600 }, children: [new ImageRun({ type: 'png', data: fs.readFileSync(LOGO), transformation: { width: 420, height: 85 }, altText: { title: 'Southwinds', description: 'Logotipo Southwinds', name: 'logo' } })] }),
  new Paragraph({ spacing: { after: 120 }, children: [t('PLATAFORMA ATLAS OCORO', { bold: true, size: 22, color: GOLDINK, characterSpacing: 40 })] }),
  new Paragraph({ spacing: { after: 240 }, children: [new TextRun({ text: 'Manual de usuario', font: SERIF, size: 84, color: NAVY })] }),
  new Paragraph({ spacing: { after: 600 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: GOLD, space: 12 } },
    children: [t('Southwinds Integrated Development · Southwinds, Verobel y BENEHOR · Sarteneja, Corozal, Belice', { size: 22, color: INK })] }),
  p([t('Guía paso a paso por clase de uso: acceso común, Administrador general, Administrador operativo, Consultor técnico, Inversor · banco y Propietario.', { size: 22, color: MUTED })], { spacing: { after: 1600 } }),
  ...tablaDatos(['Documento', 'Versión', 'Fecha', 'Plataforma'], [['Manual de usuario', '1.0', '21 de diciembre de 2026', 'Atlas Ocoro · Southwinds 1.0']], [3000, 1400, 2600, 2640]),
  p([t('OCORO Software S.R.L. · Estructuración técnica ARQPLAN Internacional', { size: 18, color: MUTED })])
);

// ---------- Índice ----------
add(new Paragraph({ pageBreakBefore: true, spacing: { after: 240 }, children: [new TextRun({ text: 'Contenido', font: SERIF, size: 44, color: NAVY })] }),
  new TableOfContents('Contenido', { hyperlink: true, headingStyleRange: '1-2' }));

// ---------- 1. Introducción ----------
add(H1('1. Cómo usar este manual'),
  p('Este manual explica, paso a paso, cómo usar la Plataforma Atlas Ocoro en el desarrollo integrado Southwinds. Está organizado por clases de uso: cada clase reúne los procesos que realiza un perfil de usuario. Empiece por la Clase A, común a todos, y luego vaya a la clase de su perfil.'),
  H2('1.1 Cómo leer cada proceso'),
  p('Cada proceso tiene siempre las mismas cuatro partes:'),
  ...tablaDatos(['Parte', 'Qué muestra'], [
    ['Ficha del proceso', 'Quién lo hace, en qué módulo está y qué se obtiene al terminar.'],
    ['Flujo del proceso', 'Cuadros conectados con flechas que resumen el recorrido de principio a fin. El cuadro verde es el resultado.'],
    ['Pasos numerados', 'Instrucciones en orden. Cada número coincide con el recuadro naranja numerado de la captura.'],
    ['Capturas reales', 'Pantallas tomadas de la plataforma. El recuadro naranja marca el botón o campo que se usa en ese paso.']
  ], [2400, 7240]),
  ...flujo(['Lea la ficha', 'Siga el flujo', 'Ejecute los pasos', 'Compare con la captura', 'Proceso terminado']),
  H2('1.2 Requisitos'),
  ...tablaDatos(['Elemento', 'Requisito'], [
    ['Equipo', 'Computadora, tableta o teléfono. La plataforma se adapta al tamaño de la pantalla.'],
    ['Navegador', 'Chrome, Edge, Safari o Firefox en una versión actual.'],
    ['Conexión', 'Internet activa durante el uso.'],
    ['Cuenta', 'Correo y contraseña entregados por el Administrador general.']
  ], [2400, 7240]),
  ...nota('Consejo', 'En el teléfono puede instalar la plataforma como aplicación: en Chrome o Safari elija «Agregar a pantalla de inicio».'),
  H2('1.3 Datos de las capturas'),
  p('Las capturas se tomaron en el modo demostración, con datos ficticios del desarrollo comercial Paraíso Escondido. Al 29-09-2026 Southwinds está en preinversión: el avance de obra, las ventas y la operación que se ven son ilustrativos. En su plataforma verá los datos reales de su proyecto.')
);

// ---------- 2. Clases de uso ----------
add(H1('2. Clases de uso y perfiles'),
  p('La plataforma tiene cinco perfiles. Cada perfil ve solo los módulos que necesita y en cada módulo puede editar o solo consultar. El Administrador general asigna el perfil a cada usuario.'),
  ...tablaDatos(['Clase', 'Perfil', 'Para qué usa la plataforma', 'Capítulo'], [
    ['A', 'Todos los perfiles', 'Ingresar, moverse por la plataforma, cambiar su contraseña, usarla en el teléfono y salir.', '3'],
    ['B', 'Administrador general', 'Todo el sistema: usuarios y permisos, comercialización, alquileres, contabilidad, imágenes, obra, finanzas y servicios.', '4'],
    ['C', 'Administrador operativo', 'Seguimiento de obra, POA 2027, servicios urbanos, MRV y respaldos climáticos. Comercial solo en consulta.', '5'],
    ['D', 'Consultor técnico', 'Análisis urbano–construcción y verificación de parámetros. Visor GEOHABITAT y Data Room en consulta.', '6'],
    ['E', 'Inversor · banco', 'Consulta de avance, finanzas, POA y preparación climática. Todo en solo lectura.', '7'],
    ['F', 'Propietario', 'Su unidad, estado de cuenta y pagos, consumos, alquiler y servicios.', '8']
  ], [800, 2100, 5740, 1000]),
  H2('2.1 Módulos por perfil'),
  p('E = ve y modifica · L = solo consulta (verá la franja «Solo lectura») · — = el módulo no aparece en su menú.'),
  ...tablaDatos(['Módulo', 'Adm. general', 'Adm. operativo', 'Consultor técnico', 'Inversor', 'Propietario'], [
    ['Portal de módulos', 'E', 'E', 'E', 'L', 'E'], ['Resumen', 'E', 'E', '—', 'L', '—'], ['Imágenes del sistema', 'E', '—', '—', '—', '—'],
    ['Usuarios y permisos', 'E', '—', '—', '—', '—'], ['Comercialización', 'E', 'L', '—', '—', '—'], ['Alquileres vacacionales', 'E', 'L', '—', '—', '—'],
    ['Visor de avance GEOHABITAT', 'E', 'E', 'L', 'L', '—'], ['Obras y unidades', 'E', 'E', '—', '—', '—'], ['Gestión de obras GEOHABITAD', 'E', 'E', '—', '—', '—'],
    ['Data Room', 'E', 'E', 'L', '—', '—'], ['Análisis urbano–construcción', 'E', 'E', 'E', '—', '—'], ['POA 2027 · Presupuesto', 'E', 'E', '—', 'L', '—'],
    ['Administración financiera', 'E', '—', '—', 'L', '—'], ['Contabilidad', 'E', '—', '—', '—', '—'], ['Energía solar', 'E', 'E', '—', '—', '—'],
    ['Agua y desalinización', 'E', 'E', '—', '—', '—'], ['MRV de carbono', 'E', 'E', '—', '—', '—'], ['Finanzas climáticas y agua', 'E', 'E', '—', 'L', '—'],
    ['Mi unidad · Estado de cuenta · Mis consumos · Mi alquiler · Servicios', '—', '—', '—', '—', 'E']
  ], [3040, 1320, 1320, 1320, 1320, 1320]),
  ...nota('Importante', 'Si necesita un módulo que no aparece en su menú, pídalo al Administrador general: el acceso depende del perfil asignado, no de la computadora que use.')
);

// ---------- 3. Clase A ----------
add(H1('3. Clase A · Uso común (todos los perfiles)'),
  H2('A1. Ingresar a la plataforma'),
  ...ficha('Cualquier usuario con cuenta.', 'Pantalla de acceso (dirección de la plataforma en el navegador).', 'Entra a su Portal de módulos, con el menú de su perfil.'),
  ...flujo(['Abrir la dirección', 'Escribir correo', 'Escribir contraseña', 'Pulsar Ingresar', 'Portal de su perfil']),
  ...pasos([[1, 'Abra la plataforma en el navegador.', 'En modo demostración verá tarjetas de perfil: al elegir una se completan las credenciales de prueba. En producción solo verá el formulario de acceso.']]),
  ...figura('a01-1', 'Pantalla de acceso con las tarjetas de perfil (modo demostración).'),
  ...pasos([[2, 'Escriba su correo electrónico.', 'El mismo correo que le registró el administrador.'], [3, 'Escriba su contraseña.', 'Distingue mayúsculas de minúsculas.'], [4, 'Pulse «Ingresar».', 'Si los datos son correctos, entra a su Portal de módulos.']]),
  ...figura('a01-2', 'Correo, contraseña y botón Ingresar.'),
  ...nota('Seguridad', 'Tras 5 intentos fallidos la cuenta se bloquea 15 minutos. La sesión dura 8 horas y se cierra al cerrar la pestaña del navegador.'),

  H2('A2. Conocer la pantalla y moverse por los módulos'),
  ...ficha('Cualquier usuario.', 'Todas las pantallas.', 'Sabe dónde está cada cosa y cómo llegar a cada módulo.'),
  ...flujo(['Menú lateral o tarjeta', 'Elegir contexto', 'Buscar', 'Módulo abierto']),
  ...pasos([[1, 'Menú lateral.', 'Lista los módulos de su perfil, agrupados. Pulse uno para abrirlo; el que está abierto se marca con una línea dorada.'],
    [2, 'Barra superior.', 'Desarrollo comercial y distrito activos, búsqueda global, su avatar (Mi cuenta), el botón Claro/Oscuro y Salir.'],
    [3, 'Encabezado del Portal.', 'Saludo, perfil y cifras del programa. Debajo, las alertas que requieren seguimiento.']], 'Partes de la pantalla'),
  ...figura('a01-3', 'Partes de la pantalla principal.'),
  ...pasos([[1, 'Pulse una tarjeta del Portal para abrir su módulo.', 'Cada tarjeta muestra un indicador clave y si el módulo tiene alertas o está al día.']]),
  ...figura('a02-1', 'Tarjetas de módulos del Portal.'),
  ...pasos([[1, 'Desarrollo comercial.', 'Los administradores eligen aquí el desarrollo con el que trabajan (por ejemplo, Paraíso Escondido).'],
    [2, 'Distrito.', 'Filtra el visor, la gestión de obras, el análisis urbano, los respaldos y el Data Room a un distrito (D1–D8 o Reserva Natural).'],
    [3, 'Ruta de navegación.', 'Muestra el grupo, el módulo y el distrito elegido.']], 'Contexto de trabajo'),
  ...figura('a02-2', 'Selector de desarrollo, selector de distrito y ruta de navegación.'),
  ...pasos([[1, 'Escriba en la búsqueda global.', 'Encuentra módulos, obras, lotes, distritos e indicadores. Pulse un resultado para ir directo a él.']], 'Búsqueda global'),
  ...figura('a02-3', 'Resultados de la búsqueda global para «hotel».'),

  H2('A3. Cambiar su contraseña (Mi cuenta)'),
  ...ficha('Cualquier usuario.', 'Avatar con sus iniciales, arriba a la derecha.', 'Contraseña nueva activa; sus otras sesiones abiertas se cierran.'),
  ...flujo(['Pulsar el avatar', 'Contraseña actual', 'Nueva y repetida', 'Guardar', 'Contraseña cambiada']),
  ...pasos([[1, 'Pulse su avatar (círculo con sus iniciales).', 'Se abre «Mi cuenta» con su correo, cargo y perfil.'],
    [2, 'Complete «Contraseña actual», «Nueva contraseña» y «Repita la nueva», y pulse «Guardar contraseña».', 'Mínimo 10 caracteres, combinando letras y números.']]),
  ...figura('a03-1', 'Ventana Mi cuenta con el formulario de cambio de contraseña.'),
  ...nota('Consejo', 'Cambie la contraseña inicial que le entregó el administrador la primera vez que ingrese.'),

  H2('A4. Modo claro u oscuro y salir'),
  ...ficha('Cualquier usuario.', 'Barra superior.', 'Pantalla en el modo elegido / sesión cerrada.'),
  ...pasos([[1, 'Pulse «Oscuro» o «Claro» para cambiar la apariencia.', 'La plataforma recuerda su elección en ese navegador.']]),
  ...figura('a04-1', 'Plataforma en modo oscuro; el botón cambia a «Claro».'),
  ...pasos([[1, 'Pulse «Salir» al terminar.', 'La sesión se cierra en el servidor y vuelve a la pantalla de acceso. Hágalo siempre en equipos compartidos.']]),
  ...figura('a04-2', 'Botón Salir.'),

  H2('A5. Usar la plataforma en el teléfono'),
  ...ficha('Cualquier usuario.', 'Navegador del teléfono o tableta.', 'La misma plataforma, adaptada a la pantalla pequeña.'),
  ...flujo(['Ingresar', 'Pulsar Menú', 'Elegir módulo', 'Módulo en pantalla']),
  ...pasos([[1, 'Pulse «Menú» (arriba a la derecha).', 'En el teléfono el menú lateral se pliega para dar espacio al contenido.'],
    [2, 'Elija el módulo.', 'El menú se cierra solo y se abre el módulo. Las ventanas de formularios se abren desde abajo.']]),
  ...figurasTelefono([['a05-1', 'Portal en el teléfono y botón Menú.'], ['a05-2', 'Menú desplegado.'], ['a05-3', 'Módulo POA abierto.']])
);

// ---------- 4. Clase B ----------
add(H1('4. Clase B · Administrador general'),
  p('El Administrador general ve y edita todos los módulos. Además de los procesos de las clases C, D y E, es el único que administra usuarios, comercialización, alquileres, contabilidad e imágenes.'),
  H2('B1. Crear un usuario'),
  ...ficha('Administrador general.', 'Menú › Dirección › Usuarios y permisos › pestaña Usuarios.', 'El usuario queda activo y puede ingresar con el correo y la contraseña inicial.'),
  ...flujo(['Nuevo usuario', 'Datos y perfil', 'Contraseña inicial', 'Crear usuario', 'Usuario activo']),
  ...pasos([[1, 'Pulse «Nuevo usuario».']]),
  ...figura('b01-1', 'Lista de usuarios y botón Nuevo usuario.'),
  ...pasos([[2, 'Complete nombre completo, correo electrónico y cargo.', 'El correo no puede repetirse.'],
    [3, 'Elija el perfil (rol).', 'Debajo aparece qué puede hacer ese perfil. Si elige «Propietario», indique además el desarrollo y la unidad.'],
    [4, 'Escriba la contraseña inicial.', 'Mínimo 10 caracteres, con letras y números. Las iniciales y el color del avatar son opcionales.'],
    [5, 'Pulse «Crear usuario».']]),
  ...figura('b01-2', 'Formulario de alta de usuario.'),
  ...pasos([[6, 'Verifique el nuevo usuario en la lista.', 'Aparece con estado «Activo». Entréguele el correo y la contraseña por un canal seguro.']]),
  ...figura('b01-3', 'Usuario creado en la lista.'),

  H2('B2. Editar, desactivar o reactivar un usuario'),
  ...ficha('Administrador general.', 'Usuarios y permisos › Usuarios › botones Editar / Desactivar.', 'Datos actualizados, o cuenta desactivada con sus sesiones cerradas.'),
  ...flujo(['Elegir usuario', 'Editar o Desactivar', 'Confirmar', 'Estado actualizado']),
  ...pasos([[1, 'Pulse «Editar» en la fila del usuario.', 'Puede cambiar datos, perfil, restablecer la contraseña (campo «Nueva contraseña»), desbloquear la cuenta o pulsar «Cerrar sus sesiones».']]),
  ...figura('b02-1', 'Edición de un usuario.'),
  ...pasos([[2, 'Para quitar el acceso, pulse «Desactivar» y confirme.', 'El usuario ya no puede ingresar y sus sesiones abiertas se cierran al instante.']]),
  ...figura('b02-2', 'Confirmación para desactivar.'),
  ...pasos([[3, 'Verifique el estado «Inactivo».', 'Para devolverle el acceso, pulse «Activar» en la misma fila.']]),
  ...figura('b02-3', 'Usuario inactivo en la lista.'),
  ...nota('Importante', 'Siempre debe quedar al menos un Administrador general activo, y nadie puede desactivarse ni cambiarse el perfil a sí mismo. Cambiar el perfil, el correo o la contraseña de un usuario cierra sus sesiones.'),

  H2('B3. Consultar roles, permisos y auditoría'),
  ...ficha('Administrador general.', 'Usuarios y permisos › pestañas Roles y permisos / Auditoría.', 'Ve qué puede hacer cada perfil y quién hizo cada acción.'),
  ...pasos([[1, 'Tarjetas de perfil.', 'Descripción, número de módulos y capacidades administrativas de cada perfil.'],
    [2, 'Matriz de módulos por perfil.', 'Edición, Lectura o sin acceso para cada módulo. Más abajo: permisos sobre los datos compartidos y capacidades.']], 'Pestaña Roles y permisos'),
  ...figura('b03-1', 'Roles y permisos.'),
  ...pasos([[1, 'Filtre por usuario, acción o entidad.'], [2, 'Revise los eventos.', 'Ingresos, ingresos fallidos, altas, cambios, salidas, archivos y movimientos, con fecha, usuario e IP.']], 'Pestaña Auditoría'),
  ...figura('b03-2', 'Registro de auditoría.'),

  H2('B4. Reservar o vender una unidad'),
  ...ficha('Administrador general.', 'Menú › Comercial › Comercialización › pestaña Plano de lotes.', 'La unidad cambia a «Reservado» (o «Vendido») y se registra el comprador.'),
  ...flujo(['Filtrar el plano', 'Elegir lote disponible', 'Reservar / Vender', 'Datos del comprador', 'Unidad reservada']),
  ...pasos([[1, 'Use los filtros de estado, tipo y precio.', 'Verde = disponible, dorado = reservado, azul = vendido, rojo = en mora.'], [2, 'Pulse un lote disponible en el plano.']]),
  ...figura('b04-1', 'Plano de lotes con filtros.'),
  ...pasos([[3, 'Revise la ficha de la unidad y pulse «Reservar» (o «Vender»).']]),
  ...figura('b04-2', 'Ficha de la unidad seleccionada.'),
  ...pasos([[4, 'Escriba el nombre del comprador, elija la modalidad (crédito o contado) y guarde.']]),
  ...figura('b04-3', 'Formulario de reserva.'),
  ...pasos([[5, 'Verifique el cambio de color del lote.'], [6, 'Lea el mensaje de confirmación.', 'Desde la ficha podrá después «Confirmar venta», «Registrar pago» o «Liberar» la unidad.']]),
  ...figura('b04-4', 'Lote reservado y mensaje de confirmación.'),

  H2('B5. Agendar una visita de un prospecto'),
  ...ficha('Administrador general.', 'Comercialización › pestaña Agenda de visitas.', 'La visita queda en la agenda y el prospecto recibe la confirmación.'),
  ...flujo(['Agendar visita', 'Datos del prospecto', 'Fecha, hora y vendedor', 'Visita agendada']),
  ...pasos([[1, 'Pulse «Agendar visita».', 'En la tabla puede cambiar el estado de cada visita: Agendada, Realizada, No asistió o Reservó.']]),
  ...figura('b05-1', 'Agenda de visitas.'),
  ...pasos([[2, 'Complete nombre del prospecto, correo, teléfono o WhatsApp, fecha, hora, unidad de interés y vendedor, y pulse «Agendar».']]),
  ...figura('b05-2', 'Formulario Agendar visita.'),
  ...pasos([[3, 'Lea la confirmación.', 'El prospecto recibe la confirmación por SMS y correo.']]),
  ...figura('b05-3', 'Visita agendada.'),

  H2('B6. Registrar una reserva de alquiler vacacional'),
  ...ficha('Administrador general.', 'Menú › Comercial › Alquileres vacacionales.', 'La reserva aparece en el calendario y las fechas se bloquean en los 6 canales.'),
  ...flujo(['Nueva reserva', 'Unidad, canal y huésped', 'Entrada y noches', 'Fechas bloqueadas']),
  ...pasos([[1, 'Pulse «Nueva reserva».', '«Sincronizar canales» envía disponibilidad y tarifas a los 6 canales de venta.']]),
  ...figura('b06-1', 'Calendario de ocupación y botón Nueva reserva.'),
  ...pasos([[2, 'Elija la unidad y el canal, escriba el huésped, el día de entrada y las noches, y confirme.']]),
  ...figura('b06-2', 'Formulario Nueva reserva.'),
  ...pasos([[3, 'Verifique el mensaje y la nueva reserva en el calendario.']]),
  ...figura('b06-3', 'Reserva confirmada.'),

  H2('B7. Registrar un pago en contabilidad'),
  ...ficha('Administrador general.', 'Menú › Finanzas › Contabilidad › Libro de cargos.', 'El cargo queda «Pagado» y se emite el recibo.'),
  ...flujo(['Filtrar cargos', 'Registrar pago', 'Medio de pago', 'Pago y recibo']),
  ...pasos([[1, 'Filtre por estado (por ejemplo, Pendiente) o concepto.'], [2, 'Pulse «Registrar pago» en el cargo.']]),
  ...figura('b07-1', 'Libro de cargos con filtros.'),
  ...pasos([[3, 'Elija el medio de pago (Wire, Zelle, Stripe, PayPal o Transferencia) y confirme.']]),
  ...figura('b07-2', 'Registrar pago.'),
  ...pasos([[4, 'Lea la confirmación.', 'La conciliación por medio de pago se actualiza.']]),
  ...figura('b07-3', 'Pago registrado y recibo emitido.'),

  H2('B8. Cargar las imágenes del sistema'),
  ...ficha('Administrador general.', 'Menú › Dirección › Imágenes del sistema.', 'Las fotos aparecen en la pantalla de acceso, el catálogo y las obras.'),
  ...pasos([[1, 'Elija el desarrollo.'], [2, 'Pulse «Subir» en el espacio que quiere llenar.', 'También puede cargar varias fotos a la vez desde el data room: se ubican solas por su nombre. Máximo 8 imágenes por espacio y 20 MB por archivo.']]),
  ...figura('b08-1', 'Imágenes del sistema.')
);

// ---------- 5. Clase C ----------
add(H1('5. Clase C · Administrador operativo'),
  p('El Administrador operativo gestiona la obra, el POA 2027, los servicios urbanos, el MRV y los respaldos climáticos. Comercialización y Alquileres los ve en consulta. El Administrador general también puede hacer todos estos procesos.'),
  H2('C1. Registrar una obra nueva'),
  ...ficha('Administrador operativo o general.', 'Menú › Seguimiento de obra › Gestión de obras GEOHABITAD › pestaña Registro de obras.', 'La obra queda registrada en la etapa Preinversión.'),
  ...flujo(['Nueva obra', 'Nombre, distrito y componente', 'Monto y modalidad', 'Registrar', 'Obra en Preinversión']),
  ...pasos([[1, 'Pulse «Nueva obra».', '«Exportar CSV» descarga el registro completo.']]),
  ...figura('c01-1', 'Registro de obras.'),
  ...pasos([[2, 'Complete nombre, distrito, componente, paquete, monto (US$ M) y modalidad, y pulse «Registrar».']]),
  ...figura('c01-2', 'Formulario Nueva obra.'),
  ...pasos([[3, 'Lea la confirmación.', 'Avance la obra por las etapas E01–E09 desde «Expedientes y etapas».']]),
  ...figura('c01-3', 'Obra registrada en Preinversión.'),
  ...nota('Importante', 'Una obra no puede pasar a ejecución sin póliza de cumplimiento, y quien carga un documento o evidencia no puede verificarlo: debe hacerlo otro usuario.'),

  H2('C2. Registrar un informe de avance de obra'),
  ...ficha('Administrador operativo o general.', 'Menú › Seguimiento de obra › Obras y unidades.', 'Avance físico y financiero actualizados.'),
  ...flujo(['Abrir la obra', 'Registrar informe', 'Avances y fecha', 'Avance actualizado']),
  ...pasos([[1, 'Pulse el nombre de la obra para desplegarla.']]),
  ...figura('c02-0', 'Listado de obras.'),
  ...pasos([[2, 'Pulse «Registrar informe de avance».', 'En la misma ficha marca los documentos por etapa y puede pasar la obra a la etapa siguiente.']]),
  ...figura('c02-1', 'Obra desplegada.'),
  ...pasos([[3, 'Escriba el avance físico (%), el avance financiero (%) y la fecha del informe, y guarde.']]),
  ...figura('c02-2', 'Informe de avance.'),
  ...pasos([[4, 'Lea la confirmación.']]),
  ...figura('c02-3', 'Informe registrado.'),

  H2('C3. Registrar un movimiento del POA 2027'),
  ...ficha('Administrador operativo o general.', 'Menú › POA 2027 · Presupuesto › pestaña Partidas y actividades.', 'El compromiso, gasto o pago queda en el libro de movimientos de la base compartida.'),
  ...flujo(['Buscar partida', 'Abrir Ficha', 'Tipo, monto y documento', 'Guardar', 'Movimiento registrado']),
  ...pasos([[1, 'Busque la partida por código o actividad, o filtre por capítulo, categoría, tramo o estado.'], [2, 'Pulse «Ficha» en la partida.']]),
  ...figura('c03-1', 'Partidas y actividades.'),
  ...pasos([[3, 'Elija el tipo: Compromiso, Gasto o Pago.'], [4, 'Escriba el monto en US$.', 'Revise también la fecha y el contrato (CTR-…).'],
    [5, 'Escriba el documento o referencia y pulse «Guardar».', '«Solo estado y avance» actualiza la actividad sin registrar dinero.']]),
  ...figura('c03-2', 'Ficha de la partida y formulario Registrar movimiento.'),
  ...pasos([[6, 'Lea la confirmación.']]),
  ...figura('c03-3', 'Movimiento registrado.'),
  ...pasos([[7, 'Revise el libro en la pestaña «Movimientos».']]),
  ...figura('c03-4', 'Libro de movimientos.'),
  ...nota('Importante', 'El compromiso no puede superar el presupuesto de la partida (se necesita una reformulación aprobada) y un pago no puede superar el gasto registrado. Si ocurre, la plataforma rechaza el movimiento y explica el motivo.'),

  H2('C4. Registrar el monitoreo MRV de carbono'),
  ...ficha('Administrador operativo o general.', 'Menú › Servicios urbanos › MRV de carbono.', 'El registro queda en la bitácora de monitoreo.'),
  ...flujo(['Nuevo registro', 'Fuente, fecha y evidencia', 'Guardar', 'Registro en bitácora']),
  ...pasos([[1, 'Pulse «Nuevo registro de monitoreo».', 'En la tabla puede ajustar dato, factor y etapa (Monitoreo, Reporte, Verificación) de cada fuente.']]),
  ...figura('c04-1', 'Registro MRV.'),
  ...pasos([[2, 'Elija la fuente, la fecha, la evidencia (lectura, pesaje, parcela o factura) y el responsable, y guarde.']]),
  ...figura('c04-2', 'Nuevo registro de monitoreo.'),
  ...pasos([[3, 'Lea la confirmación.']]),
  ...figura('c04-3', 'Registro guardado.'),

  H2('C5. Consultar el visor GEOHABITAT y el Data Room'),
  ...ficha('Administrador operativo o general (el Consultor técnico y el Inversor en consulta).', 'Menú › Seguimiento de obra.', 'Avance territorial, físico, financiero y documental por distrito.'),
  ...pasos([[1, 'Recorra las pestañas del visor.', 'Territorio, Obra y finanzas, Comercial y hotelería, y Datos y reportes (descarga CSV y respaldo JSON). Use el selector de distrito para enfocar uno.']]),
  ...figura('c05-1', 'Visor de avance GEOHABITAT.'),
  ...pasos([[1, 'Recorra las pestañas del Data Room.', 'Tablero, Matriz documental A0–A7 e Importar paquete (Validar y Aplicar a la plataforma).']]),
  ...figura('c05-2', 'Data Room.')
);

// ---------- 6. Clase D ----------
add(H1('6. Clase D · Consultor técnico'),
  p('El Consultor técnico trabaja en Análisis urbano–construcción y consulta el visor GEOHABITAT y el Data Room.'),
  H2('D1. Verificar un predio con la calculadora'),
  ...ficha('Consultor técnico (también los administradores).', 'Menú › Análisis urbano › Análisis urbano–construcción › pestaña Calculadora del predio.', 'Cumplimiento de FOS, FOT, alturas, permeabilidad y retiros frente a la norma.'),
  ...flujo(['Elegir uso', 'Datos del predio', 'Calcular', 'Verificación']),
  ...pasos([[1, 'Elija el uso del predio.', 'Hotelero, residencial, mixto, clínica, etc.'],
    [2, 'Escriba las dimensiones: lote, huella, superficie construida, niveles, entrepiso, permeable, separación, frente costero y retiro.', 'Los resultados se recalculan al escribir.'],
    [3, 'O pulse «Cargar caso» para ver un ejemplo completo.']]),
  ...figura('d01-1', 'Calculadora del predio.'),
  ...pasos([[4, 'Lea la tabla de verificación.', 'Cada parámetro muestra valor, límite y si cumple. Consulte la «Matriz normativa» para el detalle Belize/Southwinds.']]),
  ...figura('d01-2', 'Resultado de la verificación.'),
  H2('D2. Consultar módulos en solo lectura'),
  ...ficha('Consultor técnico e Inversor.', 'Módulos marcados como Lectura en su menú.', 'Consulta sin riesgo de modificar datos.'),
  ...pasos([[1, 'Identifique la franja «Solo lectura».', 'Los botones de edición aparecen atenuados y no responden.']]),
  ...figura('d02-1', 'Franja Solo lectura en el visor GEOHABITAT.')
);

// ---------- 7. Clase E ----------
add(H1('7. Clase E · Inversor · banco'),
  p('El perfil Inversor · banco consulta toda su información en solo lectura: Portal, Resumen, visor GEOHABITAT, POA 2027, Administración financiera y Finanzas climáticas y agua.'),
  H2('E1. Consultar el avance y exportar información'),
  ...ficha('Inversor · banco.', 'Su menú lateral.', 'Información de avance, financiera y climática; archivos CSV o JSON del POA.'),
  ...flujo(['Portal', 'Resumen', 'POA 2027', 'Exportar', 'Archivos descargados']),
  ...pasos([[1, 'Revise su menú: solo los módulos de consulta del perfil.']]),
  ...figura('e01-1', 'Portal del Inversor.'),
  ...pasos([[1, 'Franja «Solo lectura».'], [2, 'Indicadores del desarrollo.', 'Ventas, cartera, ocupación, energía, agua y alertas.']], 'Resumen'),
  ...figura('e01-2', 'Resumen del desarrollo.'),
  ...pasos([[1, 'Consulte el POA 2027.', 'Presupuesto, comprometido, gasto ejecutado y saldo, por capítulo, tramo y mes.']], 'POA 2027'),
  ...figura('e01-3', 'POA 2027 en solo lectura.'),
  ...pasos([[1, 'Partidas con ejecución (CSV).'], [2, 'Movimientos (CSV).'], [3, 'Base completa (JSON).', 'Los archivos se descargan al equipo para abrirlos en Excel u otra herramienta.']], 'Pestaña Exportar'),
  ...figura('e01-4', 'Exportar el POA.'),
  ...pasos([[1, 'Recorra las pestañas de Finanzas climáticas y agua.', 'Preparación, biblioteca de indicadores, gestión del agua, ventanas de financiamiento, MRV y evidencias.']]),
  ...figura('e01-5', 'Respaldos climáticos e hídricos.')
);

// ---------- 8. Clase F ----------
add(H1('8. Clase F · Propietario'),
  p('El propietario ve solo su unidad: ficha, plan de pagos, estado de cuenta, consumos, alquiler y servicios.'),
  H2('F1. Consultar su unidad'),
  ...ficha('Propietario.', 'Portal › Mi unidad.', 'Ficha de la unidad, plan de pagos e ingreso por alquiler.'),
  ...pasos([[1, 'Pulse una tarjeta del Portal.', 'Mi unidad, Estado de cuenta, Mis consumos, Mi alquiler y Servicios.']]),
  ...figura('f01-1', 'Portal del propietario.'),
  ...figura('f01-2', 'Mi unidad.'),

  H2('F2. Pagar cuotas y ver recibos'),
  ...ficha('Propietario.', 'Menú › Mi propiedad › Estado de cuenta.', 'Cuotas pagadas y recibo disponible en el estado de cuenta.'),
  ...flujo(['Marcar cuotas', 'Pagar seleccionadas', 'Medio de pago', 'Confirmar', 'Recibo emitido']),
  ...pasos([[1, 'Marque las cuotas pendientes a pagar.', 'Se pagan en orden: marque desde la siguiente pendiente.'], [2, 'Pulse «Pagar cuotas seleccionadas».', '«Ver monto para pagar todo el saldo» calcula la cancelación anticipada, sin intereses futuros.']]),
  ...figura('f02-1', 'Estado de cuenta con cuotas marcadas.'),
  ...pasos([[3, 'Elija el medio de pago (Zelle, Wire, Stripe o PayPal) y pulse «Confirmar pago».']]),
  ...figura('f02-2', 'Confirmación del pago.'),
  ...pasos([[4, 'Lea la confirmación.', 'Las cuotas pasan a «Pagado».']]),
  ...figura('f02-3', 'Pago recibido.'),
  ...pasos([[5, 'Pulse «Ver recibo» en una cuota pagada.', 'Muestra número de recibo, cuota, fecha, amortización, interés e impuesto.']]),
  ...figura('f02-4', 'Recibo de pago.'),

  H2('F3. Consultar consumos y alquiler'),
  ...ficha('Propietario.', 'Menú › Mis consumos / Mi alquiler.', 'Energía, agua y presión de su calle; ocupación y liquidación de su alquiler.'),
  ...figura('f03-1', 'Mis consumos: energía y agua diarias, presión de agua y consejos de ahorro.'),
  ...figura('f03-2', 'Mi alquiler: calendario de su unidad y liquidación por reserva.'),

  H2('F4. Solicitar un servicio para su casa'),
  ...ficha('Propietario.', 'Menú › Mi propiedad › Servicios.', 'La solicitud queda registrada y el cargo aparece en su estado de cuenta.'),
  ...flujo(['Elegir servicio', 'Cantidad y fecha', 'Confirmar', 'Cargo en estado de cuenta']),
  ...pasos([[1, 'Pulse «Solicitar» en el servicio.']]),
  ...figura('f04-1', 'Catálogo de servicios.'),
  ...pasos([[2, 'Indique días o meses y la fecha de inicio, revise el total y pulse «Confirmar solicitud».']]),
  ...figura('f04-2', 'Solicitud de servicio.'),
  ...pasos([[3, 'Lea la confirmación.']]),
  ...figura('f04-3', 'Solicitud registrada.')
);

// ---------- 9. Problemas frecuentes ----------
add(H1('9. Mensajes y solución de problemas'),
  ...tablaDatos(['Mensaje o situación', 'Qué significa', 'Qué hacer'], [
    ['«El correo o la contraseña no coinciden»', 'Datos de acceso incorrectos.', 'Revise mayúsculas y el correo. Si la olvidó, pida al administrador que la restablezca.'],
    ['«Demasiados intentos fallidos. Intente de nuevo en N minutos»', 'La cuenta se bloqueó tras 5 intentos.', 'Espere 15 minutos o pida al administrador que la desbloquee.'],
    ['«Demasiados intentos fallidos desde esta conexión»', 'Muchos errores desde la misma red.', 'Espere 15 minutos.'],
    ['«La cuenta está desactivada»', 'El administrador quitó el acceso.', 'Contacte al Administrador general.'],
    ['«La sesión expiró. Ingrese de nuevo»', 'Pasaron 8 horas o se cambió su contraseña o perfil.', 'Vuelva a ingresar.'],
    ['Franja «Solo lectura»', 'Su perfil solo consulta ese módulo.', 'Si necesita editar, pida el cambio de perfil.'],
    ['No veo un módulo', 'Su perfil no lo incluye.', 'Pida el acceso al Administrador general.'],
    ['«El compromiso supera el presupuesto de la partida»', 'Regla del POA.', 'Tramite una reformulación aprobada.'],
    ['«El pago supera el gasto ejecutado»', 'Regla del POA.', 'Registre primero el gasto.'],
    ['«Quien carga un documento no puede verificarlo»', 'Control de doble revisión.', 'Pida a otro usuario que verifique.']
  ], [3300, 2900, 3440]),
  H2('Glosario'),
  ...tablaDatos(['Término', 'Definición'], [
    ['Perfil (rol)', 'Conjunto de módulos y permisos asignado a un usuario.'],
    ['Solo lectura', 'Puede ver el módulo pero no modificarlo.'],
    ['Distrito', 'Zona del plan maestro: D1–D8 y Reserva Natural.'],
    ['Desarrollo comercial', 'Proyecto inmobiliario con unidades a la venta (por ejemplo, Paraíso Escondido).'],
    ['POA 2027', 'Plan Operativo Anual 2027: presupuesto por capítulo, partida y tramo.'],
    ['Compromiso / Gasto / Pago', 'Etapas de ejecución del presupuesto: dinero comprometido, gastado y efectivamente pagado.'],
    ['GEOHABITAT', 'Ciclo de seguimiento de obras con etapas E01–E09.'],
    ['Data Room', 'Repositorio técnico del plan maestro: documentos A0–A7 por distrito.'],
    ['MRV', 'Medición, reporte y verificación de reducción y captura de CO₂.'],
    ['Auditoría', 'Registro de quién hizo cada acción en la plataforma.']
  ], [2600, 7040])
);

// ===================================================================== DOCUMENTO
const doc = new Document({
  creator: 'OCORO Software S.R.L.', title: 'Manual de usuario · Plataforma Atlas Ocoro · Southwinds', description: 'Manual de usuario por clases de uso',
  features: { updateFields: true },
  styles: {
    default: {
      document: { run: { font: SANS, size: 20, color: INK }, paragraph: { spacing: { after: 120 } } },
      heading1: { run: { font: SERIF, size: 40, color: NAVY }, paragraph: { spacing: { before: 0, after: 240 }, keepNext: true,
        border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: GOLD, space: 6 } } } },
      heading2: { run: { font: SERIF, size: 30, color: NAVY }, paragraph: { spacing: { before: 360, after: 140 }, keepNext: true } },
      heading3: { run: { font: SANS, size: 22, bold: true, color: NAVY2 }, paragraph: { spacing: { before: 200, after: 100 }, keepNext: true } }
    },
    paragraphStyles: [
      { id: 'TOC1', name: 'toc 1', basedOn: 'Normal', next: 'Normal', run: { font: SANS, size: 20, bold: true, color: NAVY }, paragraph: { spacing: { before: 100, after: 20 } } },
      { id: 'TOC2', name: 'toc 2', basedOn: 'Normal', next: 'Normal', run: { font: SANS, size: 18, color: INK }, paragraph: { spacing: { before: 0, after: 0 }, indent: { left: 320 } } }
    ]
  },
  sections: [{
    properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1150, bottom: 1150, left: 1300, right: 1300, header: 500, footer: 500 } }, titlePage: true },
    headers: { default: new Header({ children: [new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: LINE, space: 4 } },
      children: [t('Plataforma Atlas Ocoro · Southwinds', { size: 16, color: NAVY, bold: true }), t('   ·   Manual de usuario', { size: 16, color: MUTED })] })] }), first: new Header({ children: [] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT,
      children: [t('Página ', { size: 16, color: MUTED }), new TextRun({ children: [PageNumber.CURRENT], font: SANS, size: 16, color: MUTED })] })] }), first: new Footer({ children: [] }) },
    children: C
  }]
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(SALIDA, b); console.log(`✔ ${SALIDA} · ${nFig} figuras · ${(b.length / 1048576).toFixed(1)} MB`); });
