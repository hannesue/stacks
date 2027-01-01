/* Data layer. Firebase (live sync + offline cache) when config.js has a config, otherwise a local demo store. */
const FB='https://www.gstatic.com/firebasejs/10.14.1/';
const COLS=['lists','tasks','rules','activity','claims'];
const clean=o=>JSON.parse(JSON.stringify(o)); // Firestore refuses undefined

export async function createStore(config){
  return config&&config.apiKey?firebaseStore(config):demoStore();
}

async function firebaseStore(config){
  const [{initializeApp},A,F]=await Promise.all([import(FB+'firebase-app.js'),import(FB+'firebase-auth.js'),import(FB+'firebase-firestore.js')]);
  const app=initializeApp(config);
  const auth=A.initializeAuth(app,{persistence:[A.indexedDBLocalPersistence,A.browserLocalPersistence]});
  const db=F.initializeFirestore(app,{localCache:F.persistentLocalCache({tabManager:F.persistentMultipleTabManager()})});
  let uid=null,unsubs=[];
  const ref=(col,id)=>F.doc(db,'users',uid,col,id);
  const fail=e=>{console.error(e);window.dispatchEvent(new CustomEvent('store-error',{detail:e}))};
  return{
    mode:'firebase',
    onAuth:cb=>A.onAuthStateChanged(auth,u=>cb(u?{uid:u.uid,email:u.email}:null)),
    signIn:(e,p)=>A.signInWithEmailAndPassword(auth,e,p),
    signUp:(e,p)=>A.createUserWithEmailAndPassword(auth,e,p),
    signOut:()=>{unsubs.forEach(u=>u());unsubs=[];return A.signOut(auth)},
    start(id,onData){
      uid=id;unsubs.forEach(u=>u());
      unsubs=COLS.map(col=>{
        const base=F.collection(db,'users',uid,col);
        const q=col==='activity'?F.query(base,F.orderBy('at','desc'),F.limit(1500)):base;
        return F.onSnapshot(q,{includeMetadataChanges:true},s=>onData(col,s.docs.map(d=>({id:d.id,...d.data()})),{fromCache:s.metadata.fromCache,pending:s.metadata.hasPendingWrites}),fail);
      });
    },
    put:(col,id,data)=>F.setDoc(ref(col,id),clean(data)).catch(fail),
    patch:(col,id,data)=>F.updateDoc(ref(col,id),clean(data)).catch(fail),
    del:(col,id)=>F.deleteDoc(ref(col,id)).catch(fail),
    async batch(ops){
      for(let i=0;i<ops.length;i+=400){
        const b=F.writeBatch(db);
        ops.slice(i,i+400).forEach(o=>o.t==='del'?b.delete(ref(o.col,o.id)):o.t==='patch'?b.update(ref(o.col,o.id),clean(o.data)):b.set(ref(o.col,o.id),clean(o.data)));
        await b.commit().catch(fail);
      }
    }
  };
}

function demoStore(){
  const KEY='stacks-demo-v1',ch='BroadcastChannel' in window?new BroadcastChannel('stacks-demo'):null;
  let data=load(),listeners=[];
  function load(){try{return JSON.parse(localStorage.getItem(KEY))||null}catch(e){return null}}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(data))}catch(e){}ch&&ch.postMessage(1)}
  const emit=()=>listeners.forEach(fn=>COLS.forEach(col=>fn(col,Object.entries(data[col]).map(([id,v])=>({id,...v})),{fromCache:false,pending:false})));
  if(ch)ch.onmessage=()=>{data=load()||data;emit()};
  if(!data){data={lists:{},tasks:{},rules:{},activity:{}};seed(data);save()}
  if(!data.claims)data.claims={};
  const w=fn=>{fn();save();queueMicrotask(emit)};
  return{
    mode:'demo',
    onAuth:cb=>{setTimeout(()=>cb({uid:'demo',email:'Demo mode (not synced)'}),0);return()=>{}},
    signIn:async()=>{},signUp:async()=>{},signOut:async()=>{localStorage.removeItem(KEY);location.reload()},
    start(id,onData){listeners=[onData];queueMicrotask(emit)},
    put:(col,id,d)=>w(()=>{data[col][id]=clean(d)}),
    patch:(col,id,d)=>w(()=>{if(data[col][id])Object.assign(data[col][id],clean(d))}),
    del:(col,id)=>w(()=>{delete data[col][id]}),
    batch:async ops=>w(()=>ops.forEach(o=>{if(o.t==='del')delete data[o.col][o.id];else if(o.t==='patch'){if(data[o.col][o.id])Object.assign(data[o.col][o.id],clean(o.data))}else data[o.col][o.id]=clean(o.data)}))
  };
}

function seed(d){
  const now=Date.now(),day=864e5,iso=n=>{const x=new Date(now+n*day);x.setMinutes(x.getMinutes()-x.getTimezoneOffset());return x.toISOString().slice(0,10)};
  d.lists.list_inbox={name:'Inbox',inbox:true,position:0,status:'Not started',archived:false};
  [['list_trips','Trips','Live'],['list_biz','Business','Behind'],['list_money','Money','Not started']].forEach(([id,name,status],i)=>d.lists[id]={name,position:(i+1)*1000,status,archived:false});
  const t=(id,title,listId,o={})=>d.tasks[id]={title,listId,position:Object.keys(d.tasks).length*1000+1000,priority:'Medium',dueDate:'',description:'',links:'',labels:'',effort:'',done:false,completedAt:0,archived:false,createdAt:now-Object.keys(d.tasks).length*day,updatedAt:now,source:'Web app',checklist:[],comments:[],...o};
  t('task_d1','Pay the electricity bill','list_money',{dueDate:iso(-1),priority:'High',effort:'medium'});
  t('task_d2','Book a table for Friday','list_trips',{dueDate:iso(0),effort:'easy',links:'https://example.com'});
  t('task_d3','Reply to open emails','list_biz',{dueDate:iso(0),effort:'medium',checklist:[{id:'c1',text:'Work inbox',done:true},{id:'c2',text:'Personal inbox',done:false}]});
  t('task_d4','Do the tax return','list_money',{priority:'Critical',effort:'big'});
  t('task_d5','Renew library card','list_inbox',{dueDate:iso(3),effort:'easy'});
  t('task_d6','Update the website footer','list_biz',{dueDate:iso(5)});
  t('task_d7','Pack for the weekend trip','list_trips',{dueDate:iso(8),effort:'medium'});
  t('task_d8','Call the dentist','list_inbox',{effort:'easy'});
  t('task_d9','Back up holiday photos','list_trips',{done:true,completedAt:now-3600e3});
  d.activity.a1={taskId:'task_d9',action:'completed',from:'Trips',to:'Back up holiday photos',details:'',at:now-3600e3};
  d.rules.rule_demo={title:'Weekly review',description:'',priority:'High',cadence:'Weekly',days:'Sunday',time:'10:00',timezone:'Europe/Dublin',enabled:true,link:'',createdAt:now};
}
