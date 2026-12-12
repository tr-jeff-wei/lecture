// 在目標試算表的「擴充功能 → Apps Script」貼上本檔。
// 先執行 setupUpload 並授權，再部署為網頁應用程式（以自己身分執行，
// 存取權選「任何人」）。將部署的 /exec 網址填入 app.js 的 UPLOAD_URL。
function setupUpload() {
  PropertiesService.getScriptProperties().setProperty("sheetId", SpreadsheetApp.getActiveSpreadsheet().getId());
}

function doPost(event) {
  const reply = ok => ContentService.createTextOutput(JSON.stringify({ ok }))
    .setMimeType(ContentService.MimeType.JSON);
  const lock = LockService.getScriptLock();
  try {
    const { nickname, date, categories, unclassified } = JSON.parse(event.postData.contents);
    const count = n => Number.isSafeInteger(n) && n >= 0;
    if (typeof nickname !== "string" || !nickname.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date)
        || !Array.isArray(categories) || !categories.length || categories.length > 100
        || !count(unclassified)) return reply(false);
    const time = new Date();
    const rows = categories.map(({ label, attempted, correct, wrong }) => {
      if (typeof label !== "string" || ![attempted, correct, wrong].every(count)
          || correct + wrong !== attempted) throw new Error("分類統計格式不符");
      return [time, "'" + nickname.trim(), date, "'" + label, attempted, correct, wrong];
    });
    if (unclassified) rows.push([time, "'" + nickname.trim(), date, "未分類（舊紀錄）", unclassified, "", ""]);
    lock.waitLock(10000);
    const book = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("sheetId"));
    const sheet = book.getSheetByName("今日練習") || book.insertSheet("今日練習");
    if (!sheet.getLastRow()) rows.unshift(["上傳時間", "暱稱", "練習日期", "類別", "練習題數", "答對題數", "錯誤題數"]);
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, 7).setValues(rows);
    SpreadsheetApp.flush();
    return reply(true);
  } catch {
    return reply(false);
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}
