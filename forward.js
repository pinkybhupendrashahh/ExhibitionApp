/* Forward Orders tab for the Kreative Cotton app. Load it AFTER the main script in index.html. */
(function(){
const baseAdmin=admin;let O=[],I=[],F={from:'',to:'',dfrom:'',dto:'',design:'',cust:'',status:''},tab='orders',working=false,got=false,alerted=false;
admin=function(){if(!adm)got=false;const fw=atab==='fwd';if(fw)atab='stock';baseAdmin();if(fw)atab='fwd';if(!adm)return;
 const bar=document.querySelector('#app .tabs');if(fw)bar.querySelectorAll('.tab').forEach(b=>b.classList.remove('on'));
 const b=document.createElement('button');b.className='tab'+(fw?' on':'');b.textContent='Forward orders';b.onclick=()=>{atab='fwd';admin()};bar.insertBefore(b,bar.lastElementChild);
 const r=document.createElement('div');r.id='rem';bar.before(r);remind();
 if(fw){shell();fetchF()}else if(!got){got=true;call('fwdList',{pin}).then(x=>{O=x.orders;I=x.items;mark();remind()}).catch(e=>notice('Forward orders: '+e.message,'err'))}};
async function fetchF(){try{const r=await call('fwdList',{pin});O=r.orders;I=r.items;got=true;mark();await loadState();remind();paint()}catch(e){notice(e.message,'err');const el=$('#fw');if(el)el.innerHTML=`<div class="empty">Could not load forward orders: ${esc(e.message)}</div>`}}
const day=d=>d?new Date(d).toLocaleDateString('en-CA'):'',show=d=>d?new Date(d).toLocaleDateString('en-IN'):'';
const val=i=>i.Sets*i.PcsPerSet*i.PricePerPc,pend=i=>i.c?0:i.Sets-i.Dispatched;
const dead=o=>/Cancelled|Closed/.test(o.Status),label=o=>o.Status==='Partly dispatched'?'Partial pending':o.Status;
function mark(){const x=new Set(O.filter(dead).map(o=>o.OrderID));I.forEach(i=>i.c=x.has(i.OrderID))}
function remind(){const el=$('#rem');if(!el||!got)return;const t=day(new Date()),P=O.filter(o=>I.some(i=>i.OrderID===o.OrderID&&pend(i)>0));
 const n=L=>new Set(L.map(o=>(o.Shop+'|'+o.City).toLowerCase())).size,due=P.filter(o=>day(o.DeliveryDate)===t),late=P.filter(o=>day(o.DeliveryDate)<t);
 el.innerHTML=P.length?`<div class="sum">Reminder for ${show(new Date())}: <b>${n(P)}</b> customer(s) have pending forward orders. Due today: <b>${n(due)}</b>. Overdue: <b>${n(late)}</b>.${due.length||late.length?'<div class="meta">'+[...due,...late].map(o=>esc(o.Shop)+', '+esc(o.City)+' ('+show(o.DeliveryDate)+')').join(' · ')+'</div>':''}<p class="row2" style="margin:8px 0 0"><button class="btn pri sm" id="rdue">View due today</button><button class="btn sm" id="rlate">View overdue</button></p></div>`:'';
 if(P.length){$('#rdue').onclick=()=>quick('today');$('#rlate').onclick=()=>quick('late')}
 if(due.length&&!alerted){alerted=true;notice(n(due)+' customer(s) have forward orders due today','warn')}}
function shell(){if(atab!=='fwd')return;const inp=(k,l,t='text')=>`<div><label>${l}</label><input type="${t}" value="${esc(F[k])}" data-f="${k}"></div>`;
 $('#av').innerHTML=`<p class="row2"><button class="chip" data-t="orders">Orders and dispatch</button><button class="chip" data-t="reports">Reports</button><button class="btn" id="fre">Refresh</button></p><p class="row2"><button class="btn sm" data-q="today">Due today</button><button class="btn sm" data-q="late">Overdue</button><button class="btn sm" data-q="all">All pending</button></p><div class="form">${inp('from','Order date from','date')}${inp('to','Order date to','date')}${inp('dfrom','Expected delivery from','date')}${inp('dto','Expected delivery to','date')}${inp('design','Design no')}${inp('cust','Customer, shop or city')}<div><label>Status</label><select data-f="status"><option value="pending">Pending</option><option value="done">Dispatched</option><option value="cancel">Cancelled</option><option value="">All</option></select></div></div><div id="fw"><div class="empty">Loading…</div></div>`;
 $('#av [data-f=status]').value=F.status;
 document.querySelectorAll('#av [data-q]').forEach(e=>e.onclick=()=>quick(e.dataset.q));
 document.querySelectorAll('#av [data-f]').forEach(e=>e.oninput=()=>{F[e.dataset.f]=e.value;paint()});
 document.querySelectorAll('#av [data-t]').forEach(e=>e.onclick=()=>{tab=e.dataset.t;paint()});$('#fre').onclick=fetchF}
function quick(k){const d=new Date(),t=day(d);d.setDate(d.getDate()-1);Object.assign(F,{from:'',to:'',design:'',cust:'',status:'pending',dfrom:k==='today'?t:'',dto:k==='today'?t:k==='late'?day(d):''});tab='orders';atab='fwd';admin()}
function lines(){const om={};O.forEach(o=>om[o.OrderID]=o);const d=F.design.trim().toLowerCase(),c=F.cust.trim().toLowerCase();
 return I.map(i=>({i,o:om[i.OrderID]})).filter(({i,o})=>o&&(!F.from||day(o.Date)>=F.from)&&(!F.to||day(o.Date)<=F.to)&&(!F.dfrom||day(o.DeliveryDate)>=F.dfrom)&&(!F.dto||day(o.DeliveryDate)<=F.dto)&&(!d||String(i.Design).toLowerCase().includes(d))&&(!c||(o.Name+' '+o.Shop+' '+o.City).toLowerCase().includes(c))&&(!F.status||(F.status==='pending'?pend(i)>0:F.status==='done'?i.Dispatched>0:i.c)))}
const table=(h,rows)=>`<div class="panel scroll"><table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')||`<tr><td class="empty" colspan="${h.length}">Nothing to show</td></tr>`}</table></div>`;
function group(L,key,first){const m={};L.forEach(x=>{const q=x.i.c?+x.i.Dispatched:+x.i.Sets;if(!q)return;const k=key(x),r=m[k]||(m[k]={...first(x),ids:new Set(),s:0,d:0,v:0});r.ids.add(x.o.OrderID);r.s+=q;r.d+=+x.i.Dispatched;r.v+=q*x.i.PcsPerSet*x.i.PricePerPc});return Object.values(m)}
const byDate=L=>group(L,x=>day(x.o.Date),x=>({Date:day(x.o.Date)})).sort((a,b)=>b.Date.localeCompare(a.Date)).map(r=>({Date:show(r.Date),Orders:r.ids.size,'Sets ordered':r.s,'Sets dispatched':r.d,'Sets pending':r.s-r.d,'Order value':r.v}));
const byDesign=L=>group(L,x=>[x.i.Design,x.i.Category,x.i.Size].join('|'),x=>({Design:x.i.Design,Category:x.i.Category,Size:x.i.Size})).sort((a,b)=>String(a.Design).localeCompare(String(b.Design),undefined,{numeric:true})).map(r=>({Design:r.Design,Category:r.Category,Size:r.Size,'Sets ordered':r.s,'Sets dispatched':r.d,'Sets pending':r.s-r.d,'Order value':r.v}));
const detail=(L,sent)=>L.filter(x=>sent?x.i.Dispatched>0:pend(x.i)>0).map(({i,o})=>({Order:o.OrderID,'Order date':show(o.Date),'Delivery date':show(o.DeliveryDate),Shop:o.Shop,City:o.City,Design:i.Design,Category:i.Category,Size:i.Size,Sets:sent?+i.Dispatched:pend(i),...(sent?{'Last dispatch':show(i.DispatchDate)}:{})}));
function paint(){const el=$('#fw');if(!el||atab!=='fwd')return;const L=lines();
 document.querySelectorAll('#av [data-t]').forEach(e=>e.classList.toggle('on',e.dataset.t===tab));
 if(tab==='reports'){const a=byDate(L),b=byDesign(L),t=r=>table(Object.keys(r[0]||{Report:1}),r.map(Object.values));
  el.innerHTML=`<p><button class="btn gold" id="fx">Download Excel</button></p><h2>Date-wise sales</h2>${t(a)}<h2>Design-wise sets</h2>${t(b)}<p class="meta">Order value is counted from orders taken, whether dispatched or not.</p>`;
  $('#fx').onclick=()=>xlsOut({'Date wise':a,'Design wise':b,Pending:detail(L,false),Dispatched:detail(L,true)},'forward-report');return}
 const ids=new Set(L.map(x=>x.o.OrderID)),list=O.filter(o=>ids.has(o.OrderID)).sort((a,b)=>String(a.DeliveryDate).localeCompare(String(b.DeliveryDate)));
 el.innerHTML=list.map(o=>`<div class="panel"><div class="row"><b>${esc(o.Shop)}, ${esc(o.City)}</b><span class="pill ${dead(o)?'Cancelled':/Part/.test(o.Status)?'Partly':esc(o.Status)}">${esc(label(o))}</span></div><div class="meta">${esc(o.OrderID)} · ordered ${show(o.Date)} · deliver by <b>${show(o.DeliveryDate)}</b><br>${esc(o.Name)} ${esc(o.WhatsApp)}${o.Transport?' · Transport: '+esc(o.Transport):''}${o.Agent?' · Agent: '+esc(o.Agent):''}</div><div class="scroll"><table><tr><th>Pack</th><th>Design</th><th>Ordered / sent</th><th>In stock</th><th>Dispatch sets</th></tr>${L.filter(x=>x.o.OrderID===o.OrderID).map(({i})=>{const p=D.prods.find(p=>p.id===String(i.ProductID)),have=p?p.sets:0,n=Math.min(pend(i),have);
  return `<tr><td>${n>0?`<input type="checkbox" data-p="${esc(i.ProductID)}" aria-label="Pack ${esc(i.Design)}">`:''}</td><td><b>${esc(i.Design)}</b><div class="meta">${esc(i.Category)} · ${esc(i.Size)}</div></td><td>${i.Sets} / ${i.Dispatched}</td><td>${have}</td><td class="nw">${i.c?'Cancelled':pend(i)<=0?'Done':n<=0?'Add stock first':`<input class="qty" type="number" min="1" max="${n}" value="${n}">`}</td></tr>`}).join('')}</table></div>${dead(o)||o.Status==='Dispatched'?'':`<button class="btn pri" data-o="${esc(o.OrderID)}">Dispatch ticked designs</button> <button class="btn" data-x="${esc(o.OrderID)}">Cancel order</button>`}</div>`).join('')||`<div class="empty">No forward orders to show. The Sheet sent ${O.length} order(s) and ${I.length} design row(s).</div>`;
 el.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>cancel(b.dataset.x));
 el.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>send(b))}
async function cancel(id){if(working||!confirm('Cancel order '+id+'? Pending designs will not be dispatched.'))return;working=true;
 try{await call('fwdCancel',{pin,id});notice('Order '+id+' cancelled')}catch(e){notice(e.message,'err')}
 await fetchF();working=false}
async function send(b){if(working)return;
 const picks=[...b.parentElement.querySelectorAll('input[type=checkbox]:checked')].map(c=>({pid:c.dataset.p,sets:+c.closest('tr').querySelector('.qty').value})).filter(x=>x.sets>0);
 if(!picks.length)return notice('Tick the designs you are packing','warn');
 working=true;b.disabled=true;b.textContent='Saving…';let n=0;const bad=[];
 for(const x of picks){try{await call('fwdDispatch',{pin,id:b.dataset.o,pid:x.pid,sets:x.sets});n++}catch(e){bad.push(e.message)}}
 notice(n+' design(s) dispatched and removed from stock.'+(bad.length?' Not done: '+bad.join('; '):''),bad.length?'warn':'ok');
 await fetchF();working=false}
})();
