/* ARK Studios core: pure helpers shared by the app and its tests (no DOM access). */
(function(){
"use strict";
const STEPS=[{k:'final',l:'Final'},{k:'edit',l:'Edit'},{k:'choreo',l:'Choreo'},{k:'teach',l:'Teach'},{k:'practice',l:'Practice'}];
const uid=()=>Date.now().toString(36).slice(-4)+Math.random().toString(36).slice(2,8);
const pad=n=>String(n).padStart(2,'0');
const isoOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const todayISO=()=>isoOf(new Date());
function addDays(iso,n){const d=new Date(iso+'T00:00:00');d.setDate(d.getDate()+n);return isoOf(d)}
function daysLeft(iso){if(!iso) return null;const t=new Date(todayISO()+'T00:00:00');return Math.round((new Date(iso+'T00:00:00')-t)/864e5)}
function fmtDate(iso,opt){if(!iso) return '';try{return new Date(iso+'T00:00:00').toLocaleDateString('en-IN',opt||{day:'numeric',month:'short',year:'numeric'})}catch(e){return iso}}
function dayLabel(iso){const d=daysLeft(iso);if(d===0) return 'Today';if(d===1) return 'Tomorrow';if(d===-1) return 'Yesterday';return fmtDate(iso,{weekday:'short',day:'numeric',month:'short'})}
function fmtTime(t){if(!t) return '';const [h,m]=t.split(':').map(Number);const ap=h>=12?'pm':'am';return ((h%12)||12)+(m?':'+pad(m):'')+' '+ap}
function parseDur(v){v=String(v||'').trim().replace('.',':');if(!v) return 0;if(v.includes(':')){const [m,s]=v.split(':');return (parseInt(m)||0)*60+(parseInt(s)||0)}return Math.round((parseFloat(v)||0)*60)}
function fmtDur(sec){sec=Math.round(sec||0);if(!sec) return '';const m=Math.floor(sec/60),s=sec%60;return m+':'+pad(s)}
const money=n=>'₹'+Math.round(n||0).toLocaleString('en-IN');
const num=v=>{const n=parseFloat(String(v||'').replace(/[^\d.-]/g,''));return isFinite(n)?n:0};
function waNumber(phone){let d=String(phone||'').replace(/\D/g,'');if(d.length===11&&d[0]==='0') d=d.slice(1);if(d.length===10) d='91'+d;return d}
const waHref=(phone,text)=>`https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`;
const V1_TPL={
 full:"Hi {client} 😊\n\n*{event}* ka choreography update:\n\n{statusList}\n\n✅ {readyCount}/{totalCount} songs ready.\n\n— {studio}",
 finalize:"Hi {client} 😊\n\n{event} ke liye ye songs abhi final karne baaki hain:\n\n{finalizeList}\n\nPlease jaldi confirm kar dijiye taaki editing aur choreography start ho sake 🙏\n\n— {studio}",
 practice:"Hi {client} 😊\n\nIn songs ki choreography ho chuki hai, bas practice baaki hai:\n\n{practiceList}\n\nRoz ek baar video dekh ke practice kar lijiye 💃 Event mein sirf {daysLeft} din bache hain!\n\n— {studio}",
 custom:"Hi {client} 😊\n\n\n\n— {studio}"};
const LEAD_CHOICES=[30,60,120];
const remDefaults=()=>({rehearsal:false,leadMins:60,digest:false,digestTime:'09:00'});
// Song lists: the studio's go-to songs per kind of performance, shared by every client.
const DEFAULT_LISTS=['Bride','Groom','Couple','Family','Cousins','Sisters','Friends'];
const defaultSongLists=()=>DEFAULT_LISTS.map(name=>({id:uid(),name,songs:[]}));
const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
// Missing (new install, older save) → the defaults; an array is kept, even an empty one, with each entry repaired.
function cleanSongLists(ls){
  if(!Array.isArray(ls)) return defaultSongLists();
  return ls.filter(isObj).map(l=>({id:l.id||uid(),name:String(l.name||'').trim()||'List',
    songs:(Array.isArray(l.songs)?l.songs:[]).filter(isObj).map(x=>({id:x.id||uid(),title:String(x.title||'').trim()||'Song',artist:String(x.artist||''),dur:Number.isFinite(x.dur)&&x.dur>0?x.dur:0}))}));
}
function blank(){return {v:2,clients:[],settings:{name:'',studio:'',phone:'',upi:'',lang:'hinglish',theme:'auto',templates:{},reminders:remDefaults(),songLists:defaultSongLists(),lastAutoBackupAt:0,lastSharedBackupAt:0,backupNudgeSnoozedUntil:0},updatedAt:0}}
function normalize(s){
  const b=blank(); s=s&&typeof s==='object'?s:{};
  const st=s.settings||{};
  const rm=st.reminders&&typeof st.reminders==='object'?st.reminders:{},rd=remDefaults();
  b.settings={...b.settings,...st,templates:{},reminders:{
    rehearsal:rm.rehearsal===true,
    leadMins:LEAD_CHOICES.includes(rm.leadMins)?rm.leadMins:rd.leadMins,
    digest:rm.digest===true,
    digestTime:typeof rm.digestTime==='string'&&/^\d{2}:\d{2}$/.test(rm.digestTime)?rm.digestTime:rd.digestTime},
    songLists:cleanSongLists(st.songLists)};
  const tp=st.templates||{};
  if(s.v===2) b.settings.templates={...tp};
  else Object.keys(tp).forEach(k=>{if(tp[k]&&tp[k]!==V1_TPL[k]) b.settings.templates[k==='full'?'update':k]=tp[k]}); // keep only v1 templates she edited
  b.clients=(Array.isArray(s.clients)?s.clients:[]).map(c=>({
    id:c.id||uid(),name:c.name||'Client',phone:c.phone||'',event:c.event||'',date:c.date||'',venue:c.venue||'',
    status:c.status||'booked',source:c.source||'',notes:c.notes||'',createdAt:c.createdAt||Date.now(),
    songsIncluded:c.songsIncluded||'',rehearsalsIncluded:c.rehearsalsIncluded||'',
    performances:(c.performances||[]).map(p=>({id:p.id||uid(),title:p.title||'Performance',type:p.type||'',format:p.format||'',people:p.people||'',props:p.props||'',songList:typeof p.songList==='string'?p.songList:'',
      performers:(p.performers||[]).map(x=>({id:x.id||uid(),name:x.name||''})),
      songs:(p.songs||[]).map(x=>({id:x.id||uid(),title:x.title||'Song',artist:x.artist||'',dur:x.dur||0,cut:x.cut||'',ref:x.ref||'',tutorial:x.tutorial||'',notes:x.notes||'',steps:x.steps||{}}))})),
    rehearsals:(c.rehearsals||[]).map(r=>({id:r.id||uid(),date:r.date||todayISO(),time:r.time||'',mins:r.mins||90,place:r.place||'Studio',perfIds:r.perfIds||[],songIds:r.songIds||[],notes:r.notes||'',status:r.status||'planned',attendance:r.attendance||{}})),
    charges:(c.charges||[]).map(x=>({id:x.id||uid(),label:x.label||'Charge',amount:num(x.amount)})),
    payments:(c.payments||[]).map(x=>({id:x.id||uid(),date:x.date||todayISO(),amount:num(x.amount),mode:x.mode||'UPI',note:x.note||''}))
  }));
  b.updatedAt=s.updatedAt||0; return b;
}
function nextIdx(s){for(let i=0;i<STEPS.length;i++) if(!s.steps[STEPS[i].k]) return i;return 5}
const doneN=s=>STEPS.filter(st=>s.steps[st.k]).length;
// Next-step wording for one-row songs: "Teach next" in the row, "Taught" on its tick button.
const NEXT_VERB=['Finalise','Edit','Choreograph','Teach','Practise'];
const DONE_VERB=['Finalised','Edited','Choreographed','Taught','Practised'];
const nextStepKey=s=>{const i=nextIdx(s);return i<5?STEPS[i].k:null};
const nextStepLabel=s=>{const i=nextIdx(s);return i<5?NEXT_VERB[i]+' next':'Ready'};
const nextStepDoneLabel=s=>{const i=nextIdx(s);return i<5?DONE_VERB[i]:null};
const songsOf=c=>c.performances.flatMap(p=>p.songs);
// A performance's running time in seconds: its timed songs added up (untimed songs count as 0).
const perfDur=p=>p.songs.reduce((a,s)=>a+(Number.isFinite(s.dur)?s.dur:0),0);
const readyOf=c=>songsOf(c).filter(s=>nextIdx(s)===5).length;
function totals(c){const total=c.charges.reduce((a,x)=>a+x.amount,0),paid=c.payments.reduce((a,x)=>a+x.amount,0);return {total,paid,bal:total-paid}}
const isActive=c=>c.status==='booked'||c.status==='enquiry';
function upcomingReh(c){const t=todayISO();return c.rehearsals.filter(r=>r.status==='planned'&&r.date>=t).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))}
// What a rehearsal covers, for lists and messages: performance names, each with the songs it is for, if any.
function rehItems(c,r){
  const ids=(r&&r.songIds)||[];
  return ((r&&r.perfIds)||[]).map(id=>(c.performances||[]).find(p=>p.id===id)).filter(Boolean).map(p=>{
    const focus=p.songs.filter(s=>ids.includes(s.id)).map(s=>s.title);
    return focus.length?p.title+': '+focus.join(', '):p.title;
  });
}
// The next planned rehearsal that covers this song: one for this song, or one for its whole
// performance (or for everything) that isn't just for other songs of that performance.
// named: leave out rehearsals of everything (no performance ticked), such as a final run-through.
function nextRehFor(c,p,s,named){
  return upcomingReh(c).find(r=>{
    const ids=r.songIds||[];
    if(ids.includes(s.id)) return true;
    if(r.perfIds.length?!r.perfIds.includes(p.id):named) return false;
    return !p.songs.some(x=>ids.includes(x.id));
  })||null;
}

/* ---------- backups ---------- */
const BACKUP_MARKER='ark-studios';
const backupFileName=iso=>'ark-studios-backup-'+iso+'.json';
function parseBackup(text){
  let d;
  try{d=JSON.parse(String(text||'').trim())}catch(e){throw new Error('not-a-backup')}
  if(!d||typeof d!=='object'||!Array.isArray(d.clients)) throw new Error('not-a-backup');
  return d;
}

// The payment a receipt is for: the one with that id, else the latest by date (later in the list on a tie).
function receiptPayment(c,id){
  const ps=(c&&c.payments)||[];
  const hit=id&&ps.find(x=>x.id===id);
  if(hit) return hit;
  let last=null;
  for(const x of ps) if(!last||String(x.date||'').localeCompare(String(last.date||''))>=0) last=x;
  return last;
}
// Functions typed in as custom (not in the built-in list), each once, A to Z, so they can be picked again.
function customFuncs(clients,known){
  const seen=new Set((known||[]).map(x=>String(x).toLowerCase())),out=[];
  for(const c of clients||[]) for(const p of (c&&c.performances)||[]){
    const t=String((p&&p.type)||'').trim(),k=t.toLowerCase();
    if(t&&!seen.has(k)){seen.add(k);out.push(t)}
  }
  return out.sort((a,b)=>a.localeCompare(b));
}
// Words of a name for matching: lower case, letters only, "'s" and a plural s dropped ("Bride's", "Brides" → bride).
const nameWords=t=>String(t||'').toLowerCase().replace(/['’]s\b/g,'').split(/[^\p{L}]+/u).filter(Boolean).map(w=>w.length>3&&w.endsWith('s')?w.slice(0,-1):w);
// The list for a performance: the one picked for it while that list exists, else a guess from its title.
// A list fits when every word of its name is in the title; the one named latest in the title wins
// ("Bride's sisters" → Sisters), the earlier list on a tie.
function listFor(lists,p){
  lists=lists||[];
  const picked=p&&p.songList&&lists.find(l=>l.id===p.songList);
  if(picked) return picked;
  const words=nameWords(p&&p.title);
  let best=null,bestAt=-1;
  for(const l of lists){
    const need=nameWords(l.name);if(!need.length) continue;
    const at=need.map(w=>words.lastIndexOf(w));
    if(at.some(i=>i<0)) continue;
    const pos=Math.max(...at);
    if(pos>bestAt){best=l;bestAt=pos}
  }
  return best;
}
// "1. Kudmayi (Rocky Aur Rani) – 3:40", one line per song in list order; film and duration only when set.
function songOptionsText(l){
  const ss=(l&&l.songs)||[];
  return ss.length?ss.map((x,i)=>`${i+1}. ${x.title}${x.artist?' ('+x.artist+')':''}${x.dur?' – '+fmtDur(x.dur):''}`).join('\n'):'—';
}
// The state a restored backup becomes. A backup from before song lists knows nothing about them,
// so the lists already on the phone stay rather than being swapped for empty defaults.
function fromBackup(d,currentLists){
  const s=normalize(d);
  if(!(d&&d.settings&&Array.isArray(d.settings.songLists))) s.settings.songLists=currentLists;
  return s;
}
const api={fromBackup,listFor,songOptionsText,customFuncs,receiptPayment,LEAD_CHOICES,STEPS,V1_TPL,uid,pad,isoOf,todayISO,addDays,daysLeft,fmtDate,dayLabel,fmtTime,parseDur,fmtDur,money,num,waNumber,waHref,nextIdx,doneN,nextStepKey,nextStepLabel,nextStepDoneLabel,songsOf,perfDur,readyOf,totals,isActive,upcomingReh,rehItems,nextRehFor,blank,normalize,BACKUP_MARKER,backupFileName,parseBackup};
if(typeof module!=='undefined'&&module.exports) module.exports=api; else window.TaalCore=api;
})();
