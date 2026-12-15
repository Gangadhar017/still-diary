'use strict';
const $=id=>document.getElementById(id);
const icons={book:'<path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 1 0 0 4h13"/><path d="M8 7h7M8 11h5"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',heart:'<path d="M20.8 8.4c0 5-8.8 10.1-8.8 10.1S3.2 13.4 3.2 8.4a4.7 4.7 0 0 1 8.8-2.2 4.7 4.7 0 0 1 8.8 2.2Z"/>',chart:'<path d="M4 20V4M4 20h16M8 15v-3M12 15V7M16 15v-5M20 15V5"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="m10 3-.7 2.2-2 .9L5 5l-2 2 1.1 2.3-.9 2L1 12l2.2.7.9 2L3 17l2 2 2.3-1.1 2 .9.7 2.2h4l.7-2.2 2-.9L19 19l2-2-1.1-2.3.9-2 2.2-.7-2.2-.7-.9-2L21 7l-2-2-2.3 1.1-2-.9L14 3Z" transform="translate(1 1) scale(.92)"/>',shield:'<path d="M12 22s8-4 8-12V5l-8-3-8 3v5c0 8 8 12 8 12Z"/><path d="m9 12 2 2 4-4"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',chevron:'<path d="m7 10 5 5 5-5"/>',back:'<path d="m14 6-6 6 6 6M8 12h13"/>',check:'<path d="m5 12 4 4L19 6"/>',moon:'<path d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/>',trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3"/>',tag:'<path d="M3 3h9l9 9-9 9-9-9V3Z"/><circle cx="8" cy="8" r="1"/>',refresh:'<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>',left:'<path d="m15 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>'};
function icon(n){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(icons[n]||'')+'</svg>'}
function fillIcons(root=document){root.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon))}
fillIcons();
const moods=[['amazing','😄','Great'],['good','🙂','Good'],['neutral','😐','Okay'],['low','😔','Low'],['rough','😣','Rough']];
const prompts=['What was one small thing that made you smile today?','What is taking up the most space in your mind right now?','What did you learn about yourself today?','What would you tell your future self about this moment?','What are you grateful for, even on a difficult day?','What do you need more of tomorrow?','Describe a moment you wish you could remember forever.','What is something you’re proud of, however small?'];
const KEY='still.diary.v1';let entries=[],draft=null,view='journal',sortDesc=true,calDate=new Date(),vault=null,cryptoKey=null,locked=false,blocked=false,saveQueue=Promise.resolve(true),promptIndex=0,toastTimeout;
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const dateStr=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const today=()=>dateStr(new Date());
const parseDate=s=>new Date(s+'T12:00:00');
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(parseDate(s))&&dateStr(parseDate(s))===s;
const fmt=(s,options)=>parseDate(s).toLocaleDateString(undefined,options);
const wordCount=s=>s.trim()?s.trim().split(/\s+/u).length:0;
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const emptyEntry=(date=today())=>({id:uid(),date,title:'',body:'',mood:'',tags:[],favorite:false,updated:Date.now()});
const meaningful=e=>!!(e.title.trim()||e.body.trim()||e.mood||e.tags.length||e.favorite);
const moodInfo=m=>moods.find(x=>x[0]===m);
function toast(msg){$('toast').textContent=msg;$('toast').classList.remove('hidden');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>$('toast').classList.add('hidden'),3300)}
function showSave(msg){$('saveState').innerHTML=icon('check')+' '+esc(msg)}
function setTheme(theme){document.body.classList.toggle('dark',theme==='dark');try{localStorage.setItem('still.theme',theme)}catch{}$('themeToggle').innerHTML=icon(theme==='dark'?'sun':'moon')}
try{setTheme(localStorage.getItem('still.theme')||'light')}catch{setTheme('light')}
$('themeToggle').onclick=()=>setTheme(document.body.classList.contains('dark')?'light':'dark');
function sanitizeEntries(input){if(!Array.isArray(input))throw Error('Invalid diary entries');let seen=new Set();return input.map(e=>{if(!e||typeof e.id!=='string'||!validDate(e.date)||typeof e.title!=='string'||typeof e.body!=='string'||seen.has(e.id))throw Error('Invalid or duplicate entry');seen.add(e.id);return {id:e.id,date:e.date,title:e.title,body:e.body,mood:moodInfo(e.mood)?e.mood:'',tags:Array.isArray(e.tags)?[...new Set(e.tags.filter(t=>typeof t==='string').map(t=>t.slice(0,40)))].slice(0,50):[],favorite:!!e.favorite,updated:Number.isFinite(e.updated)?e.updated:Date.now()}})}
const b64=a=>{let r='';for(let i=0;i<a.length;i+=8192)r+=String.fromCharCode(...a.slice(i,i+8192));return btoa(r)};
const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const encoder=new TextEncoder(), decoder=new TextDecoder();
async function derive(password,salt){if(!crypto.subtle)throw Error('Encryption requires a secure browser context.');const material=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function encrypt(payload,key,salt){const iv=crypto.getRandomValues(new Uint8Array(12));const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encoder.encode(payload));return {version:1,encrypted:true,salt,iv:b64(iv),data:b64(new Uint8Array(data))}}
async function decrypt(record,password){const k=await derive(password,bytes(record.salt));const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(record.iv)},k,bytes(record.data));return {key:k,entries:sanitizeEntries(JSON.parse(decoder.decode(plain)))}}
function persist(){
 if(locked||blocked){showSave('Not saved');return Promise.resolve(false);}
 const payload=JSON.stringify(entries),key=cryptoKey,salt=vault?.salt;
 showSave('Saving…');
 if(!key){try{localStorage.setItem(KEY,JSON.stringify({version:1,entries:JSON.parse(payload)}));showSave('Saved locally');return Promise.resolve(true)}catch{showSave('Not saved');toast('Storage unavailable or full. Export a backup in Settings.');return Promise.resolve(false)}}
 saveQueue=saveQueue.catch(()=>false).then(async()=>{try{const record=await encrypt(payload,key,salt);localStorage.setItem(KEY,JSON.stringify(record));vault=record;showSave('Saved securely');return true}catch{showSave('Not saved');toast('Could not save. Export a backup before closing.');return false}});
 return saveQueue
}
function updateDraft(){
 if(!draft||locked)return;
 draft.title=$('title').value;draft.body=$('body').value;if(validDate($('entryDate').value))draft.date=$('entryDate').value;
 const found=entries.findIndex(e=>e.id===draft.id);
 if(meaningful(draft)||found>=0){draft.updated=Date.now();const copy={...draft,tags:[...draft.tags]};if(found<0)entries.push(copy);else entries[found]=copy;persist()}
 else showSave('Ready to write');
 renderList();renderWords();renderDate();
}
function renderWords(){const wc=wordCount($('body').value);$('wordCount').textContent=wc+' '+(wc===1?'word':'words');$('readTime').textContent=(wc?Math.max(1,Math.ceil(wc/220)):0)+' min read'}
function renderDate(){if(!draft)return;const s=draft.date;$('todayLabel').textContent=s===today()?'Today · '+fmt(s,{weekday:'long'}):fmt(s,{weekday:'long',month:'long',day:'numeric',year:'numeric'});$('crumbDetail').textContent=s===today()?'Today':fmt(s,{month:'short',day:'numeric'})}
function renderMood(){ $('moodPicker').innerHTML=moods.map(([value,emoji,label])=>'<button type="button" data-mood="'+value+'" class="mood '+(draft.mood===value?'active':'')+'" aria-pressed="'+(draft.mood===value)+'"><span>'+emoji+'</span>'+label+'</button>').join('');$('moodPicker').querySelectorAll('button').forEach(b=>b.onclick=()=>{draft.mood=draft.mood===b.dataset.mood?'':b.dataset.mood;renderMood();updateDraft()})}
function renderTags(){$('tags').innerHTML=draft.tags.map((t,i)=>'<span class="chip">'+esc(t)+' <button aria-label="Remove tag" data-index="'+i+'">×</button></span>').join('');$('tags').querySelectorAll('button').forEach(b=>b.onclick=()=>{draft.tags.splice(Number(b.dataset.index),1);renderTags();updateDraft()})}
function renderEditor(){if(!draft)return;$('entryDate').value=draft.date;$('title').value=draft.title;$('body').value=draft.body;$('tagInput').value='';$('favorite').classList.toggle('on',draft.favorite);$('favorite').setAttribute('aria-pressed',String(draft.favorite));renderMood();renderTags();renderWords();renderDate();showSave(meaningful(draft)?(cryptoKey?'Saved securely':'Saved locally'):'Ready to write')}
function showEditor(){ $('editor').classList.remove('hidden');$('page').classList.add('hidden');$('app').classList.add('mobile-editor');$('app').classList.remove('mobile-page');$('crumb').textContent=view==='favorites'?'Favorites':'Journal';renderDate()}
function openEntry(entry,show=true){draft={...entry,tags:[...entry.tags]};if(!['journal','favorites'].includes(view)){view='journal';renderView(false)}renderEditor();renderList();if(show)showEditor()}
function createEntry(date=today(),show=true){if(locked)return;view='journal';renderView(false);openEntry(emptyEntry(date),show);if(show)setTimeout(()=>$('title').focus(),30)}
function renderList(){
 const search=$('search').value.toLowerCase().trim();
 const all=entries.filter(e=>(view!=='favorites'||e.favorite)&&(!search||[e.title,e.body,e.date,e.mood,...e.tags].join(' ').toLowerCase().includes(search))).sort((a,b)=>(sortDesc?-1:1)*(a.date.localeCompare(b.date)||a.updated-b.updated));
 $('navCount').textContent=entries.length;$('entryCount').textContent=all.length+' '+(all.length===1?'entry':'entries');$('sortLabel').textContent=sortDesc?'Newest first':'Oldest first';
 let html='',lastMonth='';
 if(!all.length){html='<div class="empty-list"><div class="empty-icon">'+icon(view==='favorites'?'heart':'book')+'</div><b>'+ (search?'No matching entries':view==='favorites'?'No favorites yet':'Your story starts here')+'</b><div>'+(search?'Try a different search.':view==='favorites'?'Tap the heart on an entry to keep it close.':'Every day holds something worth remembering.')+'</div>'+(!search&&view==='journal'?'<button class="secondary" id="emptyNew" style="margin-top:17px">Write your first entry</button>':'')+'</div>'}
 for(const e of all){const month=fmt(e.date,{month:'long',year:'numeric'});if(month!==lastMonth){html+='<div class="month-label">'+esc(month)+'</div>';lastMonth=month}
 html+='<button class="entry-item '+(draft?.id===e.id?'selected':'')+'" data-entry="'+esc(e.id)+'"><div class="entry-meta"><span>'+esc(fmt(e.date,{weekday:'short',month:'short',day:'numeric'}))+'</span><span>'+(e.favorite?'♥ ':'')+(moodInfo(e.mood)?.[1]||'')+'</span></div><h3>'+esc(e.title.trim()||'Untitled entry')+'</h3><p>'+esc(e.body.trim()||'No written reflection yet.')+'</p>'+(e.tags.length?'<div class="mini-tags">'+e.tags.slice(0,3).map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>':'')+'</button>'}
 $('list').innerHTML=html;$('list').querySelectorAll('[data-entry]').forEach(b=>b.onclick=()=>openEntry(entries.find(e=>e.id===b.dataset.entry)));$('emptyNew')?.addEventListener('click',()=>createEntry());
}
function renderView(mobile=true){
 document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
 $('collectionTitle').textContent={journal:'Journal',favorites:'Favorites',calendar:'Calendar',insights:'Insights',settings:'Settings'}[view];
 $('collectionLabel').textContent=view==='journal'?'YOUR SPACE':'YOUR DIARY';
 const listMode=['journal','favorites'].includes(view);
 $('listTools').classList.toggle('hidden',!listMode);$('list').classList.toggle('hidden',!listMode);$('sideContent').innerHTML=listMode?'':'<div class="side-content"><p>'+({calendar:'Look back on the days that made you.',insights:'Notice the patterns in your everyday life.',settings:'Make this space yours. Your entries stay on this device.'}[view])+'</p></div>';
 $('crumb').textContent=$('collectionTitle').textContent;$('crumbDetail').textContent=listMode?'Today':'Overview';
 if(listMode){$('page').classList.add('hidden');$('editor').classList.remove('hidden');if(mobile)$('app').classList.remove('mobile-page','mobile-editor');renderList();renderDate()}
 else{$('editor').classList.add('hidden');$('page').classList.remove('hidden');$('app').classList.add('mobile-page');$('app').classList.remove('mobile-editor');if(view==='calendar')renderCalendar();if(view==='insights')renderInsights();if(view==='settings')renderSettings()}
}
function renderCalendar(){
 const y=calDate.getFullYear(),m=calDate.getMonth(),first=new Date(y,m,1),start=new Date(y,m,1-first.getDay());
 let html='<h2>Calendar</h2><p>Find a day to revisit, or start a new memory.</p><div class="calendar-head"><h3>'+esc(first.toLocaleDateString(undefined,{month:'long',year:'numeric'}))+'</h3><div class="calendar-controls"><button class="icon-button" id="calPrev" aria-label="Previous month">'+icon('left')+'</button><button class="secondary" id="calToday">Today</button><button class="icon-button" id="calNext" aria-label="Next month">'+icon('right')+'</button></div></div><div class="calendar-grid">'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=>'<div class="weekday">'+d+'</div>').join('');
 for(let i=0;i<42;i++){const d=new Date(start);d.setDate(start.getDate()+i);const s=dateStr(d),matches=entries.filter(e=>e.date===s),mood=matches.find(e=>e.mood)?.mood;html+='<button data-day="'+s+'" class="day '+(d.getMonth()!==m?'other ':'')+(s===today()?'today ':'')+(matches.length?'has':'')+'" aria-label="'+esc(s+', '+matches.length+' entries')+'">'+d.getDate()+(matches.length?'<div>'+(moodInfo(mood)?.[1]||'•')+(matches.length>1?' '+matches.length:'')+'</div>':'')+'</button>'}
 $('page').innerHTML=html+'</div><p style="font-size:13px">Highlighted days contain diary entries.</p>';
 $('calPrev').onclick=()=>{calDate=new Date(y,m-1,1);renderCalendar()};$('calNext').onclick=()=>{calDate=new Date(y,m+1,1);renderCalendar()};$('calToday').onclick=()=>{calDate=new Date();renderCalendar()};$('page').querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{const e=entries.filter(e=>e.date===b.dataset.day).sort((a,b)=>b.updated-a.updated)[0];e?openEntry(e):createEntry(b.dataset.day)})
}
function renderInsights(){
 const words=entries.reduce((n,e)=>n+wordCount(e.body),0),days=new Set(entries.map(e=>e.date)),d=new Date();let streak=0;if(!days.has(dateStr(d)))d.setDate(d.getDate()-1);while(days.has(dateStr(d))){streak++;d.setDate(d.getDate()-1)}
 const counts=moods.map(([value,emoji,label])=>[emoji,label,entries.filter(e=>e.mood===value).length]);const total=counts.reduce((n,x)=>n+x[2],0);
 $('page').innerHTML='<h2>Your reflections</h2><p>Small moments add up. Here’s what you’ve recorded.</p><div class="stats"><div class="stat"><strong>'+entries.length+'</strong><small>Entries</small></div><div class="stat"><strong>'+words.toLocaleString()+'</strong><small>Words written</small></div><div class="stat"><strong>'+streak+'</strong><small>Day streak</small></div></div><div class="settings-card"><h3>Mood overview</h3><p>'+ (total?total+' reflections with a mood':'Select a mood when writing to start seeing your patterns.')+'</p>'+counts.map(([emoji,label,n])=>'<div class="bar-row"><span>'+emoji+' '+label+'</span><div class="bar-track"><div class="bar-fill" style="width:'+(total?100*n/total:0)+'%"></div></div><span>'+n+'</span></div>').join('')+'</div><div class="settings-card"><h3>Journaling days</h3><p>You’ve written on <b>'+days.size+'</b> different days, with <b>'+entries.filter(e=>e.favorite).length+'</b> favorite memories.</p></div>'
}
function dialog(title,body,action='Continue'){const modal=$('modal');$('modalContent').innerHTML='<h2>'+esc(title)+'</h2>'+body;$('modalOk').textContent=action;modal.returnValue='cancel';modal.showModal();return new Promise(resolve=>modal.addEventListener('close',()=>resolve(modal.returnValue==='ok'),{once:true}))}
function downloadFile(name,content,type='application/json'){if(window.webkit?.messageHandlers?.stillExport){window.webkit.messageHandlers.stillExport.postMessage({name,content,type});return}const a=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
async function enableLock(){
 if(blocked){toast('Reload or export your diary before changing protection.');return}if(!globalThis.crypto?.subtle){toast('Password encryption is unavailable in this browser context.');return}
 const ok=await dialog('Protect your diary','<p>Choose a password of at least 8 characters. It encrypts your entries on this device. Keep it safe: there is no password recovery.</p><label for="pw1">New password</label><input id="pw1" type="password" autocomplete="new-password" minlength="8" required><label for="pw2">Confirm password</label><input id="pw2" type="password" autocomplete="new-password" minlength="8" required>','Enable lock');
 if(!ok)return;const p=$('pw1').value;if(p.length<8||p!==$('pw2').value){toast('Use matching passwords of at least 8 characters.');return}
 try{const salt=crypto.getRandomValues(new Uint8Array(16)),key=await derive(p,salt),record=await encrypt(JSON.stringify(entries),key,b64(salt));localStorage.setItem(KEY,JSON.stringify(record));cryptoKey=key;vault=record;showSave('Saved securely');toast('Password protection enabled.');renderSettings()}catch{toast('Could not enable encryption. Your diary was not changed.')}
}
async function doLock(){
 if(!cryptoKey)return;if(blocked){toast('Reload the diary before locking.');return}const saved=await saveQueue;if(!saved){toast('Please resolve the saving error before locking.');return}
 locked=true;cryptoKey=null;entries=[];draft=null;$('title').value='';$('body').value='';$('tagInput').value='';$('search').value='';$('tags').innerHTML='';$('list').innerHTML='';$('page').innerHTML='';$('app').classList.add('hidden');$('lockScreen').classList.remove('hidden');$('unlockPassword').value='';$('unlockError').textContent='';$('unlockPassword').focus()
}
async function disableLock(){
 const ok=await dialog('Remove password protection?','<p>Entries will remain on this device but will no longer be encrypted. Enter your password to confirm.</p><label for="disablePw">Password</label><input id="disablePw" type="password" required autocomplete="current-password">','Remove lock');if(!ok)return;
 try{await saveQueue;await decrypt(vault,$('disablePw').value);localStorage.setItem(KEY,JSON.stringify({version:1,entries}));cryptoKey=null;vault=null;toast('Password protection removed.');renderSettings()}catch{toast('Password incorrect or storage unavailable.')}
}
