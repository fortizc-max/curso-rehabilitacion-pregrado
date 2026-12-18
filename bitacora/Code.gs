/**
 * Bitácora del Curso de Electrodiagnóstico — Google Apps Script
 * ------------------------------------------------------------
 * Recibe los eventos que envía el sitio (assets/curso.js) y los anota en
 * la hoja «Eventos». La hoja «Residentes» tiene la lista de residentes y,
 * con fórmulas, el resumen de la actividad de cada uno.
 *
 * Instalación: ver bitacora/LEEME.md
 */

// Debe coincidir con window.CURSO.token en assets/config.html
const TOKEN = 'cambiar-esta-clave';

const COLS_EVENTOS = ['Recibido', 'Fecha (navegador)', 'Correo', 'Nombre', 'Tipo',
  'Capítulo', 'Página', 'Detalle', 'Valor', 'Total', 'Texto'];

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return salida('json inválido'); }
  if (d.token !== TOKEN) return salida('token');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    hoja_('Eventos').appendRow([
      new Date(),
      d.ts ? new Date(d.ts) : '',
      String(d.correo || '').toLowerCase(),
      d.nombre || '',
      d.tipo || '',
      d.capitulo || '',
      d.pagina || '',
      d.detalle || '',
      d.valor === undefined ? '' : d.valor,
      d.total === undefined ? '' : d.total,
      String(d.texto || '').slice(0, 5000)
    ]);
  } finally { lock.releaseLock(); }
  return salida('ok');
}

function doGet() { return salida('Bitácora del curso: activa'); }

function salida(t) { return ContentService.createTextOutput(t).setMimeType(ContentService.MimeType.TEXT); }

function hoja_(nombre) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(nombre) || ss.insertSheet(nombre);
}

/**
 * Ejecutar UNA vez desde el editor (menú ▶ Ejecutar → configurar).
 * Crea las hojas, los encabezados y las fórmulas del resumen.
 */
function configurar() {
  const ev = hoja_('Eventos');
  if (ev.getLastRow() === 0) {
    ev.appendRow(COLS_EVENTOS);
    ev.setFrozenRows(1);
    ev.getRange('1:1').setFontWeight('bold');
    ev.getRange('A:B').setNumberFormat('yyyy-mm-dd hh:mm');
  }

  // Residentes: A correo · B nombre · C universidad (los llena el docente)
  // OJO (2026-12-08): la hoja está en configuración regional es_ES y estas fórmulas
  // quedaron con «Formula parse error». Se reescribieron a mano con «;» como separador.
  // Si se vuelve a correr configurar(), revisar Residentes, Por capítulo, Evaluaciones y Respuestas.
  // D… columnas calculadas
  const re = hoja_('Residentes');
  re.clear();
  re.getRange(1, 1, 1, 11).setValues([[
    'Correo', 'Nombre', 'Universidad', 'Última actividad', 'Días sin entrar',
    'Minutos de lectura', 'Páginas visitadas', 'Cuestionarios terminados', 'Ejercicios enviados', 'PDF descargados', 'Evaluaciones entregadas'
  ]]);
  re.setFrozenRows(1);
  re.getRange('1:1').setFontWeight('bold');
  const f = (expr) => '=MAP(A2:A, LAMBDA(c, IF(c="", "", ' + expr + ')))';
  re.getRange('D2').setFormula(f('IFERROR(1/(1/MAXIFS(Eventos!A:A, Eventos!C:C, LOWER(c))), "nunca")'));
  re.getRange('E2').setFormula('=MAP(D2:D, A2:A, LAMBDA(u, c, IF(c="", "", IF(u="nunca", "—", INT(NOW()-u)))))');
  re.getRange('F2').setFormula(f('ROUND(SUMIFS(Eventos!I:I, Eventos!C:C, LOWER(c), Eventos!E:E, "tiempo")/60)'));
  re.getRange('G2').setFormula(f('COUNTIFS(Eventos!C:C, LOWER(c), Eventos!E:E, "visita")'));
  re.getRange('H2').setFormula(f('COUNTIFS(Eventos!C:C, LOWER(c), Eventos!E:E, "cuestionario")'));
  re.getRange('I2').setFormula(f('COUNTIFS(Eventos!C:C, LOWER(c), Eventos!E:E, "ejercicio")'));
  re.getRange('J2').setFormula(f('COUNTIFS(Eventos!C:C, LOWER(c), Eventos!E:E, "descarga")'));
  re.getRange('K2').setFormula(f('COUNTIFS(Eventos!C:C, LOWER(c), Eventos!E:E, "evaluacion")'));
  re.getRange('D:D').setNumberFormat('yyyy-mm-dd hh:mm');
  // Resaltar en rojo a quien lleva más de 7 días sin entrar
  const regla = SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied('=AND(ISNUMBER($E2), $E2>7)')
    .setBackground('#F8D7DC').setRanges([re.getRange('A2:K200')]).build();
  re.setConditionalFormatRules([regla]);

  // Mejor puntaje por residente y capítulo
  const pc = hoja_('Por capítulo');
  pc.clear();
  pc.getRange('A1').setFormula(
    '=IFERROR(QUERY(Eventos!A:K, "select C, max(I) where E = \'cuestionario\' group by C pivot F label C \'Correo\'", 1), "Sin cuestionarios todavía")');

  // Evaluaciones con tiempo: mejor puntaje e intentos por residente y capítulo
  const evs = hoja_('Evaluaciones');
  evs.clear();
  evs.getRange('A1').setFormula(
    '=IFERROR(QUERY(Eventos!A:K, "select C, max(I) where E = \'evaluacion\' group by C pivot F label C \'Correo\'", 1), "Sin evaluaciones todavía")');
  evs.getRange('A30').setFormula(
    '=IFERROR(QUERY(Eventos!A:K, "select A, D, C, F, I, J, K where E = \'evaluacion\' order by A desc label A \'Fecha\', D \'Nombre\', C \'Correo\', F \'Capítulo\', I \'Aciertos\', J \'De\', K \'Detalle\'", 1), "")');

  // Respuestas abiertas, la más reciente primero
  const rs = hoja_('Respuestas');
  rs.clear();
  rs.getRange('A1').setFormula(
    '=IFERROR(QUERY(Eventos!A:K, "select A, D, C, F, H, K where E = \'ejercicio\' order by A desc label A \'Fecha\', D \'Nombre\', C \'Correo\', F \'Capítulo\', H \'Ejercicio\', K \'Respuesta\'", 1), "Sin respuestas todavía")');
  rs.setColumnWidth(6, 600);
  rs.getRange('F:F').setWrap(true);

  SpreadsheetApp.getActiveSpreadsheet().setActiveSheet(re);
}

/**
 * Opcional: correo semanal con quién lleva más de 7 días sin actividad.
 * Activar en el editor: Activadores (⏰) → Añadir activador → resumenSemanal,
 * «Basado en tiempo», «Semanal», lunes 7–8 a. m.
 */
function resumenSemanal() {
  const re = hoja_('Residentes');
  const filas = re.getRange(2, 1, Math.max(re.getLastRow() - 1, 1), 10).getValues()
    .filter(r => r[0]);
  const inactivos = filas.filter(r => r[4] === '—' || (typeof r[4] === 'number' && r[4] > 7));
  const cuerpo = [
    'Residentes con más de 7 días sin actividad: ' + inactivos.length + ' de ' + filas.length, '',
    ...inactivos.map(r => '• ' + (r[1] || r[0]) + ' (' + (r[2] || '') + '): ' +
      (r[4] === '—' ? 'nunca ha entrado' : r[4] + ' días')),
    '', 'Hoja: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl()
  ].join('\n');
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Curso EDX — actividad de la semana', cuerpo);
}
