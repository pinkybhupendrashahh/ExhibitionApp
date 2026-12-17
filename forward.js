/* Forward Orders tab for the Kreative Cotton app. Load it AFTER the main script in index.html. */
(function(){
const baseAdmin=admin;let O=[],I=[],F={from:'',to:'',design:'',cust:'',status:''},tab='orders',working=false;
admin=function(){const fw=atab==='fwd';if(fw)atab='stock';baseAdmin();if(fw)atab='fwd';if(!adm)return;
 const bar=document.querySelector('#app .tabs');if(fw)bar.querySelectorAll('.tab').forEach(b=>b.classList.remove('on'));
 const b=document.createElement('button');b.className='tab'+(fw?' on':'');b.textContent='Forward orders';b.onclick=()=>{atab='fwd';admin()};bar.insertBefore(b,bar.lastElementChild);
 if(fw){shell();fetchF()}};
async function fetchF(){try{const r=await call('fwdList',{pin});O=r.orders;I=r.items;await loadState();paint()}catch(e){notice(e.message,'err')}}
const day=d=>d?new Date(d).toLocaleDateString('en-CA'):'',show=d=>d?new Date(d).toLocaleDateString('en-IN'):'';
const val=i=>i.Sets*i.PcsPerSet*i.PricePerPc,pend=i=>i.Sets-i.Dispatched;
function shell(){if(atab!=='fwd')return;const inp=(k,l,t='text')=>`<div><label>${l}</label><input type="${t}" value="${esc(F[k])}" data-f="${k}"></div>`;
 $('#av').innerHTML=`<p class="row2"><button class="chip" data-t="orders">Orders and dispatch</button><button class="chip" data-t="reports">Reports</button><button class="btn" id="fre">Refresh</button></p><div class="form">${inp('from','Order date from','date')}${inp('to','Order date to','date')}${inp('design','Design no')}${inp('cust','Customer, shop or city')}<div><label>Status</label><select data-f="status"><option value="pending">Pending</option><option value="done">Dispatched</option><option value="">All</option></select></div></div><div id="fw"><div class="empty">Loading…</div></div>`;
 $('#av [data-f=status]').value=F.status;
 document.querySelectorAll('#av [data-f]').forEach(e=>e.oninput=()=>{F[e.dataset.f]=e.value;paint()});
 document.querySelectorAll('#av [data-t]').forEach(e=>e.onclick=()=>{tab=e.dataset.t;paint()});$('#fre').onclick=fetchF}
function lines(){const om={};O.forEach(o=>om[o.OrderID]=o);const d=F.design.trim().toLowerCase(),c=F.cust.trim().toLowerCase();
 return I.map(i=>({i,o:om[i.OrderID]})).filter(({i,o})=>o&&(!F.from||day(o.Date)>=F.from)&&(!F.to||day(o.Date)<=F.to)&&(!d||String(i.Design).toLowerCase().includes(d))&&(!c||(o.Name+' '+o.Shop+' '+o.City).toLowerCase().includes(c))&&(!F.status||(F.status==='pending'?pend(i)>0:i.Dispatched>0)))}
const table=(h,rows)=>`<div class="panel scroll"><table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')||`<tr><td class="empty" colspan="${h.length}">Nothing to show</td></tr>`}</table></div>`;
function group(L,key,first){const m={};L.forEach(x=>{const k=key(x),r=m[k]||(m[k]={...first(x),ids:new Set(),s:0,d:0,v:0});r.ids.add(x.o.OrderID);r.s+=+x.i.Sets;r.d+=+x.i.Dispatched;r.v+=val(x.i)});return Object.values(m)}
const byDate=L=>group(L,x=>day(x.o.Date),x=>({Date:day(x.o.Date)})).sort((a,b)=>b.Date.localeCompare(a.Date)).map(r=>({Date:show(r.Date),Orders:r.ids.size,'Sets ordered':r.s,'Sets dispatched':r.d,'Sets pending':r.s-r.d,'Order value':r.v}));
const byDesign=L=>group(L,x=>[x.i.Design,x.i.Category,x.i.Size].join('|'),x=>({Design:x.i.Design,Category:x.i.Category,Size:x.i.Size})).sort((a,b)=>String(a.Design).localeCompare(String(b.Design),undefined,{numeric:true})).map(r=>({Design:r.Design,Category:r.Category,Size:r.Size,'Sets ordered':r.s,'Sets dispatched':r.d,'Sets pending':r.s-r.d,'Order value':r.v}));
const detail=(L,sent)=>L.filter(x=>sent?x.i.Dispatched>0:pend(x.i)>0).map(({i,o})=>({Order:o.OrderID,'Order date':show(o.Date),'Delivery date':show(o.DeliveryDate),Shop:o.Shop,City:o.City,Design:i.Design,Category:i.Category,Size:i.Size,Sets:sent?+i.Dispatched:pend(i),...(sent?{'Last dispatch':show(i.DispatchDate)}:{})}));
function paint(){const el=$('#fw');if(!el||atab!=='fwd')return;const L=lines();
 document.querySelectorAll('#av [data-t]').forEach(e=>e.classList.toggle('on',e.dataset.t===tab));
 if(tab==='reports'){const a=byDate(L),b=byDesign(L),t=r=>table(Object.keys(r[0]||{Report:1}),r.map(Object.values));
  el.innerHTML=`<p><button class="btn gold" id="fx">Download Excel</button></p><h2>Date-wise sales</h2>${t(a)}<h2>Design-wise sets</h2>${t(b)}<p class="meta">Order value is counted from orders taken, whether dispatched or not.</p>`;
  $('#fx').onclick=()=>xlsOut({'Date wise':a,'Design wise':b,Pending:detail(L,false),Dispatched:detail(L,true)},'forward-report');return}
 const ids=new Set(L.map(x=>x.o.OrderID)),list=O.filter(o=>ids.has(o.OrderID)).sort((a,b)=>String(a.DeliveryDate).localeCompare(String(b.DeliveryDate)));
 el.innerHTML=list.map(o=>`<div class="panel"><div class="row"><b>${esc(o.Shop)}, ${esc(o.City)}</b><span class="pill ${esc(String(o.Status).split(' ')[0])}">${esc(o.Status)}</span></div><div class="meta">${esc(o.OrderID)} · ordered ${show(o.Date)} · deliver by <b>${show(o.DeliveryDate)}</b><br>${esc(o.Name)} ${esc(o.WhatsApp)}${o.Transport?' · Transport: '+esc(o.Transport):''}${o.Agent?' · Agent: '+esc(o.Agent):''}</div><div class="scroll"><table><tr><th>Design</th><th>Ordered / sent</th><th>In stock</th><th>Dispatch sets</th></tr>${L.filter(x=>x.o.OrderID===o.OrderID).map(({i})=>{const p=D.prods.find(p=>p.id===String(i.ProductID)),have=p?p.sets:0,n=Math.min(pend(i),have);
  return `<tr><td><b>${esc(i.Design)}</b><div class="meta">${esc(i.Category)} · ${esc(i.Size)}</div></td><td>${i.Sets} / ${i.Dispatched}</td><td>${have}</td><td class="nw">${pend(i)<=0?'Done':n<=0?'Add stock first':`<input class="qty" type="number" min="1" max="${n}" value="${n}"> <button class="btn pri sm" data-o="${esc(o.OrderID)}" data-p="${esc(i.ProductID)}">Dispatch</button>`}</td></tr>`}).join('')}</table></div></div>`).join('')||'<div class="empty">No forward orders match.</div>';
 el.querySelectorAll('[data-o]').forEach(b=>b.onclick=()=>send(b))}
async function send(b){const n=+b.previousElementSibling.value;if(working||!(n>0))return;working=true;b.disabled=true;b.textContent='Saving…';
 try{await call('fwdDispatch',{pin,id:b.dataset.o,pid:b.dataset.p,sets:n});notice(n+' set(s) dispatched. Stock reduced.')}catch(e){notice(e.message,'err')}
 await fetchF();working=false}
})();
