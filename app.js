import {createStore} from './store.js';
import {firebaseConfig} from './config.js';

/* ───────── helpers ───────── */
const BUILD='b1798850312';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const E=(tag,attrs={},...kids)=>{const e=document.createElement(tag);for(const[k,v]of Object.entries(attrs||{})){if(k==='class')e.className=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(v!==false&&v!=null)e.setAttribute(k,v===true?'':v)}for(const k of kids.flat())if(k!=null&&k!==false)e.append(k.nodeType?k:document.createTextNode(String(k)));return e};
const SVG=p=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.innerHTML=p;return s};
const ICON={today:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',upcoming:'<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',focus:'<path d="M13 3 5 13h6l-1 8 8-10h-6z"/>',boards:'<rect x="3.5" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="16.5" y="4" width="4" height="7" rx="1.5"/>',log:'<path d="M5 4h11l3 3v13H5z"/><path d="M9 10h6M9 14h6M9 18h3"/>',later:'<rect x="3.5" y="4" width="17" height="5" rx="1.5"/><path d="M5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9M10 13h4"/>',money:'<rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5v5M17.5 9.5v5"/>',recurring:'<path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/>'};
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const STATUSES=['Not started','Live','Behind','Blocked','Done'],PRIOS=['Low','Medium','High','Critical'],PRANK={Critical:0,High:1,Medium:2,Low:3};
const EFF=[{k:'easy',name:'Easy',time:'~10 min'},{k:'medium',name:'Medium',time:'~1 hour'},{k:'big',name:'Big',time:'3 hours +'}];
const WD=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],WDL=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],MO=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
let APPTZ=(()=>{try{return localStorage.getItem('stacks-tz')||''}catch(e){return ''}})();
const devTZ=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}catch(e){return 'UTC'}};
const curTZ=()=>APPTZ||devTZ();
function wall(ms=Date.now()){if(!APPTZ)return new Date(ms);try{return new Date(new Date(ms).toLocaleString('en-US',{timeZone:APPTZ}))}catch(e){return new Date(ms)}}
function localDate(d=new Date()){const w=wall(d.getTime());return w.getFullYear()+'-'+String(w.getMonth()+1).padStart(2,'0')+'-'+String(w.getDate()).padStart(2,'0')}
const dayStartMs=()=>{const w=wall();return Date.now()-((w.getHours()*60+w.getMinutes())*60+w.getSeconds())*1000-w.getMilliseconds()};
function ord(s){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s||''));return m?Date.UTC(+m[1],+m[2]-1,+m[3])/864e5:null}
function fromOrd(n){return new Date(n*864e5).toISOString().slice(0,10)}
const addDays=(s,n)=>fromOrd(ord(s)+n);
const daysUntil=s=>{const a=ord(s);return a==null?null:a-ord(localDate())};
const wdOf=s=>new Date(ord(s)*864e5).getUTCDay();
const prettyDate=s=>{const d=new Date(ord(s)*864e5);return d.getUTCDate()+' '+MO[d.getUTCMonth()]};
function dueLabel(s){const n=daysUntil(s);if(n==null)return'';if(n<-1)return(-n)+' days overdue';if(n===-1)return'Yesterday';if(n===0)return'Today';if(n===1)return'Tomorrow';if(n<7)return WD[wdOf(s)];return prettyDate(s)}
const nextWeekday=(wd,today=localDate())=>{let d=(wd-wdOf(today)+7)%7;if(d===0)d=7;return addDays(today,d)};
const firstLink=v=>String(v||'').split(/\r?\n/).map(x=>x.trim()).find(x=>/^https?:\/\/\S+$/i.test(x))||'';
const short=s=>{s=String(s);return s.length>34?s.slice(0,32)+'…':s};
const when=ms=>{if(!ms)return'';const d=wall(ms),ds=localDate(new Date(ms)),n=daysUntil(ds);return(n===0?'Today':n===-1?'Yesterday':prettyDate(ds))+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};

/* ───────── state ───────── */
const S={lists:new Map(),tasks:new Map(),rules:new Map(),activity:new Map(),claims:new Map(),server:{},pending:{},loaded:false};
const UI={bwhen:(()=>{try{return localStorage.getItem('stacks-bwhen')||'all'}catch(e){return 'all'}})(),bgroup:(()=>{try{return localStorage.getItem('stacks-bgroup')||'board'}catch(e){return 'board'}})(),fmode:(()=>{try{return localStorage.getItem('stacks-fmode')||'matrix'}catch(e){return'matrix'}})(),density:(()=>{try{return localStorage.getItem('stacks-density')||'simple'}catch(e){return'simple'}})(),view:'today',todaySeg:'today',boardSel:null,focus:null,query:'',doneOpen:{},showAllUnsized:false};
let store=null,user=null,renderQ=false,undoFn=null,toastT=0,suppressClick=0;
const isDesk=()=>matchMedia('(min-width:900px)').matches;

/* model */
const lists=()=>[...S.lists.values()].filter(l=>!l.archived).sort((a,b)=>(a.position||0)-(b.position||0));
const inbox=()=>lists().find(l=>l.inbox)||lists().find(l=>String(l.name).toLowerCase()==='inbox')||null;
const boards=()=>{const ib=inbox();return lists().filter(l=>l!==ib)};
const listName=id=>{const ib=inbox();if(ib&&id===ib.id)return'Loose';return S.lists.get(id)?.name||'—'};
const liveAll=()=>{const ok=new Set(lists().map(l=>l.id));return[...S.tasks.values()].filter(t=>!t.archived&&ok.has(t.listId))};
const liveTasks=()=>liveAll().filter(t=>!t.later);
const laterTasks=()=>liveAll().filter(t=>t.later&&!t.done);
const openTasks=()=>liveTasks().filter(t=>!t.done);
const byDue=(a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999')||(PRANK[a.priority]??2)-(PRANK[b.priority]??2)||(a.position||0)-(b.position||0);
const byPos=(a,b)=>(a.position||0)-(b.position||0)||(a.createdAt||0)-(b.createdAt||0);

/* ───────── writes ───────── */
function log(action,t,extra={}){const id='activity_'+rid();store.put('activity',id,{taskId:t?t.id:'',action,from:'',to:t?t.title:'',details:'',at:Date.now(),...extra});return id}
function maxPos(listId){let m=0;for(const t of S.tasks.values())if(t.listId===listId)m=Math.max(m,t.position||0);return m}
function createTask(f){
  let listId=f.listId&&S.lists.has(f.listId)?f.listId:inbox()?.id;
  if(!listId){const ib=ensureInbox();listId=ib.id}
  const now=Date.now(),id=f.id||'task_'+rid();
  const t={title:f.title,description:f.description||'',listId,position:maxPos(listId)+1000,priority:f.priority||'Medium',dueDate:f.dueDate||'',links:f.links||'',labels:f.labels||'',
    effort:f.effort||'',done:false,completedAt:0,archived:false,createdAt:now,updatedAt:now,source:f.source||'App',externalKey:f.externalKey||'',checklist:[],comments:[]};
  S.tasks.set(id,{id,...t});store.put('tasks',id,t);log('create',{id,...t});schedule();return{id,...t};
}
function patchTask(t,p,action){const d={...p,updatedAt:Date.now()};S.tasks.set(t.id,{...t,...d});store.patch('tasks',t.id,d);if(action)log(action,{...t,...p});schedule()}
function setDone(t,done,quiet){
  let aid=null;
  patchTask(t,{done,completedAt:done?Date.now():0});
  if(done)aid=log('completed',t,{from:listName(t.listId),details:t.description||''});else log('reopen',t);
  if(quiet)return;
  if(done)toast('Done: '+short(t.title),()=>{patchTask(S.tasks.get(t.id)||t,{done:false,completedAt:0});if(aid)store.del('activity',aid)});
  else toast('Reopened: '+short(t.title));
}
function snooze(t){const today=localDate(),prev=t.dueDate||'',next=!prev||prev<=today?addDays(today,1):addDays(prev,1);patchTask(t,{dueDate:next});toast('Snoozed to '+dueLabel(next).toLowerCase(),()=>patchTask(S.tasks.get(t.id)||t,{dueDate:prev}))}
function archiveTask(t){patchTask(t,{archived:true},'archive');toast('Archived',()=>patchTask(S.tasks.get(t.id)||t,{archived:false},'restore'))}
function moveTask(t,listId,beforeId){
  const sib=liveTasks().filter(x=>x.listId===listId&&x.id!==t.id&&!x.done).sort(byPos);
  let pos;const i=beforeId?sib.findIndex(x=>x.id===beforeId):-1;
  if(i<0)pos=(sib.length?sib[sib.length-1].position||0:0)+1000;
  else{const prev=i>0?sib[i-1].position||0:(sib[i].position||0)-2000;pos=(prev+(sib[i].position||0))/2}
  const moved=t.listId!==listId;patchTask(t,{listId,position:pos},moved?null:null);
  if(moved)log('move',t,{from:listName(t.listId),to:listName(listId),details:t.title});
}
function ensureInbox(){let ib=inbox();if(ib)return ib;const id='list_inbox';const l={name:'Inbox',inbox:true,position:0,status:'Not started',archived:false};S.lists.set(id,{id,...l});store.put('lists',id,l);return{id,...l}}
function addBoard(name){const pos=Math.max(0,...lists().map(l=>l.position||0))+1000,id='list_'+rid(),l={name,position:pos,status:'Not started',archived:false,completedAt:0};S.lists.set(id,{id,...l});store.put('lists',id,l);schedule();return id}
function patchList(l,p){S.lists.set(l.id,{...l,...p});store.patch('lists',l.id,p);schedule()}
function setStatus(l,s){patchList(l,{status:s,completedAt:s==='Done'?Date.now():0})}
function moveBoard(l,dir){const bs=boards(),i=bs.indexOf(l),j=i+dir;if(j<0||j>=bs.length)return;const a=bs[j].position||0,b=l.position||0;patchList(l,{position:a});patchList(bs[j],{position:b===a?a+1:b})}
function archiveBoard(l){
  const open=liveTasks().filter(t=>t.listId===l.id&&!t.done),ib=ensureInbox();
  open.forEach(t=>patchTask(t,{listId:ib.id,position:maxPos(ib.id)+1000}));
  patchList(l,{archived:true});if(UI.boardSel===l.id)UI.boardSel=null;
  toast('Archived '+short(l.name)+(open.length?' · '+open.length+' open moved to Loose':''),()=>{patchList(S.lists.get(l.id)||l,{archived:false});open.forEach(t=>patchTask(S.tasks.get(t.id)||t,{listId:l.id}))});
}

/* ───────── recurring ───────── */
const fmt=(tz,o)=>new Intl.DateTimeFormat('en-CA',{timeZone:tz,...o});
function tzDate(d,tz){try{return fmt(tz,{year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}catch(e){return localDate(d)}}
function tzTime(d,tz){try{return new Intl.DateTimeFormat('en-GB',{timeZone:tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d)}catch(e){return d.toTimeString().slice(0,5)}}
const recentlyMade=new Set();
function runRecurring(){
  if(!S.server.tasks||!S.server.rules||!S.server.lists)return;
  const keys=new Set([...S.tasks.values()].map(t=>t.externalKey).filter(Boolean)),now=new Date();
  for(const r of S.rules.values()){
    if(!r.enabled||!r.title)continue;const tz=curTZ(),days=String(r.days||'').split(',').map(x=>x.trim());
    const minDate=r.createdAt?tzDate(new Date(r.createdAt),tz):r.lastRun?tzDate(new Date(r.lastRun),tz):tzDate(now,tz);
    for(let d=0;d<7;d++){
      const at=new Date(now.getTime()-d*864e5),date=tzDate(at,tz),wd=WDL[new Date(ord(date)*864e5).getUTCDay()];
      if(r.cadence==='Weekly'&&!days.includes(wd))continue;
      if(d===0&&tzTime(now,tz)<(r.time||'00:00'))continue;
      if(date<minDate)break;
      const key='recurrence:'+r.id+':'+date,id='task_recur_'+r.id.replace(/^rule_/,'').replace(/[^\w-]/g,'')+'_'+date.replace(/-/g,'');
      if(keys.has(key)||S.tasks.has(id)||recentlyMade.has(id))break;
      recentlyMade.add(id);
      createTask({id,title:r.title,description:r.description||'',listId:inbox()?.id,priority:r.priority||'High',dueDate:date,links:r.link||'',source:'Recurring',externalKey:key});
      store.patch('rules',r.id,{lastRun:Date.now()});
      break;
    }
  }
}

/* ───────── quick add parsing ───────── */
function parseQuick(raw){
  let s=' '+raw+' ',due='',prio='',listId='',board='',effort='';const today=localDate();
  const take=re=>{const m=re.exec(s);if(m)s=s.slice(0,m.index)+' '+s.slice(m.index+m[0].length);return m};let m;
  if(m=take(/\s(!{2,3})(?=\s)/))prio=m[1].length===3?'Critical':'High';
  else if(m=take(/\s!(crit(?:ical)?|c|high|h|med(?:ium)?|m|low|l)(?=\s)/i))prio={c:'Critical',h:'High',m:'Medium',l:'Low'}[m[1][0].toLowerCase()];
  const hi=s.indexOf(' #');
  if(hi>=0){const rest=s.slice(hi+2),all=[inbox(),...boards()].filter(Boolean),nm=l=>l===inbox()?'loose':String(l.name).toLowerCase();
    let hit=all.slice().sort((a,b)=>nm(b).length-nm(a).length).find(l=>rest.toLowerCase().startsWith(nm(l))&&/^(\s|$)/.test(rest.slice(nm(l).length))),len=hit?nm(hit).length:0;
    if(!hit){const w=(/^\S+/.exec(rest)||[''])[0].toLowerCase();if(w){hit=all.find(l=>nm(l).startsWith(w))||all.find(l=>nm(l).includes(w));len=w.length}}
    if(hit){listId=hit.id;board=hit===inbox()?'Loose':hit.name;s=s.slice(0,hi)+' '+rest.slice(len)}}
  if(m=take(/\s~(e|easy|m|med|medium|b|big)(?=\s)/i))effort={e:'easy',m:'medium',b:'big'}[m[1][0].toLowerCase()];
  else if(m=take(/\s(\d+(?:[.,]\d+)?)\s*(m|min|mins|h|hr|hrs)(?=\s)/i)){const n=parseFloat(m[1].replace(',','.'))*(/^h/i.test(m[2])?60:1);effort=n<=20?'easy':n<=120?'medium':'big'}
  const days={sun:0,sunday:0,so:0,sonntag:0,mon:1,monday:1,mo:1,montag:1,tue:2,tues:2,tuesday:2,di:2,dienstag:2,wed:3,wednesday:3,mi:3,mittwoch:3,thu:4,thur:4,thurs:4,thursday:4,do:4,donnerstag:4,fri:5,friday:5,fr:5,freitag:5,sat:6,saturday:6,sa:6,samstag:6};
  if(take(/\s(?:today|tod|heute)(?=\s)/i))due=today;
  else if(take(/\s(?:tomorrow|tmrw?|tmr|morgen)(?=\s)/i))due=addDays(today,1);
  else if(take(/\s(?:day after tomorrow|übermorgen)(?=\s)/i))due=addDays(today,2);
  else if(m=take(/\sin\s+(\d{1,3})\s*(d|days?|w|weeks?|tage?n?|wochen?)(?=\s)/i))due=addDays(today,(+m[1])*(/^w/i.test(m[2])?7:1));
  else if(take(/\s(?:next week|nächste woche)(?=\s)/i))due=nextWeekday(1,today);
  else if(m=take(/\s(?:on\s+|next\s+)?(sunday|sonntag|sun|monday|montag|mon|tuesday|tues|tue|dienstag|wednesday|mittwoch|wed|thursday|thurs|thur|thu|donnerstag|friday|freitag|fri|saturday|samstag|sat)(?=\s)/i))due=nextWeekday(days[m[1].toLowerCase()],today);
  else if(m=take(/\s(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?\.?(?=\s)/)){const dd=+m[1],mm=+m[2],yy=m[3]?(+m[3]<100?2000+ +m[3]:+m[3]):+today.slice(0,4);let c=`${yy}-${String(mm).padStart(2,'0')}-${String(dd).padStart(2,'0')}`;if(ord(c)!=null&&fromOrd(ord(c))===c){if(!m[3]&&c<today)c=`${yy+1}${c.slice(4)}`;due=c}else s+=' '+m[0]}
  else if(m=take(/\s(\d{4}-\d{2}-\d{2})(?=\s)/)){if(ord(m[1])!=null)due=m[1]}
  return{title:s.replace(/\s+/g,' ').trim(),due,prio,listId,board,effort};
}
function previewChips(p){return[p.board?E('span',{class:'chip'},'▦ '+p.board):null,p.due?E('span',{class:'chip'},'◷ '+dueLabel(p.due)+(daysUntil(p.due)>1&&daysUntil(p.due)<7?' '+prettyDate(p.due):'')):null,p.prio?E('span',{class:'chip'},'⚑ '+p.prio):null,p.effort?E('span',{class:'chip'},'⚡ '+EFF.find(e=>e.k===p.effort).name):null]}
function addFromQuick(raw,defaults={}){
  const p=parseQuick(raw);if(!p.title)return null;
  const t=createTask({title:p.title,dueDate:p.due||defaults.dueDate||'',priority:p.prio||'Medium',listId:p.listId||defaults.listId,effort:p.effort||defaults.effort||''});
  toast('Added to '+listName(t.listId)+(p.due?' · '+dueLabel(p.due).toLowerCase():''));return t;
}

/* ───────── UI bits ───────── */
function toast(text,undo){clearTimeout(toastT);$('#toastText').textContent=text;undoFn=undo||null;$('#toastUndo').hidden=!undo;$('#toast').classList.add('show');toastT=setTimeout(()=>{$('#toast').classList.remove('show');undoFn=null},4500)}
$('#toastUndo').onclick=()=>{const f=undoFn;undoFn=null;$('#toast').classList.remove('show');if(f)f()};
window.addEventListener('store-error',e=>toast('⚠︎ '+(e.detail?.code||e.detail?.message||'Sync error')));
function schedule(){if(renderQ)return;renderQ=true;requestAnimationFrame(()=>{renderQ=false;render()})}

function card(t,{showBoard=true,triage=false,drag=false}={}){
  const done=!!t.done,n=daysUntil(t.dueDate),dueCls=n==null?'':n<0?'red':n===0?'amber':'',link=firstLink(t.links),chk=t.checklist||[],cdone=chk.filter(c=>c.done).length,eff=EFF.find(e=>e.k===t.effort);
  const tick=E('button',{type:'button',class:'tick p-'+String(t.priority||'medium').toLowerCase()+(done?' on':''),'aria-label':done?'Reopen':'Complete',onclick:e=>{e.stopPropagation();const b=e.currentTarget;b.classList.add('on','pop');if(done){setDone(t,false);return}const w=b.closest('.swipe');setTimeout(()=>{if(w)collapse(w,()=>setDone(t,true));else setDone(t,true)},220)}},'✓');
  const meta=E('div',{class:'meta'},
    showBoard?E('span',{class:'chip'},listName(t.listId)):null,
    t.dueDate?E('span',{class:'chip '+dueCls},dueLabel(t.dueDate)):null,
    (t.priority==='High'||t.priority==='Critical')?E('span',{class:'chip red'},PNAME[t.priority]):null,
    eff?E('span',{class:'chip eff-'+eff.k},eff.name):null,
    t.source==='Recurring'?E('span',{class:'chip'},'↻ repeats'):null,
    chk.length?E('span',{class:'chip'+(cdone===chk.length?' amber':'')},'☑ '+cdone+'/'+chk.length):null,
    (t.comments||[]).length?E('span',{class:'chip'},'💬 '+t.comments.length):null,
    link?E('a',{class:'chip link',href:link,target:'_blank',rel:'noopener',onclick:e=>e.stopPropagation()},'↗ link'):null);
  const tri=triage?E('div',{class:'triage'},EFF.map(e=>E('button',{type:'button',class:e.k,onclick:ev=>{ev.stopPropagation();patchTask(t,{effort:e.k})}},e.name))):
    arguments[1]?.later?E('div',{class:'triage'},E('button',{type:'button',onclick:ev=>{ev.stopPropagation();patchTask(t,{later:false,dueDate:localDate()});toast('Moved to today')}},'Do today'),E('button',{type:'button',onclick:ev=>{ev.stopPropagation();patchTask(t,{later:false});toast('Back on '+listName(t.listId))}},'Bring back'),E('button',{type:'button',onclick:ev=>{ev.stopPropagation();archiveTask(t)}},'Archive')):
    arguments[1]?.pull?E('div',{class:'triage'},E('button',{type:'button',onclick:ev=>{ev.stopPropagation();patchTask(t,{dueDate:localDate()});toast('Added to today')}},'＋ Do today')):null;
  const D=UI.density;let info=null;
  if(D==='full')info=meta.children.length?meta:null;
  else if(D==='simple'){const bits=[showBoard?E('span',{},listName(t.listId)):null,t.dueDate?E('span',{class:'due '+dueCls},dueLabel(t.dueDate)):null,chk.length?E('span',{},'☑ '+cdone+'/'+chk.length):null,link?E('a',{href:link,target:'_blank',rel:'noopener',class:'lnk',onclick:e=>e.stopPropagation(),'aria-label':'Open link'},'↗'):null].filter(Boolean);
    if(bits.length||eff)info=E('div',{class:'line'},eff?E('i',{class:'edot '+eff.k,title:eff.name+' · '+eff.time}):null,bits.flatMap((b,i)=>i?[E('span',{class:'sep'},'·'),b]:[b]))}
  const c=E('div',{class:'card d-'+D+(done?' is-done':''),role:'button',tabindex:0,'data-id':t.id},tick,E('div',{class:'card-body'},E('div',{class:'card-title'},t.title),D==='full'&&t.description&&!done?E('div',{class:'card-desc'},t.description):null,info,tri));
  const w=E('div',{class:'swipe'+(done?' done-row':''),'data-id':t.id},c);
  wireCard(w,c,t,drag);return w;
}
function collapse(w,done){w.style.maxHeight=w.offsetHeight+'px';w.classList.add('leaving');requestAnimationFrame(()=>requestAnimationFrame(()=>{w.style.maxHeight='0px'}));setTimeout(done,280)}
function wireCard(w,c,t,drag){
  let sx=0,sy=0,dx=0,pid=null,lock=null,start=0,mouse=false;const TH=()=>Math.min(110,innerWidth*.28);
  const reset=()=>{c.classList.add('snap');c.style.transform='';w.classList.remove('dir-r','dir-l','go-r','go-l');pid=null;lock=null};
  let lp=null;
  c.addEventListener('pointerdown',e=>{if(e.target.closest('button,a')||pid!==null)return;mouse=e.pointerType==='mouse';if(mouse&&e.button!==0)return;pid=e.pointerId;sx=e.clientX;sy=e.clientY;dx=0;lock=null;start=Date.now();c.classList.remove('snap');
    if(mouse&&drag)startDrag(e,w,t);
    else if(!mouse&&drag){clearTimeout(lp);lp=setTimeout(()=>{if(lock!==null||pid===null)return;lock='drag';pid=null;try{navigator.vibrate&&navigator.vibrate(12)}catch(_){}startDrag({clientX:sx,clientY:sy},w,t,true)},380)}});
  c.addEventListener('pointermove',e=>{if(lp&&Math.hypot(e.clientX-sx,e.clientY-sy)>9){clearTimeout(lp);lp=null}},{capture:true});
  c.addEventListener('pointerup',()=>{clearTimeout(lp);lp=null},{capture:true});
  c.addEventListener('contextmenu',e=>{if(drag)e.preventDefault()});
  c.addEventListener('pointermove',e=>{if(e.pointerId!==pid||mouse)return;const x=e.clientX-sx,y=e.clientY-sy;
    if(lock===null&&(Math.abs(x)>9||Math.abs(y)>9)){lock=Math.abs(x)>Math.abs(y)*1.15?'h':'v';if(lock==='h')try{c.setPointerCapture(pid)}catch(_){}}
    if(lock!=='h')return;e.preventDefault();dx=x<0&&t.done?x/4:x;c.style.transform=`translateX(${Math.sign(dx)*Math.min(Math.abs(dx),innerWidth*.75)}px)`;
    w.classList.toggle('dir-r',dx>0);w.classList.toggle('dir-l',dx<0&&!t.done);w.classList.toggle('go-r',dx>TH());w.classList.toggle('go-l',dx<-TH()&&!t.done)});
  const end=e=>{if(e.pointerId!==pid)return;const l=lock,d=dx;
    if(l==='h'&&d>TH()){c.classList.add('snap');c.style.transform='translateX(105%)';pid=null;setTimeout(()=>collapse(w,()=>setDone(t,!t.done)),180);return}
    if(l==='h'&&d<-TH()&&!t.done){c.classList.add('snap');c.style.transform='translateX(-105%)';pid=null;setTimeout(()=>collapse(w,()=>snooze(t)),180);return}
    const tap=l===null&&e.type==='pointerup'&&Date.now()-start<700&&Date.now()>suppressClick&&Math.hypot(e.clientX-sx,e.clientY-sy)<6;reset();if(tap)openTask(t.id)};
  c.addEventListener('pointerup',end);c.addEventListener('pointercancel',end);
  c.addEventListener('keydown',e=>{if(e.key==='Enter')openTask(t.id)});
}
function section(title,items,opts={}){if(!items.length&&!opts.always)return null;const dz=opts.drop!==undefined?opts.drop:(opts.eff!==undefined?'eff:'+opts.eff:undefined);return E('section',{class:'section'+(dz!==undefined?' dropzone':'')+(opts.sclass?' '+opts.sclass:''),'data-drop':dz},E('div',{class:'sec-head'+(opts.cls?' '+opts.cls:'')},E('span',{class:'sec-title'},title),E('span',{class:'sec-count'},items.length),opts.action||null),items.map(t=>card(t,opts)),!items.length&&dz!==undefined?E('div',{class:'dropempty'},opts.emptyText||'Drop tasks here'):null)}
function ring(done,total){const r=28,C=2*Math.PI*r,p=total?done/total:1,s=SVG(`<circle class="track" cx="34" cy="34" r="${r}"/><circle class="fill" cx="34" cy="34" r="${r}" transform="rotate(-90 34 34)" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-p)}"/><text x="34" y="35">${Math.round(p*100)}%</text>`);s.setAttribute('viewBox','0 0 68 68');s.setAttribute('class','ring');return s}
function emptyState(icon,text){return E('div',{class:'empty'},E('div',{class:'empty-big'},icon),text)}

/* ───────── views ───────── */
function viewToday(){
  const today=localDate(),all=liveTasks(),open=all.filter(t=>!t.done).sort(byDue);
  const overdue=open.filter(t=>t.dueDate&&t.dueDate<today),dueToday=open.filter(t=>t.dueDate===today);
  const doneToday=all.filter(t=>t.done&&t.completedAt&&localDate(new Date(t.completedAt))===today);
  const focus=open.filter(t=>!t.dueDate&&(t.priority==='High'||t.priority==='Critical')).slice(0,6);
  const soon=open.filter(t=>t.dueDate>today&&daysUntil(t.dueDate)<=3);
  const total=overdue.length+dueToday.length+doneToday.length,left=overdue.length+dueToday.length;
  const big=!total?'Nothing due today':left===0?'All clear. Nice work.':left===1?'1 thing left today':left+' things left today';
  const sub=[overdue.length?overdue.length+' overdue':'',dueToday.length?dueToday.length+' due today':'',doneToday.length?doneToday.length+' done':''].filter(Boolean).join(' · ')||'Enjoy the space — or plan ahead';
  const out=[];if(store.mode==='firebase'&&S.server.tasks&&S.tasks.size===0)out.push(E('div',{class:'ov one'},importCard()));
  const pk=parkCard();if(pk)out.push(pk);
  out.push(overview(doneToday.length,total,left,overdue.length));
  const reps=staleRepeats();
  const tidy=reps.length?E('button',{class:'act',onclick:()=>tidyRepeats(reps)},'Tidy '+reps.length+' old repeats'):null;
  const left_=[section('Overdue',overdue,{cls:'overdue',action:tidy}),section('Today',dueToday),section('High priority, no date',focus)].filter(Boolean);
  const right_=[section('Next 3 days',soon),section('Done today',doneToday)].filter(Boolean);
  if(!left_.length)left_.push(emptyState('🌤',open.find(t=>t.dueDate>today)?'Next up: '+open.find(t=>t.dueDate>today).title:'No open tasks with a date.'));
  out.push(isDesk()?E('div',{class:'cols2'},E('div',{},left_),E('div',{},right_)):E('div',{},left_,right_));
  return out;
}
function countUp(el,to){const from=+(el.dataset.from||0);if(from===to||matchMedia('(prefers-reduced-motion: reduce)').matches){el.textContent=to;return}const t0=performance.now(),dur=700;const step=n=>{const p=Math.min(1,(n-t0)/dur),e=1-Math.pow(1-p,3);el.textContent=Math.round(from+(to-from)*e);if(p<1)requestAnimationFrame(step)};requestAnimationFrame(step)}
function overview(done,total,left,overdue){
  const today=localDate(),monday=addDays(today,-((wdOf(today)+6)%7)),per=new Map();
  for(const t of S.tasks.values())if(t.done&&t.completedAt){const d=localDate(new Date(t.completedAt));per.set(d,(per.get(d)||0)+1)}
  const week=[...Array(7)].map((_,i)=>{const d=addDays(monday,i);return{d,n:per.get(d)||0}});
  const wk=week.reduce((a,x)=>a+x.n,0),last=[...Array(7)].reduce((a,_,i)=>a+(per.get(addDays(monday,i-7))||0),0),max=Math.max(4,...week.map(x=>x.n));
  let streak=0,d=(per.get(today)||0)?today:addDays(today,-1);while((per.get(d)||0)>0){streak++;d=addDays(d,-1)}
  const pct=total?Math.round(done/total*100):0,diff=wk-last;
  const todayCard=E('div',{class:'ovc'},E('div',{class:'ovk'},'Progress today'),
    E('div',{class:'ovbig'},total?[(()=>{const n=E('span',{},String(UI.lastDone??0));n.dataset.from=UI.lastDone??0;requestAnimationFrame(()=>countUp(n,done));UI.lastDone=done;return n})(),E('small',{},' / '+total+' done')]:'Free day'),
    E('div',{class:'bar'},(()=>{const to=total?Math.max(pct,done?4:0):0,i=E('i',{style:'width:'+(UI.lastPct??0)+'%'});requestAnimationFrame(()=>requestAnimationFrame(()=>{i.style.width=to+'%'}));UI.lastPct=to;return i})()),
    E('div',{class:'ovsub'},!total?'Nothing due — plan ahead or pick something from Focus':left===0?'All done for today. Nice.':left+' to go'+(overdue?' · '+overdue+' overdue':'')));
  const weekCard=E('div',{class:'ovc'},E('div',{class:'ovrow'},E('div',{},E('div',{class:'ovk'},'This week'),E('div',{class:'ovbig'},(()=>{const n=E('span',{},String(UI.lastWk??0));n.dataset.from=UI.lastWk??0;requestAnimationFrame(()=>countUp(n,wk));UI.lastWk=wk;return n})(),E('small',{},' done'))),
      E('div',{class:'ovside'},last||wk?E('span',{class:'delta'+(diff>0?' up':diff<0?' down':'')},(diff>0?'+':'')+diff+' vs last week'):null,streak>1?E('span',{class:'delta'},streak+'-day streak'):null)),
    E('div',{class:'wk'},week.map((x,i)=>E('div',{class:x.d===today?'today':x.d>today?'future':''},E('b',{},x.n||''),E('i',{style:'--h:'+(x.n?Math.max(10,x.n/max*100):4)+'%;--d:'+i}),E('span',{},'MTWTFSS'[(wdOf(x.d)+6)%7])))));
  return E('div',{class:'ov'},todayCard,weekCard);
}
function parkOld(){
  const cut=dayStartMs();const list=openTasks().filter(t=>(t.createdAt||0)<cut);
  list.forEach(t=>patchTask(t,{later:true}));try{localStorage.setItem('stacks-parked','1')}catch(e){}
  toast(list.length+' tasks put aside in Later',()=>list.forEach(t=>patchTask(S.tasks.get(t.id)||t,{later:false})));
}
function parkCard(){
  const cut=dayStartMs();const n=openTasks().filter(t=>(t.createdAt||0)<cut).length;
  let seen=false;try{seen=localStorage.getItem('stacks-parked')==='1'}catch(e){}
  if(seen||n<8)return null;
  return E('div',{class:'ov one'},E('div',{class:'ovc'},E('div',{class:'ovk'},'Fresh start'),E('div',{class:'imp-t'},n+' older tasks came over from the old Stacks'),E('p',{class:'hint'},'Put them aside in “Later” and sort them when you have time. Today, Focus and your boards start clean.'),
    E('div',{class:'actions'},E('button',{class:'pill flame',onclick:parkOld},'Put '+n+' aside for later'),E('button',{class:'pill',style:'flex:none;margin-top:10px',onclick:()=>{try{localStorage.setItem('stacks-parked','1')}catch(e){}schedule()}},'Keep them'))));
}
function viewLater(){
  const list=laterTasks().sort((a,b)=>listName(a.listId).localeCompare(listName(b.listId))||byDue(a,b));
  if(!list.length)return[emptyState('🗂','Nothing set aside. Open any task and tap “Later” to park it here.')];
  const groups=new Map();list.forEach(t=>{const k=listName(t.listId);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(t)});
  const head=E('div',{class:'section'},E('p',{class:'hint',style:'margin:0 4px 12px'},list.length+' tasks parked. They stay out of Today, Focus and your boards until you bring them back.'),
    E('div',{class:'actions',style:'margin:0 0 6px'},E('button',{class:'pill',onclick:()=>{list.forEach(t=>patchTask(t,{later:false}));toast('Brought back '+list.length+' tasks',()=>list.forEach(t=>patchTask(S.tasks.get(t.id)||t,{later:true})))}},'Bring all back'),E('button',{class:'pill',onclick:()=>{list.forEach(t=>patchTask(t,{archived:true}));toast('Archived '+list.length+' tasks',()=>list.forEach(t=>patchTask(S.tasks.get(t.id)||t,{archived:false})))}},'Archive all')));
  return[head,...[...groups].map(([k,v])=>section(k,v,{showBoard:false,later:true}))];
}
function staleRepeats(){
  const groups=new Map();openTasks().filter(t=>t.source==='Recurring').forEach(t=>{const k=(String(t.externalKey||'').split(':')[1])||t.title;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(t)});
  const old=[];groups.forEach(a=>{a.sort((x,y)=>(y.dueDate||'').localeCompare(x.dueDate||''));old.push(...a.slice(1))});return old;
}
function tidyRepeats(list){list.forEach(t=>patchTask(t,{archived:true}));toast('Archived '+list.length+' old repeats — kept the latest of each',()=>list.forEach(t=>patchTask(S.tasks.get(t.id)||t,{archived:false})))}
function viewUpcoming(){
  const today=localDate(),open=openTasks().sort(byDue),groups=new Map();
  open.filter(t=>t.dueDate&&t.dueDate>today).forEach(t=>{const n=daysUntil(t.dueDate),k=n===1?'Tomorrow':n<7?WD[wdOf(t.dueDate)]+' '+prettyDate(t.dueDate):n<14?'Next week':n<31?'Later this month':'Later';if(!groups.has(k))groups.set(k,[]);groups.get(k).push(t)});
  const out=[...groups].map(([k,v])=>section(k,v));out.push(section('No date',open.filter(t=>!t.dueDate)));
  const r=out.filter(Boolean);return r.length?r:[emptyState('🗓','Nothing upcoming.')];
}
const important=t=>t.priority==='High'||t.priority==='Critical';
const MX=[{k:'qw',name:'Quick wins',sub:'High priority · quick',icon:'⚡',pc:'high'},{k:'bb',name:'Big rocks',sub:'High priority · takes time',icon:'⛰',pc:'high'},{k:'fi',name:'Fill-ins',sub:'Lower priority · quick',icon:'☕',pc:'low'},{k:'lt',name:'Later / break down',sub:'Lower priority · takes time',icon:'🧩',pc:'low'}];
const PR=[{k:'must',name:'High priority',short:'High',sub:'Do these first',pc:'high'},{k:'should',name:'Low priority',short:'Low',sub:'When there’s time',pc:'low'},{k:'could',name:'Nice to have',short:'Nice to have',sub:'If you feel like it',pc:'nice'}];
const PNAME={Critical:'Urgent',High:'High priority',Medium:'Low priority',Low:'Nice to have'},PSHORT={Critical:'Urgent',High:'High',Medium:'Low',Low:'Nice to have'};
const prioGroup=t=>important(t)?'must':t.priority==='Low'?'could':'should';
function mxOf(t){if(!t.effort)return null;const q=t.effort==='easy';return important(t)?(q?'qw':'bb'):(q?'fi':'lt')}
function applyZone(t,z){
  const[kind,v]=z.split(':'),prev={effort:t.effort||'',priority:t.priority||'Medium'},p={};
  if(kind==='list'){if(t.listId===v)return;const from=t.listId;moveTask(t,v,null);toast('Moved to '+listName(v),()=>moveTask(S.tasks.get(t.id)||t,from,null));return}
  const imp=()=>t.priority==='Critical'?'Critical':'High',unimp=()=>important(t)?'Medium':(t.priority||'Medium');
  if(kind==='eff')p.effort=v;
  else if(kind==='prio')p.priority=v==='must'?imp():v==='should'?'Medium':'Low';
  else if(kind==='mx'){if(v==='qw'){p.priority=imp();p.effort='easy'}else if(v==='bb'){p.priority=imp();p.effort=t.effort==='medium'||t.effort==='big'?t.effort:'medium'}
    else if(v==='fi'){p.priority=unimp();p.effort='easy'}else{p.priority=unimp();p.effort=t.effort==='medium'||t.effort==='big'?t.effort:'big'}}
  if(Object.entries(p).every(([k,x])=>(t[k]||'')===(x||'')))return;
  patchTask(t,p);const e=EFF.find(x=>x.k===(p.effort??t.effort));
  const label=kind==='mx'?MX.find(x=>x.k===v).name:kind==='prio'?PR.find(x=>x.k===v).name:(e?e.name+' · '+e.time:'Not sized');
  toast('Moved to '+label,()=>patchTask(S.tasks.get(t.id)||t,prev));
}
function dayBar(open){
  const now=wall(),start=8,end=22,h=now.getHours()+now.getMinutes()/60,dayPct=Math.max(0,Math.min(100,(h-start)/(end-start)*100));
  const today=localDate(),done=liveAll().filter(t=>t.done&&t.completedAt&&localDate(new Date(t.completedAt))===today).length,total=open.length+done,donePct=total?done/total*100:0;
  const left=Math.max(0,end-h),hrs=Math.floor(left),mins=Math.round((left-hrs)*60);
  let mood,cls='';
  if(!total){mood=h<start?'Good morning. The day hasn’t started yet.':h>=end?'Day’s done. Rest up.':'Nothing planned. Enjoy the space.'}
  else if(done===total){mood='Everything done. What a day.';cls='win'}
  else if(donePct>=dayPct){mood='Ahead of the clock. Keep it going.';cls='ahead'}
  else{const need=Math.ceil(total*dayPct/100)-done;mood='Behind the clock by '+need+' task'+(need>1?'s':'')+'. One quick win catches up.';cls='behind'}
  const dm=E('i',{class:'dmark',style:'left:'+dayPct+'%'});
  const fill=E('i',{class:'dfill',style:'width:'+(UI.lastDay??0)+'%'});requestAnimationFrame(()=>requestAnimationFrame(()=>{fill.style.width=donePct+'%'}));UI.lastDay=donePct;
  return E('div',{class:'daybar '+cls},
    E('div',{class:'dtop'},E('span',{class:'dk'},h>=end?'Day over':h<start?'Day starts at '+start+':00':hrs+'h '+mins+'m left today'),E('span',{class:'dv'},total?done+' / '+total+' done':'')),
    E('div',{class:'dtrack'},fill,dm,E('span',{class:'dsun',style:'left:'+dayPct+'%'},h>=18?'🌙':'☀︎')),
    E('div',{class:'dlabels'},E('span',{},start+':00'),E('span',{class:'dmood'},mood),E('span',{},end+':00')));
}
function viewFocus(){
  const today=localDate(),open=openTasks().filter(t=>t.dueDate&&t.dueDate<=today),mode=UI.fmode,f=UI.focus;
  const rank=(a,b)=>(PRANK[a.priority]??2)-(PRANK[b.priority]??2)||({easy:0,medium:1,big:2}[a.effort]??3)-({easy:0,medium:1,big:2}[b.effort]??3)||byDue(a,b)||(a.createdAt||0)-(b.createdAt||0);
  const out=[dayBar(open),E('div',{class:'fseg-wrap'},E('div',{class:'seg fseg'},[['matrix','Matrix'],['size','By size'],['prio','By priority']].map(([k,l])=>E('button',{class:mode===k?'on':'',onclick:()=>{UI.fmode=k;UI.focus=null;try{localStorage.setItem('stacks-fmode',k)}catch(e){}UI.enter=true;schedule()}},l))))];
  // next up: most important, then quickest
  const pool=open.filter(t=>mode!=='size'||!f||t.effort===f).sort(rank);
  if(!pool.some(t=>t.id===UI.pick))UI.pick=pool[0]?.id;
  const p=S.tasks.get(UI.pick);
  const nextCard=p?E('div',{class:'next'},E('div',{class:'k'},'Next up'),E('h2',{},p.title),E('div',{class:'meta'},EFF.find(x=>x.k===p.effort)?E('span',{class:'chip'},EFF.find(x=>x.k===p.effort).name):null,E('span',{class:'chip pchip p-'+String(p.priority||'Medium').toLowerCase()},PNAME[p.priority]||'Low priority'),E('span',{class:'chip'},listName(p.listId)),E('span',{class:'chip'},dueLabel(p.dueDate))),
    E('div',{class:'actions'},E('button',{class:'pill accent',onclick:()=>setDone(p,true)},'Mark done'),pool.length>1?E('button',{class:'pill',onclick:()=>{const o=pool.filter(x=>x.id!==p.id);UI.pick=o[Math.floor(Math.random()*o.length)].id;schedule()}},'Shuffle'):null,E('button',{class:'pill',onclick:()=>openTask(p.id)},'Open'))):null;
  if(!open.length){out.push(hint('Your plan for today is empty.'));
    const wins=openTasks().filter(t=>t.effort==='easy'||important(t)).sort(rank).slice(0,5);
    if(wins.length)out.push(section('Pull something into today',wins,{pull:true}));else out.push(emptyState('✨','Nothing planned for today. Give a task today’s date and it shows up here.'));return out}
  const dragTip=isDesk()?'Drag tasks between boxes to change them.':'Press and hold a task, then drag it to another box.';
  if(mode==='matrix'){
    out.push(hint(open.length+' on today’s plate · start top-left. '+dragTip));if(nextCard)out.push(nextCard);
    const boxes=MX.map(m=>section(m.icon+'  '+m.name,open.filter(t=>mxOf(t)===m.k).sort(rank),{drop:'mx:'+m.k,always:true,drag:true,sclass:'mx mx-'+m.k+' pc-'+m.pc,action:E('span',{class:'mx-sub'},m.sub),emptyText:'Nothing here'}));
    out.push(E('div',{class:'matrix'},boxes));
  }else if(mode==='prio'){
    out.push(hint(open.length+' on today’s plate, most important first. '+dragTip));if(nextCard)out.push(nextCard);
    const ptiles=E('div',{class:'tiles ptiles'+(UI.pfocus?' f':'')},PR.map(g=>E('button',{class:'tile pc-'+g.pc+(UI.pfocus===g.k?' on':''),'data-drop':'prio:'+g.k,onclick:()=>{if(Date.now()<suppressClick)return;UI.pfocus=UI.pfocus===g.k?null:g.k;schedule()}},E('i',{class:'pdot big pc-'+g.pc}),E('span',{class:'n'},open.filter(t=>prioGroup(t)===g.k).length),E('span',{},E('div',{class:'l'},isDesk()?g.name:g.short),E('div',{class:'t'},isDesk()?g.sub:'priority')))));
    out.splice(out.length-(nextCard?2:1),0,ptiles);
    const secs=PR.filter(g=>!UI.pfocus||UI.pfocus===g.k).map(g=>section(g.name,open.filter(t=>prioGroup(t)===g.k).sort(rank),{drop:'prio:'+g.k,always:true,drag:true,sclass:'pc-'+g.pc,action:E('span',{class:'mx-sub'},g.sub)}));
    out.push(isDesk()&&!UI.pfocus?E('div',{class:'cols3'},secs):E('div',{},secs));
  }else{
    const tiles=E('div',{class:'tiles'+(f?' f':'')},EFF.map(e=>E('button',{class:'tile '+e.k+(f===e.k?' on':''),'data-drop':'eff:'+e.k,onclick:()=>{if(Date.now()<suppressClick)return;UI.focus=UI.focus===e.k?null:e.k;schedule()}},E('i',{class:'edot '+e.k}),E('span',{class:'n'},open.filter(t=>t.effort===e.k).length),E('span',{},E('div',{class:'l'},e.name),E('div',{class:'t'},e.time)))));
    out.push(tiles,hint(f?'Got '+EFF.find(e=>e.k===f).time.replace('~','')+'? Here’s what fits today.':'Tap a block to see what fits the time you have. '+dragTip));if(nextCard)out.push(nextCard);
    const secs=(f?EFF.filter(e=>e.k===f):EFF).map(e=>section(e.name+' · '+e.time,open.filter(t=>t.effort===e.k).sort(rank),{drag:true,drop:'eff:'+e.k,always:true}));
    out.push(!f&&isDesk()?E('div',{class:'cols3'},secs):E('div',{},secs));
  }
  const uns=open.filter(t=>!t.effort).sort(rank);
  if(uns.length&&!(mode==='size'&&f))out.push(section('How long will these take?',uns,{triage:true,drag:true,drop:'eff:'}));
  return out;
}
function boardStats(l){const own=liveTasks().filter(t=>t.listId===l.id),open=own.filter(t=>!t.done).sort(byDue),today=localDate();return{own,open,done:own.filter(t=>t.done).sort((a,b)=>(b.completedAt||0)-(a.completedAt||0)),overdue:open.filter(t=>t.dueDate&&t.dueDate<today).length,next:open.find(t=>t.dueDate)}}
const hint=txt=>E('p',{class:'hint focus-hint'},txt);
const WHEN=[['all','All'],['today','Today'],['tomorrow','Tomorrow'],['week','This week'],['nodate','No date']];
function whenOk(t){const w=UI.bwhen||'all';if(w==='all')return true;const td=localDate(),d=t.dueDate||'';
  if(w==='nodate')return !d;if(!d)return false;if(w==='today')return d<=td;if(w==='tomorrow')return d===addDays(td,1);
  return d<=addDays(td,(7-wall().getDay())%7)}
function whenBar(){return E('div',{class:'whenbar'},WHEN.map(([k,l])=>E('button',{class:'wchip'+((UI.bwhen||'all')===k?' on':''),onclick:()=>{UI.bwhen=k;try{localStorage.setItem('stacks-bwhen',k)}catch(e){}schedule()}},l)))}
const BG=[['board','Boards'],['prio','Priority'],['size','Size']];
function groupSwitch(){return E('div',{class:'fseg-wrap bgroup'},E('div',{class:'seg fseg'},BG.map(([k,l])=>E('button',{class:(UI.bgroup||'board')===k?'on':'',onclick:()=>{UI.bgroup=k;try{localStorage.setItem('stacks-bgroup',k)}catch(e){}UI.enter=true;schedule()}},l))))}
function viewBoards(){const g=UI.bgroup||'board',top=E('div',{class:'btop'},groupSwitch(),whenBar());if(g!=='board')return[top,...viewGrouped(g)];const v=isDesk()?viewKanban():viewBoardsMobile();return[top,...(Array.isArray(v)?v:[v])]}
function viewGrouped(g){
  const open=openTasks().filter(whenOk),rank=(a,b)=>byDue(a,b);
  const tip=isDesk()?'Drag a task to another column to change its '+(g==='prio'?'priority':'size')+'.':'Press and hold a task, then drag it to another group.';
  const groups=g==='prio'?PR.map(x=>({drop:'prio:'+x.k,title:x.name,sub:x.sub,sclass:'pc-'+x.pc,items:open.filter(t=>prioGroup(t)===x.k)}))
    :[...EFF.map(e=>({drop:'eff:'+e.k,title:e.name,sub:e.time,sclass:'eg-'+e.k,items:open.filter(t=>t.effort===e.k)})),{drop:'eff:',title:'Not sized',sub:'How long?',sclass:'eg-none',items:open.filter(t=>!t.effort)}];
  const secs=groups.map(x=>section(x.title,x.items.sort(rank),{drop:x.drop,always:true,drag:true,showBoard:true,sclass:x.sclass+(isDesk()?' gcol':''),action:E('span',{class:'mx-sub'},x.sub)}));
  return[hint(open.length+' '+((UI.bwhen||'all')==='all'?'open tasks':WHEN.find(x=>x[0]===UI.bwhen)[1].toLowerCase()+' tasks')+' across all boards. '+tip),isDesk()?E('div',{class:'gboard g'+groups.length},secs):E('div',{},secs)];
}
function viewBoardsMobile(){
  const all=[inbox(),...boards()].filter(Boolean);
  const bar=E('div',{class:'board-bar'},all.map(l=>{const isLoose=l===inbox(),n=boardStats(l).open.filter(whenOk).length;return E('button',{class:'bchip','data-drop':'list:'+l.id,onclick:()=>{if(Date.now()<suppressClick)return;document.getElementById('bsec-'+l.id)?.scrollIntoView({behavior:'smooth',block:'start'})}},isLoose?null:E('span',{class:'bdot st-'+String(l.status||'Not started').replace(' ','')}),isLoose?'Loose':l.name,E('b',{},n))}),E('button',{class:'bchip add',onclick:newBoard},'＋ Board'),E('button',{class:'bchip add',onclick:()=>go('recurring')},'↻ Recurring'),laterTasks().length?E('button',{class:'bchip add',onclick:()=>go('later')},'🗂 Later ',E('b',{},laterTasks().length)):null,E('button',{class:'bchip add',onclick:()=>go('money')},'💶 Money back ',liveClaims().length?E('b',{},liveClaims().length):null));
  if(!all.length)return[bar,emptyState('▦','No boards yet.')];
  const fil=(UI.bwhen||'all')!=='all';
  const secs=all.map(l=>{const isLoose=l===inbox(),items=boardStats(l).open.filter(whenOk).sort(byPos);
    const act=E('span',{class:'bacts'},isLoose?null:E('span',{class:'bstat st-'+String(l.status||'Not started').replace(' ','')},l.status||'Not started'),E('button',{class:'bact',onclick:()=>openQuick(isLoose?'':l.name)},'＋'),isLoose?null:E('button',{class:'bact',onclick:e=>boardMenu(e,l)},'⋯'));
    const sec=section(isLoose?'Loose':l.name,items,{drop:'list:'+l.id,always:true,drag:true,showBoard:false,sclass:'bsec',action:act,emptyText:fil?'Nothing here':'Drop tasks here'});sec.id='bsec-'+l.id;return sec});
  return[bar,E('p',{class:'hint',style:'margin:0 22px 8px'},'Press and hold a task, then drag it to another board.'),...secs];
}
function viewKanban(){
  const all=[inbox(),...boards()].filter(Boolean);
  const cols=all.map(l=>{
    const isLoose=l===inbox(),st0=boardStats(l),fil=(UI.bwhen||'all')!=='all',st={...st0,open:st0.open.filter(whenOk),done:fil?[]:st0.done},cur=l.status||'Not started',o=UI.doneOpen[l.id];
    const sel=isLoose?null:E('select',{class:'st-'+cur.replace(' ',''),'aria-label':'Status',onchange:e=>setStatus(l,e.target.value)},STATUSES.map(s=>E('option',{selected:s===cur},s)));
    const menu=isLoose?null:E('button',{class:'menu',title:'Board options',onclick:e=>boardMenu(e,l)},'⋯');
    const add=E('form',{class:'col-add',onsubmit:e=>{e.preventDefault();const i=e.target.querySelector('input'),v=i.value.trim();if(v){addFromQuick(v,{listId:l.id});i.value=''}}},E('input',{placeholder:'＋ Add a task',autocomplete:'off'}));
    const body=E('div',{class:'col-body','data-list':l.id},st.open.sort(byPos).map(t=>card(t,{showBoard:false,drag:true})),!st.open.length?E('div',{class:'dropempty'},fil?'Nothing here':'Drop tasks here'):null,st.done.length?E('button',{class:'fold',onclick:()=>{UI.doneOpen[l.id]=!o;schedule()}},(o?'▾ ':'▸ ')+'Done ('+st.done.length+')'):null,o?st.done.map(t=>card(t,{showBoard:false})):null);
    return E('section',{class:'col','data-list':l.id,id:'col-'+l.id},E('div',{class:'col-head'},E('h3',{title:isLoose?'':'Click to rename',onclick:()=>!isLoose&&renameBoard(l)},isLoose?'Loose':l.name),E('span',{class:'cnt'},st.open.length),
      E('div',{class:'col-meta'},sel,E('span',{},st.next?'Next '+dueLabel(st.next.dueDate).toLowerCase():'No due date'),menu)),body,add);
  });
  return[E('div',{class:'kanban',id:'kanban'},cols,E('button',{class:'col add-col',onclick:newBoard},'＋ New board'))];
}
function boardMenu(e,l){
  const opts=[['Move '+(isDesk()?'left':'up'),()=>moveBoard(l,-1)],['Move '+(isDesk()?'right':'down'),()=>moveBoard(l,1)],['Rename',()=>renameBoard(l)],['Archive board',()=>archiveBoard(l)],...(isDesk()?[]:STATUSES.map(x=>[((l.status||'Not started')===x?'✓ ':'   ')+x,()=>setStatus(l,x)]))];
  $('#boardMenu')?.remove();const r=e.currentTarget.getBoundingClientRect();
  const m=E('div',{id:'boardMenu',style:`position:fixed;z-index:60;top:${r.bottom+4}px;left:${Math.min(r.left,innerWidth-180)}px;width:170px;padding:5px;border-radius:12px;background:var(--panel);box-shadow:0 12px 30px #0003;border:1px solid var(--line)`},opts.map(([t,f])=>E('button',{style:'display:block;width:100%;text-align:left;padding:8px 10px;border-radius:8px;font-weight:600;font-size:14px',onclick:()=>{m.remove();f()}},t)));
  document.body.append(m);setTimeout(()=>document.addEventListener('click',()=>m.remove(),{once:true}),0);
}
function logDate(a){return a.at?localDate(new Date(a.at)):''}
function viewLog(){
  let logs=[...S.activity.values()].filter(a=>a.action==='completed'||a.action==='Manual').sort((a,b)=>(b.at||0)-(a.at||0));
  if(UI.query){const q=UI.query.toLowerCase();logs=logs.filter(a=>[a.from,a.to,a.details].join(' ').toLowerCase().includes(q))}
  const add=E('div',{class:'section'},E('button',{class:'pill accent',style:'width:100%',onclick:()=>openLog()},'＋ New log entry'));
  if(!logs.length)return[add,emptyState('📓','No log entries yet. Completed tasks land here.')];
  const groups=new Map();logs.forEach(a=>{const d=logDate(a)||'Undated';if(!groups.has(d))groups.set(d,[]);groups.get(d).push(a)});
  return[add,...[...groups].map(([d,items])=>E('section',{class:'section'},E('div',{class:'sec-head'},E('span',{class:'sec-title'},d==='Undated'?d:daysUntil(d)===0?'Today':daysUntil(d)===-1?'Yesterday':WD[wdOf(d)]+' '+prettyDate(d)+(d.slice(0,4)!==localDate().slice(0,4)?' '+d.slice(0,4):'')),E('span',{class:'sec-count'},items.length)),
    items.map(a=>E('div',{class:'log-item',onclick:()=>openLog(a.id)},E('div',{class:'lt'},a.to||'(no task)'),a.details?E('div',{class:'lc'},a.details):null,E('div',{class:'meta'},E('span',{class:'chip'},a.from||'—'),E('span',{class:'chip'},a.action==='completed'?'✓ completed':'✎ manual'))))))];
}
function viewRecurring(){
  const rules=[...S.rules.values()].sort((a,b)=>String(a.title).localeCompare(b.title));
  const out=[E('div',{class:'section'},E('button',{class:'pill accent',style:'width:100%',onclick:()=>openRule()},'＋ New recurring task'))];
  if(!rules.length)out.push(emptyState('↻','No recurring tasks yet.'));
  else out.push(E('section',{class:'section'},rules.map(r=>E('div',{class:'rule-item',onclick:()=>openRule(r.id)},E('div',{style:'flex:1'},E('div',{class:'lt'},r.title),E('div',{class:'meta'},E('span',{class:'chip'},r.cadence==='Daily'?'Every day':'Every '+String(r.days||'').split(',').map(x=>x.trim().slice(0,3)).join(', ')),E('span',{class:'chip'},r.time||''))),
    E('button',{class:'switch'+(r.enabled?' on':''),'aria-label':r.enabled?'Pause':'Resume',onclick:e=>{e.stopPropagation();const v=!r.enabled;S.rules.set(r.id,{...r,enabled:v,createdAt:v?Date.now():r.createdAt});store.patch('rules',r.id,{enabled:v,...(v?{createdAt:Date.now()}:{})});schedule()}})))));
  return out;
}
function viewSearch(){
  const q=UI.query.toLowerCase(),hits=liveAll().filter(t=>[t.title,t.description,t.labels,listName(t.listId),...(t.checklist||[]).map(c=>c.text)].join(' ').toLowerCase().includes(q));
  const open=hits.filter(t=>!t.done).sort(byDue),done=hits.filter(t=>t.done).sort((a,b)=>(b.completedAt||0)-(a.completedAt||0));
  const r=[section('Open',open),section('Done',done.slice(0,30))].filter(Boolean);return r.length?r:[emptyState('🔍','No tasks match “'+UI.query+'”.')];
}

/* ───────── chrome ───────── */
const NAV=[['today','Today'],['upcoming','Upcoming'],['focus','Focus'],['boards','Boards'],['log','Log'],['recurring','Recurring'],['later','Later'],['money','Money back']];
const TITLES={today:'Today',upcoming:'Upcoming',focus:'Focus',boards:'Boards',log:'Log',recurring:'Recurring',later:'Later',money:'Money back'};
function go(v){if(v===UI.view&&!UI.query)return;const swap=()=>{UI.view=v;if(v==='upcoming'||v==='today')UI.todaySeg=v;UI.enter=true;render();$('.main')?.scrollTo?.({top:0});window.scrollTo({top:0})};
  if(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.startViewTransition(swap);else swap()}
function renderNav(){
  const today=localDate(),open=openTasks(),cnt={today:open.filter(t=>t.dueDate&&t.dueDate<=today).length,upcoming:open.filter(t=>t.dueDate>today).length,focus:open.filter(t=>t.dueDate&&t.dueDate<=today).length,boards:'',log:'',recurring:S.rules.size||'',later:laterTasks().length||'',money:liveClaims().length||''};
  $('#sideNav').replaceChildren(...NAV.map(([k,l])=>E('button',{class:'navi'+(UI.view===k&&!UI.query?' on':''),onclick:()=>go(k)},SVG(ICON[k]),l,cnt[k]?E('b',{},cnt[k]):null)),
    E('div',{class:'navsub'},'Boards'),...[inbox(),...boards()].filter(Boolean).map(l=>E('button',{class:'navi sm',onclick:()=>{go('boards');UI.boardSel=l.id;setTimeout(()=>document.getElementById('col-'+l.id)?.scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'}),60)}},l===inbox()?E('span',{class:'bdot'}):E('span',{class:'bdot st-'+String(l.status||'Not started').replace(' ','')}),l===inbox()?'Loose':l.name,E('b',{},boardStats(l).open.length||''))));
  const tabs=[['today','Today','today'],['focus','Focus','focus'],null,['boards','Boards','boards'],['log','Log','log']];
  $('#tabbar').replaceChildren(...tabs.map(x=>x?E('button',{class:'tab'+((UI.view===x[0]||(x[0]==='today'&&UI.view==='upcoming')||(x[0]==='boards'&&(UI.view==='recurring'||UI.view==='later'||UI.view==='money')))?' on':''),onclick:()=>go(x[0]==='today'?UI.todaySeg:x[0])},SVG(ICON[x[2]]),x[1]):E('button',{class:'fab',id:'fab','aria-label':'Add task (hold for details)',onclick:()=>{if(Date.now()-(UI.fabHeld||0)>600)fab()},oncontextmenu:e=>e.preventDefault(),onpointerdown:()=>{clearTimeout(UI.fabT);UI.fabT=setTimeout(()=>{UI.fabHeld=Date.now();openTask('')},500)},onpointerup:()=>clearTimeout(UI.fabT),onpointerleave:()=>clearTimeout(UI.fabT)},'+')));
}
function fab(){if(UI.view==='log')return openLog();if(UI.view==='money')return openClaim();if(UI.view==='recurring')return openRule();const l=UI.view==='boards'&&UI.boardSel&&UI.boardSel!==inbox()?.id?S.lists.get(UI.boardSel):null;openQuick(l?l.name:'',UI.view==='focus'&&UI.focus?UI.focus:'')}
function render(){
  if(!store||!user)return;
  const d=wall();$('#eyebrow').textContent=WD[d.getDay()]+' '+d.getDate()+' '+MO[d.getMonth()];
  $('#title').textContent=UI.query?'Search':TITLES[UI.view];
  const seg=$('#seg');seg.hidden=isDesk()||UI.query||!(UI.view==='today'||UI.view==='upcoming');
  if(!seg.hidden)seg.replaceChildren(E('div',{class:'seg'},[['today','Today'],['upcoming','Upcoming']].map(([k,l])=>E('button',{class:UI.view===k?'on':'',onclick:()=>go(k)},l))));
  renderNav();
  const v=UI.query?viewSearch():{today:viewToday,upcoming:viewUpcoming,focus:viewFocus,boards:viewBoards,log:viewLog,recurring:viewRecurring,later:viewLater,money:viewMoney}[UI.view]();
  const sx=$('#kanban')?.scrollLeft,vw=$('#view');vw.replaceChildren(...v.filter(Boolean));
  if(UI.enter||!UI.painted){UI.enter=false;UI.painted=true;vw.classList.remove('enter');void vw.offsetWidth;vw.classList.add('enter');[...vw.children].forEach((c,i)=>c.style.setProperty('--i',Math.min(i,8)))}if(sx&&$('#kanban'))$('#kanban').scrollLeft=sx;
  if($('#taskSheet').open)paintTaskLive();
  syncBadge();
}

/* ───────── desktop drag & drop ───────── */
let drag=null;
function startDrag(e,w,t,touch){
  drag={t,w,x:e.clientX,y:e.clientY,on:false,ghost:null,target:undefined,before:null,mode:(UI.view==='focus'||(UI.view==='boards'&&(UI.bgroup!=='board'||!isDesk())))?'zone':'list',touch};
  if(touch){activateDrag();dragMove(e);document.addEventListener('touchmove',touchMove,{passive:false});document.addEventListener('touchend',dragEnd,{once:true});document.addEventListener('touchcancel',dragEnd,{once:true})}
  else{document.addEventListener('pointermove',dragMove);document.addEventListener('pointerup',dragEnd,{once:true})}
}
function touchMove(e){e.preventDefault();const p=e.touches[0];if(p)dragMove({clientX:p.clientX,clientY:p.clientY})}
function activateDrag(){const d=drag;d.on=true;d.w.classList.add('dragging');const r=d.w.getBoundingClientRect();d.ghost=d.w.cloneNode(true);d.ghost.classList.add('ghost');d.ghost.style.width=r.width+'px';d.ox=d.x-r.left;d.oy=d.y-r.top;document.body.append(d.ghost);document.body.classList.add('is-dragging');$$('[data-drop]').forEach(x=>x.classList.add('can-drop'))}
function clearDrop(){$$('.drop-line').forEach(x=>x.remove());$$('.drop').forEach(x=>x.classList.remove('drop'))}
function dragMove(e){
  const d=drag;if(!d)return;if(!d.on){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;activateDrag()}
  d.ghost.style.transform=`translate(${e.clientX-(d.ox||20)}px,${e.clientY-(d.oy||20)}px) rotate(1.5deg) scale(1.02)`;
  clearDrop();const hit=document.elementFromPoint(e.clientX,e.clientY);
  if(d.mode==='zone'){const z=hit?.closest('[data-drop]');d.target=z?z.dataset.drop:undefined;if(z)z.classList.add('drop');
    const vh=innerHeight;if(e.clientY>vh-80)scrollBy(0,12);else if(e.clientY<90)scrollBy(0,-12);const m=$('.main');if(m&&isDesk()){if(e.clientY>vh-80)m.scrollTop+=12;else if(e.clientY<90)m.scrollTop-=12}return}
  const col=hit?.closest('.col[data-list]');d.target=undefined;if(!col)return;
  const body=col.querySelector('.col-body'),cards=[...body.querySelectorAll(':scope > .swipe')].filter(x=>x!==d.w&&!S.tasks.get(x.dataset.id)?.done);
  const before=cards.find(c=>{const r=c.getBoundingClientRect();return e.clientY<r.top+r.height/2});
  const line=E('div',{class:'drop-line'});before?body.insertBefore(line,before):(cards.length?cards[cards.length-1].after(line):body.prepend(line));
  col.classList.add('drop');d.target=col.dataset.list;d.before=before?.dataset.id||null;
  const k=$('#kanban');if(k){const r=k.getBoundingClientRect();if(e.clientX>r.right-60)k.scrollLeft+=14;else if(e.clientX<r.left+60)k.scrollLeft-=14}
}
function dragEnd(){
  const d=drag;drag=null;document.removeEventListener('pointermove',dragMove);document.removeEventListener('touchmove',touchMove);if(!d)return;
  clearDrop();$$('.can-drop').forEach(x=>x.classList.remove('can-drop'));document.body.classList.remove('is-dragging');d.ghost?.remove();d.w.classList.remove('dragging');
  if(!d.on)return;suppressClick=Date.now()+350;const t=S.tasks.get(d.t.id)||d.t;
  if(d.mode==='zone'){if(d.target!==undefined)applyZone(t,d.target);return}
  if(d.target)moveTask(t,d.target,d.before);
}

/* ───────── sheets ───────── */
function sheetSetup(){
  $$('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  $$('dialog.sheet').forEach(d=>{d.addEventListener('click',e=>{if(e.target===d)d.close()});let y0=null;const g=d.querySelector('.grab');
    d.addEventListener('touchstart',e=>{if(e.target===g||(e.target.closest('.sheet-head')&&!e.target.closest('button')))y0=e.touches[0].clientY},{passive:true});
    d.addEventListener('touchmove',e=>{if(y0!=null)d.style.transform=`translateY(${Math.max(0,e.touches[0].clientY-y0)}px)`},{passive:true});
    d.addEventListener('touchend',e=>{if(y0==null)return;const dy=e.changedTouches[0].clientY-y0;y0=null;d.style.transform='';if(dy>90)d.close()});
    d.addEventListener('close',()=>{d.style.transform='';schedule()})});
}
/* quick add */
function openQuick(prefill='',effort=''){const q=$('#quickSheet');$('#qa').value=(prefill?'#'+prefill+' ':'')+(effort?'~'+effort[0]+' ':'');paintQuick();q.showModal();$('#qa').focus();const v=$('#qa').value;$('#qa').setSelectionRange(v.length,v.length)}
function paintQuick(){const p=parseQuick($('#qa').value);$('#qaPreview').replaceChildren(...previewChips(p).filter(Boolean));$('#qaAdd').disabled=!p.title;return p}
$('#qa').addEventListener('input',paintQuick);
$('#dfabMain').onclick=()=>fab();$('#dfabDetail').onclick=()=>openTask('',{listId:UI.view==='boards'&&UI.boardSel?UI.boardSel:undefined});
$('#quickForm').addEventListener('submit',e=>{e.preventDefault();if(addFromQuick($('#qa').value))$('#quickSheet').close()});
$('#qaMore').onclick=()=>{const p=parseQuick($('#qa').value);$('#quickSheet').close();openTask('',p)};
const dq=$('#deskQuick');dq.addEventListener('input',()=>$('#deskPreview').replaceChildren(...previewChips(parseQuick(dq.value)).filter(Boolean)));
dq.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(addFromQuick(dq.value,{effort:UI.view==='focus'&&UI.focus?UI.focus:''})){dq.value='';$('#deskPreview').replaceChildren()}}if(e.key==='Escape')dq.blur()});

/* task sheet */
let editId='',sheetPrio='Medium',sheetEff='';
function openTask(taskId='',pre={}){
  const t=S.tasks.get(taskId),f=$('#taskForm'),sel=$('#tBoard'),all=[inbox(),...boards()].filter(Boolean);
  editId=t?.id||'';f.reset();
  sel.replaceChildren(...all.map(l=>E('option',{value:l.id},l===inbox()?'Loose tasks':l.name)));
  sel.value=t?.listId||pre.listId||(UI.view==='boards'&&UI.boardSel)||inbox()?.id||all[0]?.id||'';
  f.elements.title.value=t?.title||pre.title||'';f.elements.dueDate.value=t?.dueDate||pre.due||'';f.elements.description.value=t?.description||'';f.elements.link.value=firstLink(t?.links);
  sheetPrio=t?.priority||pre.prio||'Medium';sheetEff=t?.effort??pre.effort??'';
  $('#taskHeading').textContent=t?'Edit task':'New task';$('#taskExtra').hidden=!t;['#tChecklistWrap','#tCommentsWrap','#tHistoryWrap'].forEach(s=>$(s).hidden=!t);
  if(t){$('#tToggle').textContent=t.done?'Reopen':'Mark done';$('#tLater').textContent=t.later?'Bring back':'Later'}
  paintDates();paintSeg();paintTaskLive();$('#taskSheet').showModal();if(!t)f.elements.title.focus();
}
function paintDates(){const f=$('#taskForm'),today=localDate(),opts=[['Today',today],['Tomorrow',addDays(today,1)],['Next Mon',nextWeekday(1,today)],['In a week',addDays(today,7)],['None','']];$('#tDates').replaceChildren(...opts.map(([l,v])=>E('button',{type:'button',class:f.elements.dueDate.value===v?'on':'',onclick:()=>{f.elements.dueDate.value=v;paintDates()}},l)))}
function paintSeg(){
  $('#tPrio').replaceChildren(...['Low','Medium','High','Critical'].map(p=>E('button',{type:'button',class:(sheetPrio===p?'on ':'')+'pp-'+p.toLowerCase(),onclick:()=>{sheetPrio=p;paintSeg()}},E('i',{class:'pdot p-'+p.toLowerCase()}),PSHORT[p])));
  $('#tEff').replaceChildren(...[{k:'',name:'—'},...EFF].map(e=>E('button',{type:'button',class:sheetEff===e.k?'on':'',title:e.time||'Not sized',onclick:()=>{sheetEff=e.k;paintSeg()}},e.name)));
}
function paintTaskLive(){
  const t=S.tasks.get(editId);if(!t)return;
  const chk=t.checklist||[];$('#tChkCount').textContent=chk.length?chk.filter(c=>c.done).length+'/'+chk.length:'';
  $('#tChecklist').replaceChildren(...chk.map(c=>E('li',{class:c.done?'done':''},E('button',{type:'button',class:'tick'+(c.done?' on':''),onclick:()=>setChecklist(t,chk.map(x=>x.id===c.id?{...x,done:!x.done}:x),'checklist',c.text)},'✓'),E('span',{},c.text),E('button',{type:'button',class:'rm','aria-label':'Remove',onclick:()=>setChecklist(t,chk.filter(x=>x.id!==c.id),'delete checklist',c.text)},'×'))));
  $('#tComments').replaceChildren(...(t.comments||[]).map(c=>E('div',{class:'comment'},c.text,E('small',{},when(c.at)))));
  const hist=[...S.activity.values()].filter(a=>a.taskId===t.id).sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,40);
  const label=a=>({create:'Created',completed:'Completed',reopen:'Reopened',move:'Moved '+(a.from?'from '+a.from+' ':'')+'to '+a.to,archive:'Archived',restore:'Restored',comment:'Comment',checklist:'Checklist: '+a.details,'delete checklist':'Removed checklist item: '+a.details,update:'Edited',duplicate:'Duplicated'}[a.action]||a.action);
  $('#tHistory').replaceChildren(...(hist.length?hist.map(a=>E('li',{},label(a)+' · '+when(a.at))):[E('li',{},'Created '+when(t.createdAt))]));
  $('#tToggle').textContent=t.done?'Reopen':'Mark done';
}
function setChecklist(t,list,action,text){const cur=S.tasks.get(t.id)||t;patchTask(cur,{checklist:list});log(action,cur,{details:text});paintTaskLive()}
$('#tChkNew').addEventListener('keydown',e=>{if(e.key!=='Enter')return;e.preventDefault();const v=e.target.value.trim(),t=S.tasks.get(editId);if(!v||!t)return;setChecklist(t,[...(t.checklist||[]),{id:'c_'+rid(),text:v,done:false}],'checklist',v);e.target.value=''});
function postComment(){const i=$('#tComNew'),v=i.value.trim(),t=S.tasks.get(editId);if(!v||!t)return;patchTask(t,{comments:[...(t.comments||[]),{id:'m_'+rid(),text:v,at:Date.now()}]});log('comment',t,{details:v});i.value='';paintTaskLive()}
$('#tComAdd').onclick=postComment;$('#tComNew').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();postComment()}});
$('#taskForm').elements.dueDate.addEventListener('change',paintDates);
$('#taskForm').addEventListener('submit',e=>{
  e.preventDefault();const f=e.currentTarget,title=f.elements.title.value.trim(),link=f.elements.link.value.trim();if(!title)return;
  if(link&&!/^https?:\/\/\S+$/i.test(link)){toast('Link must start with http:// or https://');return}
  const listId=$('#tBoard').value,old=S.tasks.get(editId),fields={title,description:f.elements.description.value,priority:sheetPrio,dueDate:f.elements.dueDate.value,effort:sheetEff};
  if(old){const links=link===firstLink(old.links)?old.links:link,changed=Object.entries({...fields,links}).some(([k,v])=>(old[k]||'')!==(v||''));
    if(changed)patchTask(old,{...fields,links},'update');if(listId&&listId!==old.listId)moveTask(S.tasks.get(old.id),listId,null)}
  else createTask({...fields,links:link,listId});
  $('#taskSheet').close();
});
$('#tLater').onclick=()=>{const t=S.tasks.get(editId);$('#taskSheet').close();if(!t)return;patchTask(t,{later:!t.later});toast(t.later?'Back on '+listName(t.listId):'Put aside in Later',()=>patchTask(S.tasks.get(t.id)||t,{later:!!t.later}))};
$('#tToggle').onclick=()=>{const t=S.tasks.get(editId);$('#taskSheet').close();if(t)setDone(t,!t.done)};
$('#tArchive').onclick=()=>{const t=S.tasks.get(editId);$('#taskSheet').close();if(t)archiveTask(t)};
$('#tDup').onclick=()=>{const t=S.tasks.get(editId);if(!t)return;$('#taskSheet').close();const n=createTask({...t,id:null,title:t.title+' (copy)',source:'App',externalKey:''});patchTask(n,{checklist:(t.checklist||[]).map(c=>({...c,id:'c_'+rid(),done:false}))});toast('Duplicated');openTask(n.id)};

/* boards: prompt */
function ask(heading,value,hint){return new Promise(res=>{const d=$('#askSheet'),i=$('#askInput');$('#askHeading').textContent=heading;$('#askHint').textContent=hint||'';i.value=value||'';let ok=false;$('#askForm').onsubmit=e=>{e.preventDefault();ok=true;d.close()};d.addEventListener('close',()=>res(ok?i.value.trim():null),{once:true});d.showModal();i.focus();i.select()})}
async function newBoard(){const n=await ask('New board','', 'A board is a project or area, like “Business” or “Trips”.');if(n){const id=addBoard(n);UI.boardSel=id;go('boards');setTimeout(()=>document.getElementById('col-'+id)?.scrollIntoView({behavior:'smooth',inline:'center'}),80)}}
async function renameBoard(l){const n=await ask('Rename board',l.name);if(n&&n!==l.name)patchList(l,{name:n})}

/* log sheet */
function openLog(logId=''){
  const a=S.activity.get(logId),f=$('#logForm');f.reset();f.elements.id.value=a?.id||'';f.elements.group.value=a?.from||'';f.elements.task.value=a?.to||'';f.elements.doneOn.value=a?logDate(a)||localDate():localDate();f.elements.comment.value=a?.details||'';
  $('#groupOptions').replaceChildren(...boards().map(l=>E('option',{value:l.name})));$('#logHeading').textContent=a?'Edit log':'New log';$('#logDel').hidden=!a;$('#logSheet').showModal();
}
$('#logForm').addEventListener('submit',e=>{e.preventDefault();const f=e.currentTarget,doneOn=f.elements.doneOn.value;if(ord(doneOn)==null)return;
  const id=f.elements.id.value||'activity_'+rid(),old=S.activity.get(id),[y,m,d]=doneOn.split('-').map(Number),keepTime=old&&old.at&&logDate(old)===doneOn;
  const entry={taskId:old?.taskId||'',action:old?.action==='completed'?'completed':'Manual',from:f.elements.group.value.trim(),to:f.elements.task.value.trim(),details:f.elements.comment.value,at:keepTime?old.at:new Date(y,m-1,d,12).getTime()};
  S.activity.set(id,{id,...entry});store.put('activity',id,entry);$('#logSheet').close();schedule()});
$('#logDel').onclick=()=>{const id=$('#logForm').elements.id.value,a=S.activity.get(id);if(!a)return;S.activity.delete(id);store.del('activity',id);$('#logSheet').close();toast('Log entry deleted',()=>{S.activity.set(id,a);const{id:_,...rest}=a;store.put('activity',id,rest);schedule()})};

/* rule sheet */
let ruleCad='Weekly',ruleDays=[];
function openRule(ruleId=''){
  const r=S.rules.get(ruleId),f=$('#ruleForm');f.reset();f.elements.id.value=r?.id||'';f.elements.title.value=r?.title||'';f.elements.description.value=r?.description||'';f.elements.link.value=r?.link||'';f.elements.time.value=r?.time||'09:00';
  ruleCad=r?.cadence||'Weekly';ruleDays=r?String(r.days||'').split(',').map(x=>x.trim()).filter(Boolean):[WDL[wall().getDay()]];
  $('#ruleHeading').textContent=r?'Edit recurring task':'New recurring task';$('#ruleDel').hidden=!r;paintRule();$('#ruleSheet').showModal();
}
function paintRule(){
  $('#rCad').replaceChildren(...['Daily','Weekly'].map(c=>E('button',{type:'button',class:ruleCad===c?'on':'',onclick:()=>{ruleCad=c;paintRule()}},c)));
  $('#rDaysWrap').hidden=ruleCad!=='Weekly';
  $('#rDays').replaceChildren(...[1,2,3,4,5,6,0].map(i=>E('button',{type:'button',class:ruleDays.includes(WDL[i])?'on':'',onclick:()=>{const d=WDL[i];ruleDays=ruleDays.includes(d)?ruleDays.filter(x=>x!==d):[...ruleDays,d];paintRule()}},WD[i].slice(0,2))));
}
$('#ruleForm').addEventListener('submit',e=>{e.preventDefault();const f=e.currentTarget,link=f.elements.link.value.trim();if(ruleCad==='Weekly'&&!ruleDays.length){toast('Pick at least one day');return}
  const id=f.elements.id.value||'rule_'+rid(),old=S.rules.get(id),r={title:f.elements.title.value.trim(),description:f.elements.description.value,link,priority:old?.priority||'High',cadence:ruleCad,days:ruleCad==='Weekly'?WDL.filter(d=>ruleDays.includes(d)).join(','):'',time:f.elements.time.value,timezone:old?.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Dublin',enabled:old?old.enabled:true,lastRun:old?.lastRun||0,createdAt:old?.createdAt||Date.now()};
  S.rules.set(id,{id,...r});store.put('rules',id,r);$('#ruleSheet').close();schedule();setTimeout(runRecurring,50)});
$('#ruleDel').onclick=()=>{const id=$('#ruleForm').elements.id.value,r=S.rules.get(id);if(!r)return;S.rules.delete(id);store.del('rules',id);$('#ruleSheet').close();toast('Recurring task deleted',()=>{S.rules.set(id,r);const{id:_,...rest}=r;store.put('rules',id,rest);schedule()})};

/* settings */
const THEME_KEY='stacks-theme';
function applyTheme(){let t='auto';try{t=localStorage.getItem(THEME_KEY)||'auto'}catch(e){}const dark=t==='dark'||(t==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',dark);
  $('#themeSeg').replaceChildren(...[['auto','Auto'],['light','Light'],['dark','Dark']].map(([k,l])=>E('button',{type:'button',class:t===k?'on':'',onclick:()=>{try{localStorage.setItem(THEME_KEY,k)}catch(e){}applyTheme()}},l)))}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme);
function openSettings(){$('#setAcct').textContent=user?.email||'';$('#setSync').textContent=store.mode==='demo'?'Demo mode — data stays in this browser. Add your Firebase config to sync.':'Live sync with Firebase · works offline';applyTheme();$('#setSheet').showModal()}
$('#settingsBtn').onclick=openSettings;$('#settingsBtn2').onclick=openSettings;
$('#signOut').onclick=async()=>{$('#setSheet').close();await store.signOut();location.reload()};
(function(){const sel=$('#tzSel');if(!sel)return;let zones=[];try{zones=Intl.supportedValuesOf('timeZone')}catch(e){}
  if(!zones.length)zones=['Europe/Dublin','Europe/Berlin','America/Mexico_City','America/Cancun','America/Los_Angeles','America/New_York'];
  const fmt=z=>{try{return new Date().toLocaleTimeString('en-GB',{timeZone:z,hour:'2-digit',minute:'2-digit'})}catch(e){return''}};
  const paint=()=>{sel.replaceChildren(E('option',{value:''},'Automatic — '+devTZ().replace(/_/g,' ')+' ('+fmt(devTZ())+')'),...zones.map(z=>E('option',{value:z,...(z===APPTZ?{selected:true}:{})},z.replace(/_/g,' ')+' ('+fmt(z)+')')));if(!APPTZ)sel.value=''};
  sel.addEventListener('focus',paint);paint();
  sel.onchange=()=>{APPTZ=sel.value;try{APPTZ?localStorage.setItem('stacks-tz',APPTZ):localStorage.removeItem('stacks-tz')}catch(e){}UI.enter=true;schedule();runRecurring();toast('Time zone: '+curTZ().replace(/_/g,' ')+' · '+fmt(curTZ()))}})();
$('#exportBtn').onclick=async()=>{const data={v:1,exportedAt:Date.now(),lists:[...S.lists.values()],tasks:[...S.tasks.values()],activity:[...S.activity.values()],rules:[...S.rules.values()]};try{await navigator.clipboard.writeText(JSON.stringify(data));toast('Copied '+data.tasks.length+' tasks as JSON')}catch(e){toast('Could not copy')}};

/* ───────── money back (chargebacks & refunds) ───────── */
const CST=['Open','Waiting','Recovered','Lost'];
const liveClaims=()=>[...S.claims.values()].filter(c=>c.status==='Open'||c.status==='Waiting');
const eur=n=>new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR',maximumFractionDigits:2}).format(+n||0);
const cTs=c=>c.lastTs||c.updated||0;
const cDays=c=>-(daysUntil(localDate(new Date(cTs(c))))||0);
let claimId='',claimSt='Open';
function viewMoney(){
  const all=[...S.claims.values()],live=liveClaims(),f=UI.cfilter||'Active',sb=UI.csort||'oldest';
  const sum=a=>a.reduce((x,c)=>x+(+c.amount||0),0),stale=live.filter(c=>cDays(c)>=3).length;
  const out=[E('div',{class:'ovc money-ov'},
    E('div',{class:'mstats'},
      E('div',{},E('div',{class:'ovk'},'Still to get back'),E('div',{class:'mbig'},eur(sum(live)))),
      E('div',{},E('div',{class:'ovk'},'Recovered'),E('div',{class:'mbig win'},eur(sum(all.filter(c=>c.status==='Recovered'))))),
      E('div',{},E('div',{class:'ovk'},'Open cases'),E('div',{class:'mbig'},live.length))),
    live.length?E('p',{class:'hint',style:'margin:10px 0 0'},stale?stale+' case'+(stale>1?'s have':' has')+' had no action for 3+ days — nudge them.':'Every open case has had a nudge in the last 3 days. 👏'):null)];
  out.push(E('div',{class:'mbar'},E('div',{class:'seg mseg'},['Active','All',...CST].map(k=>E('button',{class:f===k?'on':'',onclick:()=>{UI.cfilter=k;schedule()}},k))),
    E('select',{class:'msort',onchange:e=>{UI.csort=e.target.value;schedule()}},[['oldest','Needs a nudge first'],['recent','Latest action first'],['high','Biggest amount'],['low','Smallest amount']].map(([k,l])=>E('option',{value:k,...(sb===k?{selected:true}:{})},l)))));
  const cmp={recent:(a,b)=>cTs(b)-cTs(a),oldest:(a,b)=>cTs(a)-cTs(b),high:(a,b)=>(+b.amount||0)-(+a.amount||0),low:(a,b)=>(+a.amount||0)-(+b.amount||0)}[sb];
  let v=all.slice().sort(cmp);v=f==='Active'?v.filter(c=>c.status==='Open'||c.status==='Waiting'):f==='All'?v:v.filter(c=>c.status===f);
  out.push(E('div',{class:'section'},E('button',{class:'pill accent',style:'width:100%',onclick:()=>openClaim()},'＋ New case')));
  if(!all.length){const msg=E('p',{class:'hint'},'Chargebacks, refunds, disputes — anything someone owes you back.');const inp=E('input',{type:'file',accept:'application/json,.json',hidden:true,onchange:e=>{const fl=e.target.files[0];if(fl)importData(fl,t=>msg.textContent=t)}});
    out.push(E('div',{class:'ovc import-card'},E('div',{class:'imp-t'},'Bring over your chargebacks'),msg,inp,E('button',{class:'pill flame',onclick:()=>inp.click()},'Import chargebacks file')));return out}
  if(!v.length){out.push(emptyState('💶','Nothing here.'));return out}
  out.push(E('section',{class:'section mlist'},v.map(c=>{const d=cDays(c),isLive=c.status==='Open'||c.status==='Waiting';
    return E('div',{class:'mcase'+(isLive?(d===0?' g':d>=3?' r':''):''),onclick:()=>openClaim(c.id)},
      E('div',{class:'mrow'},E('span',{class:'mwho'},c.who||'—'),E('span',{class:'mamt'},eur(c.amount))),
      E('div',{class:'mlast'},(c.lastAction||'No action yet')+' · '+(d===0?'today':d===1?'yesterday':d+' days ago')),
      c.notes?E('div',{class:'mlast'},c.notes):null,
      E('div',{class:'mfoot'},E('span',{class:'mpill s-'+c.status},c.status),isLive?E('button',{class:'mnudge',onclick:e=>{e.stopPropagation();nudgeClaim(c)}},'✓ Nudged today'):null))})));
  return out;
}
function nudgeClaim(c){const prev={...c};const upd={lastTs:Date.now(),updated:Date.now()};S.claims.set(c.id,{...c,...upd});store.patch('claims',c.id,upd);schedule();toast('Marked as actioned today',()=>{S.claims.set(c.id,prev);const{id,...rest}=prev;store.put('claims',c.id,rest);schedule()})}
function paintClaimSt(){$('#cSt').replaceChildren(...CST.map(k=>E('button',{type:'button',class:claimSt===k?'on':'',onclick:()=>{claimSt=k;paintClaimSt()}},k)))}
function openClaim(id=''){
  const c=id?S.claims.get(id):null;claimId=c?c.id:'';claimSt=c?c.status||'Open':'Open';const f=$('#claimForm').elements;
  f.who.value=c?c.who||'':'';f.amount.value=c?c.amount||'':'';f.lastAction.value=c?c.lastAction||'':'';f.notes.value=c?c.notes||'':'';f.today.checked=false;
  $('#claimHeading').textContent=c?'Edit case':'New case';$('#claimDel').hidden=!c;paintClaimSt();$('#claimSheet').showModal();
}
$('#claimForm').addEventListener('submit',e=>{e.preventDefault();const f=e.target.elements,who=f.who.value.trim();if(!who)return;
  const prev=claimId?S.claims.get(claimId)||{}:{},act=f.lastAction.value.trim(),changed=!claimId||act!==(prev.lastAction||'')||f.today.checked;
  const rec={who,amount:parseFloat(f.amount.value)||0,status:claimSt,lastAction:act,notes:f.notes.value.trim(),lastTs:changed?Date.now():cTs(prev)||Date.now(),updated:Date.now(),createdAt:prev.createdAt||Date.now()};
  const id=claimId||'claim_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  S.claims.set(id,{id,...rec});store.put('claims',id,rec);$('#claimSheet').close();schedule();
  if(rec.status==='Recovered'&&prev.status!=='Recovered')toast('💶 '+eur(rec.amount)+' back from '+who+'!')});
$('#claimDel').onclick=()=>{const c=S.claims.get(claimId);if(!c)return;S.claims.delete(c.id);store.del('claims',c.id);$('#claimSheet').close();schedule();toast('Case deleted',()=>{const{id,...rest}=c;S.claims.set(id,c);store.put('claims',id,rest);schedule()})};

async function importData(file,msg){
  try{const d=JSON.parse(await file.text());
    if(d.v===1&&Array.isArray(d.claims)&&!Array.isArray(d.tasks)){await store.batch(d.claims.map(c=>{const{id,...rest}=c;return{t:'put',col:'claims',id,data:rest}}));msg('Imported '+d.claims.length+' cases.');toast('💶 '+d.claims.length+' cases imported');return}
    if(d.v!==1||!Array.isArray(d.tasks))throw Error('Not a Stacks export');
    const cur=ensureInbox(),remap={};const ops=[];
    (d.lists||[]).forEach(l=>{if(l.inbox&&cur.id!==l.id){remap[l.id]=cur.id;return}const{id,...rest}=l;ops.push({t:'put',col:'lists',id,data:rest})});
    d.tasks.forEach(t=>{const{id,...rest}=t;if(remap[rest.listId])rest.listId=remap[rest.listId];ops.push({t:'put',col:'tasks',id,data:rest})});
    (d.rules||[]).forEach(r=>{const{id,...rest}=r;ops.push({t:'put',col:'rules',id,data:rest})});
    (d.activity||[]).forEach(a=>{const{id,...rest}=a;ops.push({t:'put',col:'activity',id,data:rest})});
    msg('Importing '+d.tasks.length+' tasks…');await store.batch(ops);
    msg('Imported '+d.tasks.length+' tasks, '+(d.lists||[]).length+' boards, '+(d.rules||[]).length+' recurring and '+(d.activity||[]).length+' history entries.');
    toast('Welcome back — '+d.tasks.length+' tasks imported');
  }catch(err){msg('Import failed: '+err.message)}
}
$('#importFile').addEventListener('change',e=>{const f=e.target.files[0];if(f)importData(f,t=>$('#importMsg').textContent=t);e.target.value=''});
function importCard(){
  const msg=E('p',{class:'hint'},'Pick the stacks-export.json file Claude sent you. Nothing gets duplicated if you run it twice.');
  const inp=E('input',{type:'file',accept:'application/json,.json',hidden:true,onchange:e=>{const f=e.target.files[0];if(f)importData(f,t=>msg.textContent=t)}});
  return E('div',{class:'ovc import-card'},E('div',{class:'ovk'},'Welcome to the new Stacks'),E('div',{class:'imp-t'},'Bring over your boards, tasks, recurring tasks and history'),msg,inp,E('button',{class:'pill flame',onclick:()=>inp.click()},'Import my old Stacks'));
}

/* card detail level */
const DENS=[['title','Titles'],['simple','Simple'],['full','Detailed']];
function setDensity(d){UI.density=d;try{localStorage.setItem('stacks-density',d)}catch(e){}paintDensity();schedule()}
function paintDensity(){$('#densSeg').replaceChildren(...DENS.map(([k,l])=>E('button',{type:'button',class:UI.density===k?'on':'',onclick:()=>setDensity(k)},l)))}
$('#viewBtn').onclick=e=>{e.stopPropagation();$('#densPop').hidden=!$('#densPop').hidden;paintDensity()};
document.addEventListener('click',e=>{if(!e.target.closest('#densPop,#viewBtn'))$('#densPop').hidden=true});

/* sync badge */
function syncBadge(){
  const pending=Object.values(S.pending).some(Boolean),server=['lists','tasks'].every(c=>S.server[c]),online=navigator.onLine;
  const k=store.mode==='demo'?'off':pending?'saving':(!online||!server)?'off':'ok';
  const txt=store.mode==='demo'?'Demo mode':pending?'Saving…':!online?'Offline · saved on this device':!server?'Connecting…':'Synced';
  ['#syncDot','#syncDot2'].forEach(s=>{const d=$(s);if(d)d.className=(s==='#syncDot'?'dot ':'')+k});$('#syncTxt').textContent=txt;
}
addEventListener('online',syncBadge);addEventListener('offline',syncBadge);

/* search + keys */
$('#searchBtn').onclick=()=>{const s=$('#search');s.hidden=!s.hidden;if(s.hidden){s.value='';UI.query='';schedule()}else s.focus()};
$('#search').addEventListener('input',e=>{UI.query=e.target.value.trim();schedule()});
$('#search').addEventListener('keydown',e=>{if(e.key==='Escape'){e.target.value='';UI.query='';e.target.hidden=true;schedule()}});
document.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]')||e.target.matches('input,textarea,select'))return;
  if(e.key==='n'||e.key==='N'){e.preventDefault();isDesk()?dq.focus():fab()}
  else if(e.key==='/'){e.preventDefault();$('#search').hidden=false;$('#search').focus()}
  else if(/^[1-8]$/.test(e.key))go(NAV[+e.key-1][0]);
  else if(e.key==='d'||e.key==='D'){const i=DENS.findIndex(x=>x[0]===UI.density);setDensity(DENS[(i+1)%3][0]);toast('Cards: '+DENS[(i+1)%3][1])}
});
addEventListener('resize',()=>schedule());
async function checkUpdate(){try{const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});const v=await r.json();if(v.build&&v.build!==BUILD&&!document.querySelector('dialog[open]')){toast('Updating to the newest version…');setTimeout(()=>location.reload(),700)}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){schedule();runRecurring();checkUpdate()}});
addEventListener('focus',checkUpdate);setInterval(checkUpdate,5*60000);setTimeout(checkUpdate,3000);

/* ───────── boot ───────── */
sheetSetup();applyTheme();
{const h=location.hash.slice(1);if(TITLES[h])UI.view=h}
(async()=>{
  try{store=await createStore(firebaseConfig)}catch(e){console.error(e);$('#boot').hidden=true;$('#login').hidden=false;$('#loginErr').hidden=false;$('#loginErr').textContent='Could not load sync: '+e.message;return}
  let signup=false;
  $('#loginSwap').onclick=()=>{signup=!signup;$('#loginGo').textContent=signup?'Create account':'Sign in';$('#loginSwap').textContent=signup?'Have an account? Sign in':'First time here? Create your account';$('#loginPass').autocomplete=signup?'new-password':'current-password'};
  $('#loginForm').onsubmit=async e=>{e.preventDefault();const er=$('#loginErr');er.hidden=true;$('#loginGo').disabled=true;
    try{await (signup?store.signUp:store.signIn)($('#loginEmail').value.trim(),$('#loginPass').value)}catch(err){er.hidden=false;er.textContent=({'auth/invalid-credential':'Email or password is wrong.','auth/email-already-in-use':'That email already has an account — sign in instead.','auth/weak-password':'Use at least 6 characters.','auth/operation-not-allowed':'Turn on Email/Password in Firebase → Authentication → Sign-in method.'})[err.code]||err.message}
    $('#loginGo').disabled=false};
  store.onAuth(u=>{
    user=u;$('#boot').hidden=true;
    if(!u){$('#app').hidden=true;$('#login').hidden=false;return}
    $('#login').hidden=true;$('#app').hidden=false;
    store.start(u.uid,(col,docs,meta)=>{
      const m=new Map(docs.map(d=>[d.id,d]));S[col]=m;S.pending[col]=meta.pending;if(!meta.fromCache)S.server[col]=true;
      if(col==='lists'&&S.server.lists&&!inbox())ensureInbox();
      schedule();runRecurring();
    });
  });
  setInterval(runRecurring,60000);setInterval(()=>{if(UI.view==='focus'&&!document.hidden&&!document.querySelector('dialog[open]')&&!drag)schedule()},60000);
  if('serviceWorker' in navigator&&location.protocol==='https:'){const had=!!navigator.serviceWorker.controller;navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{});
    let reloaded=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!reloaded){reloaded=true;location.reload()}})}
})();
