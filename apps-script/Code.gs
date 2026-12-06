/** @OnlyCurrentDoc */
// (the annotation above limits the script to the spreadsheet it belongs to: Google then asks for access to this one
// spreadsheet only, not to all of the account's spreadsheets)

// Google Apps Script for the dashboard SUS survey: stores the answers in this spreadsheet. Setup: apps-script/README.md.
//
//   POST { rid, answers: [10 numbers 1-5], sus, comment, submitted_at, sent_at, test, version, lang, screen } -> { ok: true }
//
// Sheets: "responses" (one row per respondent; a respondent who submits again replaces their row) and "summary"
// (formulas over "responses", leaving out test rows).

var COLS = ["rid", "submitted_at", "updated_at", "q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8", "q9", "q10",
  "sus", "comment", "test", "version", "lang", "screen"];

// Run once from the editor: creates the "responses" and "summary" sheets
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName("responses") || ss.insertSheet("responses");
  sh.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight("bold");
  sh.setFrozenRows(1);
  sh.getRange("O:O").setNumberFormat("@").setWrap(true);  // comment as plain text

  var sm = ss.getSheetByName("summary") || ss.insertSheet("summary");
  sm.clear();
  // SUS is column N, test is column P
  var real = 'FILTER(responses!N2:N, responses!N2:N<>"", responses!P2:P<>TRUE)';
  var rows = [
    ["Measure", "Value"],
    ["Responses", '=IFERROR(ROWS(' + real + '), 0)'],
    ["Mean SUS", '=IFERROR(AVERAGE(' + real + '), "")'],
    ["SD", '=IFERROR(STDEV(' + real + '), "")'],
    ["Median", '=IFERROR(MEDIAN(' + real + '), "")'],
    ["Min", '=IFERROR(MIN(' + real + '), "")'],
    ["Max", '=IFERROR(MAX(' + real + '), "")'],
    ["With comments", '=COUNTIFS(responses!O2:O, "?*", responses!P2:P, "<>TRUE")'],
    ["", ""],
    ["Benchmark", "68 is the average SUS score across many studies (Sauro & Lewis)."],
  ];
  sm.getRange(1, 1, rows.length, 2).setValues(rows);
  sm.getRange(1, 1, 1, 2).setFontWeight("bold");
  sm.getRange("B3:B7").setNumberFormat("0.0");
  sm.setColumnWidth(1, 160);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() { return json({ ok: true }); }

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var d = JSON.parse(e.postData.contents);
    var rid = String(d.rid || "").slice(0, 40);
    if (!/^r[0-9a-f]{8,32}$/.test(rid)) return json({ ok: false, error: "bad rid" });
    var a = d.answers;
    if (!Array.isArray(a) || a.length !== 10 || !a.every(function (v) { return v === 1 || v === 2 || v === 3 || v === 4 || v === 5; })) {
      return json({ ok: false, error: "bad answers" });
    }
    // score again here rather than trusting the page
    var s = 0;
    for (var i = 0; i < 10; i++) s += (i % 2 === 0) ? (a[i] - 1) : (5 - a[i]);
    var sus = s * 2.5;

    var received = new Date().toISOString();
    // a leading = + - @ would make the sheet read the comment as a formula
    var comment = String(d.comment || "").slice(0, 4000);
    if (/^[=+\-@]/.test(comment)) comment = "'" + comment;

    var row = [rid, String(d.submitted_at || received).slice(0, 40), received].concat(a).concat([
      sus, comment, d.test === true, String(d.version || "").slice(0, 40),
      String(d.lang || "").slice(0, 20), String(d.screen || "").slice(0, 20)]);

    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("responses");
    var n = sh.getLastRow();
    var ids = n > 1 ? sh.getRange(2, 1, n - 1, 1).getValues() : [];
    var at = n + 1;
    for (var j = 0; j < ids.length; j++) {
      if (String(ids[j][0]) === rid) { at = j + 2; break; }
    }
    sh.getRange(at, 1, 1, COLS.length).setValues([row]);
    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
