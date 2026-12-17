/* Forward orders. Add as a second file in the same Apps Script project (see instructions).
   Change the salesman PIN below before deploying. */
const SALES_PIN = '2468';

function fwdSetup_() {
  Object.assign(TABLES, {
    FwdOrders: ['OrderID', 'Date', 'Status', 'Name', 'Shop', 'City', 'WhatsApp', 'DeliveryDate', 'Transport', 'Agent', 'Total'],
    FwdItems: ['OrderID', 'ProductID', 'Design', 'Category', 'Size', 'Sets', 'PcsPerSet', 'PricePerPc', 'Dispatched', 'Type', 'DispatchDate']
  });
  Object.assign(NUM, { FwdOrders: ['Total'], FwdItems: ['Sets', 'PcsPerSet', 'PricePerPc', 'Dispatched'] });
  ['FwdOrders', 'FwdItems'].forEach(t => {
    if (ss_().getSheetByName(t)) return;
    const s = ss_().insertSheet(t);
    s.getRange(1, 1, 1, TABLES[t].length).setValues([TABLES[t]]).setFontWeight('bold');
    s.setFrozenRows(1);
  });
}

function fwd_(a, p) {
  return ENV.lock(() => {
    fwdSetup_();
    const admin = String(p.pin) === String(ENV.pin());
    const ok = admin || (a === 'fwdOrder' && String(p.pin) === SALES_PIN);
    ENV.attempt(ok);
    if (!ok) throw new Error('Wrong PIN');

    if (a === 'fwdOrder') { // saves an order. Stock is NOT reduced here
      const o = p.order || {};
      if (!o.id || !o.shop || !(o.items || []).length) throw new Error('Order is incomplete');
      if (DB.all('FwdOrders').some(x => x.OrderID === o.id)) return true; // already received
      DB.all('FwdItems').filter(x => x.OrderID === o.id).reverse().forEach(x => DB.del('FwdItems', x._row));
      let total = 0;
      o.items.forEach(i => {
        total += i.sets * i.pcs * i.price;
        DB.add('FwdItems', { OrderID: o.id, ProductID: i.pid, Design: i.design, Category: i.cat, Size: i.size, Sets: i.sets, PcsPerSet: i.pcs, PricePerPc: i.price, Dispatched: 0, Type: i.type });
      });
      DB.add('FwdOrders', { OrderID: o.id, Date: o.date, Status: 'New', Name: o.name, Shop: o.shop, City: o.city, WhatsApp: o.wa, DeliveryDate: o.due, Transport: o.transport, Agent: o.agent, Total: total });
      return true;
    }
    if (a === 'fwdList') return { orders: DB.all('FwdOrders'), items: DB.all('FwdItems') };

    if (a === 'fwdDispatch') { // one design of one order: stock is reduced now
      const i = DB.all('FwdItems').find(x => x.OrderID === p.id && String(x.ProductID) === String(p.pid));
      const n = Math.floor(+p.sets) || 0;
      if (!i || n <= 0 || n > i.Sets - i.Dispatched) throw new Error('Check the number of sets');
      const r = DB.all('Products').find(x => String(x.ID) === String(p.pid));
      if (!r || +r.ReadySets < n) throw new Error('Not enough stock for ' + i.Design + '. Add stock first.');
      r.ReadySets = +r.ReadySets - n; DB.set('Products', r._row, r); log_(r, -n, 'Dispatch ' + p.id);
      i.Dispatched = +i.Dispatched + n; i.DispatchDate = now_(); DB.set('FwdItems', i._row, i);
      const o = DB.all('FwdOrders').find(x => x.OrderID === p.id);
      o.Status = DB.all('FwdItems').filter(x => x.OrderID === p.id).every(x => +x.Dispatched >= +x.Sets) ? 'Dispatched' : 'Partly dispatched';
      DB.set('FwdOrders', o._row, o);
      return o.Status;
    }
    throw new Error('Unknown action');
  });
}
