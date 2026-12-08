/**
 * Semester 1 Review Lab: progress collector + teacher dashboard.
 * Lives in a Google Sheet (Extensions > Apps Script). Deploy as a web app:
 *   Execute as: Me    Who has access: Anyone
 * Students' pages POST progress here. Opening the /exec URL shows the dashboard,
 * but only to the account that owns this script; everyone else gets "Not authorized".
 */

var SHEET = 'Progress';
// Only needed when the script is a standalone project (not opened from the Sheet's Extensions menu):
// paste the Sheet's ID (the long code in its address, between /d/ and /edit).
var SHEET_ID = '';
var HEAD = ['Student ID', 'Name', 'First seen', 'Last active', 'Slides visited', 'Slides total', 'Last slide',
            'Cards known', 'Cards total', 'Quiz best', 'Quiz last', 'Quiz total', 'Quiz attempts',
            'U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8', 'U9', 'U10', 'Detail (JSON)'];

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName(SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHEET);
    sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return out_('bad json'); }
  if (!d || !/^s[a-z0-9]{6,30}$/.test(String(d.sid || ''))) return out_('bad id');
  var name = String(d.name || '').replace(/[<>]/g, '').trim().slice(0, 60);
  if (!name) return out_('no name');

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sh = sheet_();
    var conf = d.conf || {};
    var q = d.quiz || {};
    var detail = JSON.stringify({ slides: d.slides || [], acts: d.acts || {}, conn: d.conn || null, lastSlideTitle: d.lastSlideTitle || '' });
    if (detail.length > 45000) detail = detail.slice(0, 45000);
    var row = [d.sid, name, new Date(Number(d.first) || Date.now()), new Date(),
               (d.slides || []).length, Number(d.slidesTotal) || '', String(d.lastSlide || ''),
               Number(d.known) || 0, Number(d.fcTotal) || '',
               q.best == null ? '' : q.best, q.last == null ? '' : q.last, q.total || '', q.attempts || 0];
    for (var u = 1; u <= 10; u++) row.push(Number(conf[u]) || '');
    row.push(detail);

    var ids = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues() : [];
    var at = -1;
    for (var i = 0; i < ids.length; i++) if (ids[i][0] === d.sid) { at = i + 2; break; }
    if (at > 0) {
      row[2] = sh.getRange(at, 3).getValue() || row[2]; // keep first-seen
      sh.getRange(at, 1, 1, row.length).setValues([row]);
    } else {
      sh.appendRow(row);
    }
  } finally {
    lock.releaseLock();
  }
  return out_('ok');
}

function out_(s) { return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.TEXT); }

function isOwner_() {
  var me = Session.getActiveUser().getEmail();
  return !!me && me === Session.getEffectiveUser().getEmail();
}

function doGet() {
  if (!isOwner_()) {
    return HtmlService.createHtmlOutput('<p style="font-family:sans-serif">Not authorized.</p>');
  }
  return HtmlService.createTemplateFromFile('Dashboard').evaluate()
    .setTitle('Semester 1 Review: Student Progress')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Called from the dashboard page. */
function getProgress() {
  if (!isOwner_()) throw new Error('Not authorized');
  var sh = sheet_();
  if (sh.getLastRow() < 2) return [];
  var rows = sh.getRange(2, 1, sh.getLastRow() - 1, HEAD.length).getValues();
  return rows.map(function (r) {
    var detail = {};
    try { detail = JSON.parse(r[23] || '{}'); } catch (e) {}
    return {
      sid: r[0], name: r[1],
      first: r[2] instanceof Date ? r[2].getTime() : null,
      last: r[3] instanceof Date ? r[3].getTime() : null,
      slides: r[4], slidesTotal: r[5], lastSlide: r[6],
      known: r[7], fcTotal: r[8],
      quizBest: r[9], quizLast: r[10], quizTotal: r[11], quizAttempts: r[12],
      conf: r.slice(13, 23),
      detail: detail
    };
  });
}

/** Removes one student's row (dashboard "Remove" button, for test entries or duplicates). */
function removeStudent(sid) {
  if (!isOwner_()) throw new Error('Not authorized');
  var sh = sheet_();
  var ids = sh.getRange(2, 1, Math.max(1, sh.getLastRow() - 1), 1).getValues();
  for (var i = 0; i < ids.length; i++) if (ids[i][0] === sid) { sh.deleteRow(i + 2); return true; }
  return false;
}
