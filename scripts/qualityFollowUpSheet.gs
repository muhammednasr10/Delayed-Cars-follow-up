/**
 * نشر من شيت المتابعة:
 * Extensions → Apps Script → الصق هذا الملف → Deploy → Web app
 * Execute as: Me
 * Who has access: Anyone
 * انسخ رابط /exec إلى QUALITY_SHEET_WEBAPP_URL
 */
var WRITABLE = [
  'model',
  'problem / defect',
  'root cause',
  'inspection stations',
  'quality inspection quantity target',
  'corrective action start',
  'target closure date',
  'actual closure date',
  'action count (manual)',
  'previous action date',
  'status override (optional)'
]

function doGet() {
  return json_({ ok: true })
}

function doPost(e) {
  var lock = LockService.getScriptLock()
  lock.waitLock(15000)
  try {
    var body = JSON.parse(e.postData.contents)
    var sheet = SpreadsheetApp.getActive().getSheetByName('Follow Up')
    if (!sheet) throw new Error('Follow Up sheet is missing')
    var row = findCaseRow_(sheet, String(body.caseId || '').trim())
    if (!row) throw new Error('الحالة غير موجودة في الشيت')
    if (body.action === 'delete') {
      clearWritable_(sheet, row)
    } else if (body.action === 'update') {
      writeFields_(sheet, row, body.fields || {})
    } else {
      throw new Error('إجراء غير معروف')
    }
    SpreadsheetApp.flush()
    return json_({ ok: true })
  } catch (error) {
    return json_({ ok: false, error: String(error.message || error) })
  } finally {
    lock.releaseLock()
  }
}

function findCaseRow_(sheet, caseId) {
  var headers = headerNames_(sheet)
  var caseCol = headers['case id']
  if (!caseCol || !caseId) return 0
  var last = sheet.getLastRow()
  if (last < 2) return 0
  var values = sheet.getRange(2, caseCol, last - 1, 1).getValues()
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === caseId) return i + 2
  }
  return 0
}

function writeFields_(sheet, row, fields) {
  var headers = headerNames_(sheet)
  Object.keys(fields).forEach(function (name) {
    var column = headers[String(name).toLowerCase()]
    if (!column) return
    sheet.getRange(row, column).setValue(fields[name])
  })
}

function clearWritable_(sheet, row) {
  var headers = headerNames_(sheet)
  WRITABLE.forEach(function (name) {
    var column = headers[name]
    if (column) sheet.getRange(row, column).clearContent()
  })
}

function headerNames_(sheet) {
  var width = sheet.getLastColumn()
  var cells = sheet.getRange(1, 1, 1, width).getValues()[0]
  var names = {}
  for (var i = 0; i < cells.length; i++) {
    var first = String(cells[i]).split('\n')[0].trim().toLowerCase()
    if (first) names[first] = i + 1
  }
  return names
}

function json_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON)
}
