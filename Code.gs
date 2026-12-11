// Kreative Cotton - EXHIBITION order receiver (standalone Google Apps Script project)
// During the exhibition, orders go ONLY into the exhibition sheet (tabs AppOrders + AppOrderItems).
// Your original sheet and its stock are not touched until you run the transfer after the show.

const SHEET_ID      = 'PASTE-EXHIBITION-SHEET-ID';  // the exhibition Google Sheet (Categories, Products, Settings + app tabs)
const MAIN_SHEET_ID = '1_9XasO5ib3_eckgMBzG_IaKhltAMGjqO8rNNEvOTUC0'; // your ORIGINAL sheet (Orders, OrderItems, Products, StockLog)
const KEY        = 'CHANGE-THIS-SECRET';      // same text as ORDER_KEY in index.html (all agents)
const REPORT_KEY = 'CHANGE-THIS-REPORT-KEY';  // only you: Reports and Transfer
const NEW_STATUS = 'Pending';  // Status your original application gives a new, undispatched order. CHECK THIS.

const AH = ['OrderID','Date','Status','Name','Shop','City','WhatsApp','Transport','Total','Agent','ExpectedDispatch','Email','TakenBy','ReceivedAt','MainOrderId','TransferredAt'];
const IH = ['OrderID','ProductID','Design','Category','Size','Sets','PcsPerSet','PricePerPc','Amount','Dispatched'];
const TEXT = ['Date','WhatsApp','Size','Design','ProductID','OrderID','ExpectedDispatch','MainOrderId'];

function hdr(sh) { const h = sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0], m = {}; h.forEach((n,i)=>{ if (n) m[String(n).trim()] = i+1; }); return m; }
function tab(ss, name, head) {
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(head); sh.setFrozenRows(1); sh.getRange(1,1,1,head.length).setFontWeight('bold'); }
  else { const m = hdr(sh); head.forEach(h => { if (!m[h]) sh.getRange(1, sh.getLastColumn()+1).setValue(h); }); }
  return sh;
}
function addRows(sh, objs) {
  const m = hdr(sh), w = sh.getLastColumn(), r = sh.getLastRow() + 1;
  const rows = objs.map(o => { const a = new Array(w).fill(''); Object.keys(o).forEach(k => { if (m[k]) a[m[k]-1] = o[k]; }); return a; });
  Object.keys(m).forEach(k => { if (TEXT.indexOf(k) > -1) sh.getRange(r, m[k], rows.length, 1).setNumberFormat('@'); });
  sh.getRange(r, 1, rows.length, w).setValues(rows);
}
function col(sh, name) { const m = hdr(sh)[name], n = sh.getLastRow() - 1; return (m && n > 0) ? sh.getRange(2, m, n, 1).getValues().flat() : []; }
function rowsOf(sh) { const n = sh.getLastRow(); if (!sh || n < 2) return []; const v = sh.getRange(1,1,n,sh.getLastColumn()).getValues(), h = v[0]; return v.slice(1).map((r,k) => { const o = { _row:k+2 }; h.forEach((x,i)=>o[x]=r[i]); return o; }); }

function doPost(e) {
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.key !== KEY) return out({ ok:false, error:'wrong key' });
    const o = d.order, ss = SpreadsheetApp.openById(SHEET_ID);
    const ao = tab(ss,'AppOrders',AH), ai = tab(ss,'AppOrderItems',IH);
    if (col(ao,'OrderID').indexOf(o.id) > -1) return out({ ok:true, dup:true });
    addRows(ao, [{ OrderID:o.id, Date:o.date, Status:'New', Name:o.name, Shop:o.shop, City:o.city, WhatsApp:o.wa, Transport:o.trans, Total:o.total, Agent:o.agent, ExpectedDispatch:o.ddate, Email:o.email, TakenBy:o.by, ReceivedAt:new Date().toISOString() }]);
    addRows(ai, o.items.map(i => ({ OrderID:o.id, ProductID:i.pid, Design:i.d, Category:i.cat, Size:i.size, Sets:i.sets, PcsPerSet:i.pcs, PricePerPc:i.rate, Amount:i.sets*i.pcs*i.rate, Dispatched:0 })));
    return out({ ok:true });
  } catch (err) { return out({ ok:false, error:String(err) }); }
  finally { lock.releaseLock(); }
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.action === 'img') {                       // product pictures from your Drive, for the PDF
      if (p.key !== KEY) return out({ ok:false, error:'wrong key' });
      const imgs = {};
      String(p.ids || '').split(',').filter(Boolean).slice(0,15).forEach(id => {
        try { const b = DriveApp.getFileById(id).getThumbnail(); if (b) imgs[id] = 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()); } catch (x) {}
      });
      return out({ ok:true, imgs:imgs });
    }
    if (p.action === 'report' || p.action === 'transfer' || p.action === 'syncCatalog') {
      if (p.rkey !== REPORT_KEY) return out({ ok:false, error:'wrong report key' });
      if (p.action === 'syncCatalog') return out({ ok:true, counts:syncCatalog() });
      if (p.action === 'transfer') return out({ ok:true, count:transferToMain() });
      const ss = SpreadsheetApp.openById(SHEET_ID), to = p.to || new Date().toISOString().slice(0,10), from = p.from || new Date(Date.now()-29*864e5).toISOString().slice(0,10);
      const r = computeReport(rowsOf(ss.getSheetByName('AppOrders')), rowsOf(ss.getSheetByName('AppOrderItems')), rowsOf(ss.getSheetByName('Products')), rowsOf(ss.getSheetByName('Categories')), from, to);
      return out(Object.assign({ ok:true, from:from, to:to }, r));
    }
  } catch (err) { return out({ ok:false, error:String(err) }); }
  return out({ ok:true, msg:'Order receiver is running' });
}

// ---- copy Categories, Products and Settings from the ORIGINAL sheet into the exhibition sheet ----
// Maintain categories/products only in the original sheet, then press "Copy catalog" in the app
// (or run syncCatalog from the script editor). Orders in the exhibition sheet are never touched.
function syncCatalog() {
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const src = SpreadsheetApp.openById(MAIN_SHEET_ID), dst = SpreadsheetApp.openById(SHEET_ID), counts = {};
    ['Categories','Products','Settings'].forEach(n => {
      const s = src.getSheetByName(n);
      if (!s) throw new Error('The original sheet has no "' + n + '" tab');
      const d = dst.getSheetByName(n) || dst.insertSheet(n), lr = Math.max(s.getLastRow(),1), lc = s.getLastColumn(), from = s.getRange(1,1,lr,lc);
      d.clear();
      d.getRange(1,1,lr,lc).setNumberFormats(from.getNumberFormats()).setValues(from.getValues());
      d.setFrozenRows(1); counts[n] = lr - 1;
    });
    return counts;
  } finally { lock.releaseLock(); }
}
// Optional: run this ONCE from the editor to copy the catalog automatically every hour.
function setupAutoSync() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'syncCatalog').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('syncCatalog').timeBased().everyHours(1).create();
}

// ---- after the exhibition: copy orders into the ORIGINAL sheet and deduct stock ----
// Run from the script editor (select transferToMain, click Run) or from the Reports tab in the app.
function nextOrderId(ss) {
  let max = 1000;
  ['Orders','OrderItems','Dispatches'].forEach(n => { const s = ss.getSheetByName(n); if (s) col(s,'OrderID').forEach(v => { const x = parseInt(String(v).replace(/\D/g,''),10); if (x > max) max = x; }); });
  return 'ORD' + (max + 1);
}
function transferToMain() {
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const ex = SpreadsheetApp.openById(SHEET_ID), main = SpreadsheetApp.openById(MAIN_SHEET_ID);
    const ao = tab(ex,'AppOrders',AH), items = rowsOf(ex.getSheetByName('AppOrderItems'));
    const mo = main.getSheetByName('Orders'), mi = main.getSheetByName('OrderItems'), ps = main.getSheetByName('Products'), sl = main.getSheetByName('StockLog');
    const am = hdr(ao); let n = 0;
    rowsOf(ao).filter(o => !o.MainOrderId && o.Status !== 'Cancelled').forEach(o => {
      const id = nextOrderId(main), its = items.filter(i => i.OrderID === o.OrderID);
      addRows(mo, [{ OrderID:id, Date:o.Date + 'T' + new Date().toISOString().slice(11), Status:NEW_STATUS, Name:o.Name || o.Shop, Shop:o.Shop, City:o.City, WhatsApp:o.WhatsApp, Transport:o.Transport, Total:o.Total }]);
      addRows(mi, its.map(i => ({ OrderID:id, ProductID:i.ProductID, Design:i.Design, Category:i.Category, Size:i.Size, Sets:i.Sets, PcsPerSet:i.PcsPerSet, PricePerPc:i.PricePerPc, Dispatched:0 })));
      const pm = hdr(ps), pid = col(ps,'ID'), rdy = ps.getRange(2, pm.ReadySets, pid.length, 1).getValues(), log = [];
      its.forEach(i => { const k = pid.indexOf(i.ProductID); if (k > -1) { rdy[k][0] = (+rdy[k][0] || 0) - (+i.Sets || 0); log.push({ Date:new Date().toISOString(), ProductID:i.ProductID, Design:i.Design, ChangeSets:-(+i.Sets||0), Reason:'Order ' + id }); } });
      ps.getRange(2, pm.ReadySets, rdy.length, 1).setValues(rdy); if (log.length) addRows(sl, log);
      ao.getRange(o._row, am.MainOrderId).setNumberFormat('@').setValue(id); ao.getRange(o._row, am.TransferredAt).setValue(new Date().toISOString()); n++;
    });
    return n;
  } finally { lock.releaseLock(); }
}

// ---- reports (pure function) ----
function computeReport(O, I, P, C, from, to) {
  const ok = {}, daily = {}, items = {}, cats = {}, prod = {}, cn = {}, del = {};
  C.forEach(c => cn[c.ID] = c); P.forEach(p => prod[p.ID] = p);
  O.forEach(o => { const d = String(o.Date).slice(0,10); if (o.OrderID && d >= from && d <= to && String(o.Status) !== 'Cancelled') { ok[o.OrderID] = o; (daily[d] = daily[d] || { date:d, orders:0, sets:0, pcs:0, amount:0 }).orders++;
    const x = String(o.ExpectedDispatch || '').slice(0,10) || 'Not given'; (del[x] = del[x] || { date:x, orders:[], sets:0, pcs:0, amount:0 }); o._d = del[x]; o._o = { id:o.OrderID, shop:o.Shop, city:o.City, wa:String(o.WhatsApp), sets:0, pcs:0, amount:0 }; del[x].orders.push(o._o); } });
  I.forEach(i => {
    const o = ok[i.OrderID]; if (!o) return;
    const sets = +i.Sets || 0, per = +i.PcsPerSet || 0, pcs = sets * per, amt = pcs * (+i.PricePerPc || 0), D = daily[String(o.Date).slice(0,10)];
    D.sets += sets; D.pcs += pcs; D.amount += amt; o._d.sets += sets; o._d.pcs += pcs; o._d.amount += amt; o._o.sets += sets; o._o.pcs += pcs; o._o.amount += amt;
    const p = prod[i.ProductID], c = p && cn[p.CategoryID], cat = c ? c.Name : i.Category, size = (p && p.Size) || (c && c.Size) || i.Size;
    const k = i.ProductID || [i.Design, i.Category, i.Size].join('|');
    const T = items[k] = items[k] || { design:String(i.Design), cat:cat, size:String(size), per:per, orders:{}, sets:0, pcs:0, amount:0, ready:p ? +p.ReadySets || 0 : null };
    T.orders[i.OrderID] = 1; T.sets += sets; T.pcs += pcs; T.amount += amt;
  });
  const list = Object.keys(items).map(k => { const t = items[k]; t.orders = Object.keys(t.orders).length; t.toMake = t.ready === null ? t.sets : Math.max(0, t.sets - t.ready); t.toMakePcs = t.toMake * t.per; return t; })
    .sort((a,b) => b.toMake - a.toMake || b.orders - a.orders || b.sets - a.sets);
  list.forEach(t => { const k = t.cat + ' | ' + t.size, c = cats[k] = cats[k] || { cat:t.cat, size:t.size, sets:0, pcs:0, toMake:0, toMakePcs:0 }; c.sets += t.sets; c.pcs += t.pcs; c.toMake += t.toMake; c.toMakePcs += t.toMakePcs; });
  return { daily:Object.keys(daily).sort().map(k => daily[k]), items:list, cats:Object.keys(cats).map(k => cats[k]).sort((a,b) => b.sets - a.sets), delivery:Object.keys(del).sort().map(k => del[k]) };
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
