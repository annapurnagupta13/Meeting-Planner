/**
 * Meeting Planner — two-way sync from Google Sheet back to the app.
 *
 * Setup (once):
 * 1. In your "Meeting Planner – Data" sheet: Extensions → Apps Script.
 * 2. Delete what's there, paste this whole file, and fill in APP_URL and SECRET below.
 * 3. Click Save, choose the "setup" function in the toolbar, click Run, and allow access.
 *
 * After that, when you edit these columns on the "Meetings" tab, the change is sent to the app:
 * Location, Agenda, My private note, My rating, My notes, Action items.
 * Other columns are written by the app and will be overwritten on its next update.
 */

const APP_URL = 'https://YOUR-SITE.vercel.app'; // your site address, no slash at the end
const SECRET = 'PASTE-YOUR-SHEET_WEBHOOK_SECRET-HERE'; // same value as in Vercel

const EDITABLE = ['Location', 'Agenda', 'My private note', 'My rating', 'My notes', 'Action items'];

function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('handleEdit').forSpreadsheet(SpreadsheetApp.getActive()).onEdit().create();
  SpreadsheetApp.getActive().toast('Two-way sync is on.', 'Meeting Planner');
}

function handleEdit(e) {
  if (!e || !e.range) return;
  var sheet = e.range.getSheet();
  if (sheet.getName() !== 'Meetings') return;
  var firstRow = Math.max(e.range.getRow(), 2);
  var lastRow = e.range.getLastRow();
  if (lastRow < 2) return;
  var lastCol = sheet.getLastColumn();
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var rows = sheet.getRange(firstRow, 1, lastRow - firstRow + 1, lastCol).getValues();
  var changes = [];
  for (var r = 0; r < rows.length; r++) {
    var id = String(rows[r][0] || '');
    if (!id) continue;
    for (var c = e.range.getColumn() - 1; c < e.range.getLastColumn(); c++) {
      var header = headers[c];
      if (EDITABLE.indexOf(header) === -1) continue;
      changes.push({ id: id, header: header, value: String(rows[r][c]) });
    }
  }
  if (!changes.length) return;
  var res = UrlFetchApp.fetch(APP_URL + '/api/sheet-webhook', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({ secret: SECRET, changes: changes }),
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() !== 200) {
    SpreadsheetApp.getActive().toast('Could not sync this edit to the app (' + res.getResponseCode() + ').', 'Meeting Planner');
  }
}
