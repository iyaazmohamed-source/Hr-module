const KEY='haven-hr', ROLE=document.body.dataset.role;
const blank=()=>({emp:[],leave:[],punch:[],pay:[],doc:[],pol:[],rules:{Annual:30,Sick:30,Family:10}});
const read=()=>{try{return {...blank(),...JSON.parse(localStorage.getItem(KEY))}}catch{return blank()}};
let db=read(), me='', editing='';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const today=()=>new Date().toLocaleDateString('en-CA');
const note=t=>$('#note').textContent=t;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(db))}catch{note('Could not save in this browser.')}};
const emp=id=>db.emp.find(e=>e.id===id);
const who=id=>esc(emp(id)?.name);
const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5)+1;
// Leave renews on each anniversary of the joining date
function yearStart(join,on){let y=+on.slice(0,4),s=y+join.slice(4);if(s>on)s=(y-1)+join.slice(4);return s<join?join:s}
const left=(e,type,on)=>db.rules[type]-db.leave.filter(l=>l.emp===e.id&&l.type===type&&l.status==='Approved'&&yearStart(e.joined,l.from)===yearStart(e.joined,on)).reduce((n,l)=>n+days(l.from,l.to),0);
function hours(p){const [a,b]=[p.in,p.out].map(t=>t.slice(0,2)*60+ +t.slice(3));return Math.max(0,((b-a+1440)%1440-(+p.brk||0))/60)}
function payslip(e,month,late){const ps=db.punch.filter(p=>p.emp===e.id&&p.status==='Approved'&&p.date.startsWith(month));
 const units=e.kind==='Daily'?new Set(ps.map(p=>p.date)).size:e.kind==='Hourly'?ps.reduce((n,p)=>n+hours(p),0):1;
 const gross=units*e.rate+ +e.allow;return {units:+units.toFixed(2),gross:gross.toFixed(2),net:(gross-late).toFixed(2)}}

const table=(head,rows)=>rows.length?`<div class="scroll"><table><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`:'<p>Nothing here yet.</p>';
const btn=(a,id,t)=>`<button type="button" data-a="${a}" data-id="${id}">${t}</button>`;
const form=(id,fields,go,v={})=>`<form id="${id}">${fields.map(([n,l,t='text'])=>`<label>${l}${Array.isArray(t)?`<select name="${n}" required>${t.map(o=>{const [k,x]=Array.isArray(o)?o:[o,o];return `<option value="${esc(k)}" ${v[n]==k?'selected':''}>${esc(x)}</option>`}).join('')}</select>`:`<input name="${n}" type="${t}" value="${esc(v[n])}" ${t==='number'?'min="0" step="any"':''} required>`}</label>`).join('')}<button>${go}</button></form>`;
const people=()=>db.emp.map(e=>[e.id,e.name]);
const mine=k=>db[k].filter(x=>ROLE==='hr'||x.emp===me);
const state=(k,x)=>ROLE==='hr'&&x.status==='Pending'?btn('ok',k+':'+x.id,'Approve')+btn('no',k+':'+x.id,'Decline'):x.status;
const leaveTable=()=>table(['Name','Type','From','To','Days','Status'],mine('leave').map(l=>[who(l.emp),l.type,l.from,l.to,days(l.from,l.to),state('leave',l)]));
const timeTable=()=>table(['Name','Date','In','Out','Break (min)','Place','Hours','Status'],mine('punch').map(p=>[who(p.emp),p.date,p.in,p.out,esc(p.brk),p.place,hours(p).toFixed(2),state('punch',p)]));
const payTable=()=>table(['Name','Month','Type','Units','Gross MVR','Late fee','Net MVR'],mine('pay').map(p=>[who(p.emp),p.month,p.kind,p.units,p.gross,esc(p.late),p.net]));
const balances=list=>table(['Name','Annual left','Sick left','Family left'],list.map(e=>[esc(e.name),...['Annual','Sick','Family'].map(t=>left(e,t,today()))]));
const policies=()=>db.pol.map(p=>`<h3>${esc(p.title)}</h3><p>${esc(p.text)}</p>${ROLE==='hr'?btn('del','pol:'+p.id,'Remove'):''}`).join('')||'<p>No policies yet.</p>';

const hrViews={
 Today:()=>{const soon=db.doc.map(d=>({...d,n:days(today(),d.expiry)-1})).filter(d=>d.n<=90).sort((a,b)=>a.n-b.n);
  return `<p>${db.emp.length} employees. ${db.leave.filter(l=>l.status==='Pending').length} leave and ${db.punch.filter(p=>p.status==='Pending').length} time requests waiting.</p><h2>Expired or expiring within 90 days</h2>`+table(['Name','Document','Expiry','Days left'],soon.map(d=>[who(d.emp),d.type,d.expiry,d.n<0?'<span class="bad">Expired</span>':d.n]))},
 People:()=>form('emp',[['name','Name'],['job','Job title'],['joined','Joined','date'],['kind','Salary type',['Monthly','Daily','Hourly']],['rate','Rate (MVR)','number'],['allow','Monthly allowance','number']],editing?'Save changes':'Add employee',emp(editing))+table(['Name','Job','Joined','Salary',''],db.emp.map(e=>[esc(e.name),esc(e.job),e.joined,`${esc(e.rate)} ${e.kind}`,btn('edit',e.id,'Edit')+btn('del','emp:'+e.id,'Delete')])),
 Leave:()=>'<h2>Requests</h2>'+leaveTable()+'<h2>Balances</h2>'+balances(db.emp),
 Time:()=>timeTable(),
 Payroll:()=>form('pay',[['emp','Employee',people()],['month','Month','month'],['late','Late fee (MVR)','number']],'Create payslip',{late:0})+payTable(),
 Documents:()=>form('doc',[['emp','Employee',people()],['type','Document',['Work permit','Visa','Insurance','Medical','Contract']],['expiry','Expiry','date']],'Add document')+table(['Name','Document','Expiry',''],db.doc.map(d=>[who(d.emp),d.type,d.expiry,btn('del','doc:'+d.id,'Remove')])),
 Policies:()=>form('pol',[['title','Title'],['text','Policy text']],'Add policy')+policies(),
 Settings:()=>'<h2>Leave days per service year</h2>'+form('rules',['Annual','Sick','Family'].map(t=>[t,t,'number']),'Save days',db.rules)+'<h2>Backup</h2><p>'+btn('export','','Download backup')+' <label>Restore backup<input type="file" id="restore" accept=".json"></label></p>'};
const staffViews={
 Leave:()=>balances([emp(me)])+form('leave',[['type','Type',['Annual','Sick','Family']],['from','From','date'],['to','To','date']],'Request leave')+leaveTable(),
 Time:()=>form('punch',[['date','Date','date'],['in','Punch in','time'],['out','Punch out','time'],['brk','Break minutes','number'],['place','Place',['Office','Home']]],'Send for approval',{date:today(),brk:60})+timeTable(),
 Payslips:()=>payTable(),Policies:()=>policies()};
const views=ROLE==='hr'?hrViews:staffViews;
function render(){const cur=views[location.hash.slice(1)]?location.hash.slice(1):Object.keys(views)[0];
 $('nav').innerHTML=Object.keys(views).map(k=>`<a href="#${k}" class="${k===cur?'on':''}">${k}</a>`).join('');
 let top='';if(ROLE==='staff'){if(!emp(me))me=db.emp[0]?.id||'';if(!me){$('main').innerHTML='<p>Ask HR to add employees first.</p>';return}
  top=`<p><label>Viewing as<select id="me">${db.emp.map(e=>`<option value="${e.id}" ${e.id===me?'selected':''}>${esc(e.name)}</option>`).join('')}</select></label></p>`}
 $('main').innerHTML=top+views[cur]()}

document.addEventListener('submit',ev=>{ev.preventDefault();note('');db=read();const k=ev.target.id,d=Object.fromEntries(new FormData(ev.target)),id=Date.now().toString(36);
 if(k==='rules')db.rules=d;
 else if(k==='emp'){if(editing){Object.assign(emp(editing),d);editing=''}else db.emp.push({id,...d})}
 else if(k==='pay'){const e=emp(d.emp);if(!e)return note('Add an employee first.');db.pay=db.pay.filter(p=>p.emp!==d.emp||p.month!==d.month);db.pay.push({id,...d,kind:e.kind,...payslip(e,d.month,+d.late)})}
 else if(k==='leave'){if(d.to<d.from)return note('The end date is before the start date.');
  if(db.leave.some(l=>l.emp===me&&l.status!=='Declined'&&d.from<=l.to&&d.to>=l.from))return note('These dates overlap another request.');
  db.leave.push({id,...d,emp:me,status:'Pending'})}
 else if(k==='punch')db.punch.push({id,...d,emp:me,status:'Pending'});
 else{if(k==='doc'&&!emp(d.emp))return note('Add an employee first.');db[k].push({id,...d})}
 save();render()});
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-a]');if(!b)return;note('');db=read();const {a,id}=b.dataset,[k,x]=id.split(':');
 if(a==='export'){const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify(db)]));l.download=`haven-backup-${today()}.json`;l.click();return}
 if(a==='edit'){editing=id;return render()}
 if(a==='del'){if(!confirm('Delete this record? This cannot be undone.'))return;db[k]=db[k].filter(r=>r.id!==x);if(k==='emp')for(const t of ['leave','punch','pay','doc'])db[t]=db[t].filter(r=>r.emp!==x)}
 else{const r=db[k].find(r=>r.id===x);if(a==='ok'&&k==='leave'&&days(r.from,r.to)>left(emp(r.emp),r.type,r.from))return note('Not enough leave left to approve this.');r.status=a==='ok'?'Approved':'Declined'}
 save();render()});
document.addEventListener('change',ev=>{if(ev.target.id==='me'){me=ev.target.value;render()}
 if(ev.target.id==='restore')ev.target.files[0].text().then(t=>{const n=JSON.parse(t);if(!Array.isArray(n.emp))throw 0;db={...blank(),...n};save();render();note('Backup restored.')}).catch(()=>note('That file is not a Haven backup.'))});
window.addEventListener('hashchange',render);window.addEventListener('storage',()=>{db=read();render()});
render();
