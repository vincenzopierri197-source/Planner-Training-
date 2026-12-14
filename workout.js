'use strict';
const DB=window.WORKOUT_EXERCISES||[];
const CUSTOM_KEY='planner-custom-exercises-v1',KEY='planner-workout-log-v1';
let customExercises=readCustomExercises(),sessions=readSessions(),draft=[];
const $=id=>document.getElementById(id);
function readCustomExercises(){try{const x=JSON.parse(PlannerStorage.get(CUSTOM_KEY)||'[]');return Array.isArray(x)?x:[]}catch{return []}}
function allExercises(){return [...DB,...customExercises]}
function saveCustomExercises(){PlannerStorage.set(CUSTOM_KEY,JSON.stringify(customExercises))}

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Date().toISOString().slice(0,10);
$('sessionDate').value=today();
function readSessions(){try{return JSON.parse(PlannerStorage.get(KEY)||'[]')}catch{return []}}
function persist(){PlannerStorage.set(KEY,JSON.stringify(sessions))}
function exercise(id){return allExercises().find(e=>e.id===id)}
function switchTab(name){document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.id==='tab-'+name));document.querySelectorAll('.navbtn').forEach(x=>x.setAttribute('aria-selected',String(x.dataset.tab===name)));if(name==='progress')renderProgress();if(name==='history')renderHistory();if(name==='body')renderMuscle()}
document.querySelectorAll('.navbtn').forEach(b=>b.addEventListener('click',()=>switchTab(b.dataset.tab)));
$('openBody').onclick=()=>switchTab('body');
function addExercise(id){const ex=exercise(id);if(!ex||draft.some(x=>x.id===id))return;const count=Number(ex.defaultSets)||3;draft.push({id,restSeconds:Number(ex.restSeconds)||recommendedRest(ex),sets:Array.from({length:Math.max(1,Math.min(20,count))},()=>({kg:'',reps:'',rir:''}))});renderDraft();$('saveMessage').textContent='Esercizio aggiunto alla seduta.'}
function previousPerformance(id){
 return [...sessions].sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(Number(b.id)||0)-(Number(a.id)||0))
  .map(session=>({session,exercise:session.exercises.find(item=>item.id===id)}))
  .find(item=>item.exercise&&Array.isArray(item.exercise.sets)&&item.exercise.sets.some(set=>Number(set.kg)>0&&Number(set.reps)>0))||null;
}
function targetRepRange(ex){
 const raw=String(ex?.defaultReps||ex?.repRange||'8-12');
 const values=raw.match(/\\d+/g)?.map(Number)||[];
 const low=values.length?values[0]:8,high=values.length>1?values[1]:(values.length===1?values[0]:12);
 return {low:Math.min(low,high),high:Math.max(low,high),label:values.length>1?raw:'8–12 (range guida)'};
}
function progressionPanel(item,idx){
 const previous=previousPerformance(item.id);
 if(!previous)return '<div class="mt-3 rounded-lg border border-slate-700 bg-slate-900/70 p-3 text-xs muted">Prima registrazione: completa le serie e salva la seduta. Da quel momento troverai qui un suggerimento basato sullo storico.</div>';
 const sets=previous.exercise.sets.filter(set=>Number(set.kg)>0&&Number(set.reps)>0);
 const rirKnown=sets.length>0&&sets.every(set=>set.rir!==null&&set.rir!==undefined&&set.rir!=='');
 const ex=exercise(item.id),range=targetRepRange(ex);
 let advice='';
 if(!rirKnown) advice='RIR non disponibile nell’ultima seduta. Ripeti carico e ripetizioni precedenti e registra il RIR per rendere la progressione più precisa.';
 else if(sets.some(set=>Number(set.rir)<2)) advice='Almeno una serie è arrivata a RIR 0–1: consolida carico e ripetizioni. Non aumentare il peso in questa seduta.';
 else if(sets.every(set=>Number(set.reps)>=range.high)){
  const step=String(ex?.pattern||'').toLowerCase()==='isolation'?1.25:2.5;
  const previousLoad=Math.max(...sets.map(set=>Number(set.kg)));
  advice='Hai raggiunto il limite alto ('+range.high+' ripetizioni) in tutte le serie con almeno 2 RIR: puoi provare +'+step.toLocaleString('it-IT')+' kg (da '+previousLoad.toLocaleString('it-IT')+' a '+(previousLoad+step).toLocaleString('it-IT')+' kg), mantenendo le ripetizioni nel range e verificando tecnica e disponibilità dei microcarichi.';
 }else if(sets.every(set=>Number(set.reps)<range.high)) advice='Hai almeno 2 RIR in tutte le serie ma non hai ancora raggiunto il limite alto del range ('+range.low+'–'+range.high+'): prova ad aggiungere 1 ripetizione per serie, senza aumentare il carico.';
 else advice='Prestazione non uniforme rispetto al range '+range.low+'–'+range.high+'. Mantieni il carico e consolida le serie prima di aumentarlo.';
 const summary=sets.map(set=>Number(set.kg)+' kg × '+Number(set.reps)+(set.rir===null||set.rir===undefined?'':' · RIR '+Number(set.rir))).join(' / ');
 return '<div class="mt-3 rounded-lg border border-violet-400/30 bg-violet-950/25 p-3"><p class="text-[11px] uppercase tracking-wide text-violet-200 font-semibold">Progressione · ultima seduta '+esc(previous.session.date||'data n/d')+'</p><p class="text-xs muted mt-1">Serie: '+esc(summary)+'</p><p class="text-xs muted mt-1">Range di riferimento: '+esc(range.label)+'</p><p class="text-sm mt-2">'+esc(advice)+'</p><button type="button" class="text-xs text-violet-300 underline mt-2" data-repeat-last="'+idx+'">Riprendi ultima prestazione</button></div>';
}
function recommendedRest(ex){
 const pattern=String(ex?.pattern||'').toLocaleLowerCase('it');
 if(pattern.includes('squat')||pattern.includes('hinge'))return 180;
 if(pattern==='push')return 150;
 if(pattern==='pull'||pattern.includes('pull'))return 120;
 if(pattern.includes('isolation'))return 75;
 if(pattern.includes('rotation')||pattern.includes('core'))return 60;
 return 90;
}
function formatTimer(seconds){const n=Math.max(0,Math.ceil(Number(seconds)||0));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
let restTimer={idx:null,remaining:0,endsAt:0,interval:null};
function stopRestTimer(){if(restTimer.interval)clearInterval(restTimer.interval);restTimer.interval=null}
function paintRestTimer(){
 if(restTimer.idx===null)return;
 const display=document.querySelector('[data-timer-display="'+restTimer.idx+'"]');
 const start=document.querySelector('[data-timer-start="'+restTimer.idx+'"]');
 if(display)display.textContent=formatTimer(restTimer.remaining);
 if(start)start.textContent=restTimer.interval?'Pausa':'Riprendi recupero';
}
function finishRestTimer(){
 stopRestTimer();restTimer.remaining=0;paintRestTimer();
 if(navigator.vibrate)navigator.vibrate([250,120,250]);
 try{const AudioCtx=window.AudioContext||window.webkitAudioContext;if(AudioCtx){const ctx=new AudioCtx(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.connect(gain);gain.connect(ctx.destination);osc.frequency.value=880;gain.gain.value=.12;osc.start();osc.stop(ctx.currentTime+.45);osc.onended=()=>ctx.close()}}catch{}
 if('Notification'in window&&Notification.permission==='granted')new Notification('Recupero terminato',{body:'Puoi riprendere la prossima serie.'});
}
function startRestTimer(idx){
 if('Notification'in window&&Notification.permission==='default')Notification.requestPermission().catch(()=>{});
 if(restTimer.idx!==idx){stopRestTimer();restTimer={idx,remaining:Number(draft[idx]?.restSeconds)||recommendedRest(exercise(draft[idx]?.id)),endsAt:0,interval:null}}
 if(restTimer.interval){restTimer.remaining=Math.max(0,Math.ceil((restTimer.endsAt-Date.now())/1000));stopRestTimer();paintRestTimer();return}
 if(restTimer.remaining<=0)restTimer.remaining=Number(draft[idx]?.restSeconds)||recommendedRest(exercise(draft[idx]?.id));
 restTimer.endsAt=Date.now()+restTimer.remaining*1000;
 restTimer.interval=setInterval(()=>{restTimer.remaining=Math.max(0,Math.ceil((restTimer.endsAt-Date.now())/1000));paintRestTimer();if(restTimer.remaining<=0)finishRestTimer()},250);
 paintRestTimer();
}
function resetRestTimer(idx){if(restTimer.idx===idx){stopRestTimer();restTimer.remaining=Number(draft[idx]?.restSeconds)||recommendedRest(exercise(draft[idx]?.id));paintRestTimer()}}
function curveFamily(value){const x=String(value||'').toLocaleLowerCase('it');if(x.includes('campana'))return 'campana';if(x.includes('ascendente'))return 'ascendente';if(x.includes('discendente'))return 'discendente';if(x.includes('isometrica'))return 'isometrica';return x}
function substitutionCandidates(id){
 const source=exercise(id);if(!source?.pattern||String(source.pattern).toLocaleLowerCase('it')==='custom')return [];
 const sourceCurve=curveFamily(source.curva),sourceTarget=String(source.target||'').toLocaleLowerCase('it').split(/[(/,;]/)[0].trim();
 return allExercises().filter(candidate=>candidate.id!==id&&!draft.some(item=>item.id===candidate.id)&&String(candidate.pattern||'').toLocaleLowerCase('it')===String(source.pattern).toLocaleLowerCase('it')&&curveFamily(candidate.curva)===sourceCurve)
 .map(candidate=>{const sameGroup=candidate.gruppo===source.gruppo,targetMatch=sourceTarget&&String(candidate.target||'').toLocaleLowerCase('it').includes(sourceTarget);return {...candidate,score:(sameGroup?4:0)+(targetMatch?3:0),sameCurve:true,sameGroup}})
 .sort((a,b)=>b.score-a.score||a.nome.localeCompare(b.nome,'it')).slice(0,4);
}
function showSubstitutes(idx){
 const box=document.querySelector('[data-substitute-list="'+idx+'"]');if(!box)return;
 if(!box.classList.contains('hidden')){box.classList.add('hidden');return}
 const source=exercise(draft[idx]?.id),items=substitutionCandidates(draft[idx]?.id);
 box.classList.remove('hidden');
 box.innerHTML=items.length?'<p class="text-xs muted mb-2">Alternative con lo stesso pattern; sono mostrate prima quelle con curva di resistenza più simile.</p>'+items.map(item=>'<button type="button" class="block w-full text-left rounded-lg border border-slate-700 p-2 mb-2" data-substitute="'+idx+'" data-substitute-id="'+esc(item.id)+'"><b class="text-sm">'+esc(item.nome)+'</b><span class="block muted text-xs mt-1">'+esc(item.gruppo)+' · '+esc(item.attrezzatura)+'</span><span class="block text-xs mt-1">'+(item.sameCurve?'Curva compatibile':'Curva diversa')+' · '+(item.sameGroup?'stesso distretto':'distretto diverso')+'</span></button>').join(''):'<p class="muted text-sm">Non ci sono alternative nel catalogo con lo stesso pattern. Nessuna sostituzione approssimativa è stata proposta.</p>';
 box.querySelectorAll('[data-substitute-id]').forEach(button=>button.onclick=()=>{const target=exercise(button.dataset.substituteId);if(!target)return;const current=draft[idx];current.id=target.id;current.restSeconds=recommendedRest(target);const count=Number(target.defaultSets)||current.sets.length||3;if(!current.sets.length)current.sets=Array.from({length:count},()=>({kg:'',reps:'',rir:''}));stopRestTimer();restTimer={idx:null,remaining:0,endsAt:0,interval:null};renderDraft();renderSearch();$('saveMessage').textContent='Esercizio sostituito. Le serie già inserite sono state mantenute: verifica carico e ripetizioni per la nuova variante.'});
}
function renderDraft(){
 const root=$('workoutExercises');$('emptyWorkout').style.display=draft.length?'none':'block';
 root.querySelectorAll('.exercise-entry').forEach(x=>x.remove());
 draft.forEach((item,idx)=>{const ex=exercise(item.id);if(!ex)return;const card=document.createElement('article');card.className='exercise-entry rounded-xl border border-slate-700 bg-slate-950/40 p-3';card.innerHTML='<div class="exercise-head"><div class="exercise-title"><h4 class="font-semibold">'+esc(ex.nome)+'</h4><p class="muted text-xs mt-1">'+esc(ex.gruppo)+' · '+esc(ex.attrezzatura)+'</p></div><button class="remove-exercise" data-remove="'+idx+'">Rimuovi</button></div><div class="flex flex-wrap gap-2 mt-2"><button type="button" class="text-xs text-violet-300 underline" data-substitute-toggle="'+idx+'">Sostituisci esercizio</button><span class="muted text-xs">Pattern: '+esc(ex.pattern||'non specificato')+' · Curva: '+esc(ex.curva||'non specificata')+'</span></div><div class="hidden mt-2 rounded-lg border border-slate-700 p-3" data-substitute-list="'+idx+'"></div>'+progressionPanel(item,idx)+'<label class="rest-field text-xs muted">Recupero tra le serie (secondi) · suggeriti '+recommendedRest(ex)+' s<input type="number" min="0" max="3600" step="15" class="field mt-1" data-rest-ex="'+idx+'" value="'+esc(item.restSeconds??recommendedRest(ex))+'"></label><div class="flex flex-wrap items-center gap-2 mt-2" data-rest-timer="'+idx+'"><button type="button" class="secondary text-xs" data-timer-start="'+idx+'">Avvia recupero</button><button type="button" class="secondary text-xs" data-timer-reset="'+idx+'">Azzera</button><span class="stat text-sm font-semibold" data-timer-display="'+idx+'">'+formatTimer(item.restSeconds??recommendedRest(ex))+'</span></div><div class="set-head text-xs muted mt-3"><span>Serie</span><span>Kg</span><span>Reps</span><span>RIR</span><span></span></div><div class="space-y-2 mt-2">'+item.sets.map((s,j)=>'<div class="setrow"><span class="set-number">'+(j+1)+'</span><input type="number" min="0" step="0.5" placeholder="kg" aria-label="Carico kg" data-ex="'+idx+'" data-set="'+j+'" data-field="kg" value="'+esc(s.kg)+'"><input type="number" min="0" step="1" placeholder="reps" aria-label="Ripetizioni" data-ex="'+idx+'" data-set="'+j+'" data-field="reps" value="'+esc(s.reps)+'"><input type="number" min="0" max="10" step="1" placeholder="RIR" aria-label="Ripetizioni in riserva" data-ex="'+idx+'" data-set="'+j+'" data-field="rir" value="'+esc(s.rir)+'"><button class="delete-set" data-delset="'+idx+'" data-set="'+j+'" aria-label="Elimina serie">×</button></div>').join('')+'</div><button class="text-xs text-violet-300 mt-3" data-addset="'+idx+'">+ Aggiungi serie</button>';
  root.appendChild(card);
 });
 root.querySelectorAll('[data-repeat-last]').forEach(b=>b.onclick=()=>{
  const idx=Number(b.dataset.repeatLast),previous=draft[idx]&&previousPerformance(draft[idx].id);
  if(!previous)return;
  draft[idx].sets=previous.exercise.sets.filter(set=>Number(set.kg)>0&&Number(set.reps)>0).map(set=>({kg:String(set.kg),reps:String(set.reps),rir:set.rir===null||set.rir===undefined?'':String(set.rir)}));
  draft[idx].restSeconds=Number(previous.exercise.restSeconds??draft[idx].restSeconds)||0;
  renderDraft();$('saveMessage').textContent='Ultima prestazione caricata: controlla i valori e adattali se necessario.';
 });
 root.querySelectorAll('[data-rest-ex]').forEach(i=>i.onchange=()=>{draft[+i.dataset.restEx].restSeconds=Math.max(0,Math.min(3600,Number(i.value)||0))});
 root.querySelectorAll('[data-substitute-toggle]').forEach(b=>b.onclick=()=>showSubstitutes(+b.dataset.substituteToggle));
 root.querySelectorAll('[data-timer-start]').forEach(b=>b.onclick=()=>startRestTimer(+b.dataset.timerStart));
 root.querySelectorAll('[data-timer-reset]').forEach(b=>b.onclick=()=>resetRestTimer(+b.dataset.timerReset));
 root.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{const removed=+b.dataset.remove;if(restTimer.idx===removed){stopRestTimer();restTimer={idx:null,remaining:0,endsAt:0,interval:null}}else if(restTimer.idx!==null&&restTimer.idx>removed)restTimer.idx--;draft.splice(removed,1);renderDraft()});
 root.querySelectorAll('[data-addset]').forEach(b=>b.onclick=()=>{draft[+b.dataset.addset].sets.push({kg:'',reps:'',rir:''});renderDraft()});
 root.querySelectorAll('[data-delset]').forEach(b=>b.onclick=()=>{const x=draft[+b.dataset.delset];if(x.sets.length>1)x.sets.splice(+b.dataset.set,1);renderDraft()});
 root.querySelectorAll('[data-field]').forEach(i=>i.onchange=()=>{draft[+i.dataset.ex].sets[+i.dataset.set][i.dataset.field]=i.value});
}
function renderSearch(){const q=$('quickSearch').value.trim().toLowerCase();const found=allExercises().filter(e=>!draft.some(d=>d.id===e.id)&&(!q||(e.nome+' '+e.gruppo+' '+e.target+' '+e.attrezzatura).toLowerCase().includes(q))).slice(0,8);$('quickResults').innerHTML=found.map(e=>'<button class="exercise-card text-sm" data-add="'+esc(e.id)+'"><span class="font-semibold block">'+esc(e.nome)+'</span><span class="muted text-xs">'+esc(e.gruppo)+' · '+esc(e.attrezzatura)+'</span></button>').join('');$('quickResults').querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>addExercise(b.dataset.add))}
$('quickSearch').addEventListener('input',renderSearch);
const muscleMap={'Petto':['Pettorali'],'Spalle':['Spalle e cuffia'],'Bicipiti':['Braccia'],'Addome':['Core e addominali'],'Quadricipiti':['Arti inferiori'],'Polpacci':['Arti inferiori'],'Dorso':['Dorso e colonna'],'Trapezi':['Dorso e colonna'],'Tricipiti':['Braccia'],'Glutei':['Arti inferiori'],'Femorali':['Arti inferiori']};
const muscleDesc={'Petto':'Pettorale maggiore e fasci clavicolari/sternocostali.','Spalle':'Deltoide anteriore, laterale e posteriore.','Bicipiti':'Bicipite brachiale, brachiale e brachioradiale.','Addome':'Retto addominale, obliqui e stabilizzatori del tronco.','Quadricipiti':'Gruppo estensore del ginocchio.','Polpacci':'Gastrocnemio e soleo.','Dorso':'Gran dorsale, romboidi ed erettori spinali.','Trapezi':'Trapezio superiore, medio e inferiore.','Tricipiti':'Tricipite brachiale.','Glutei':'Grande, medio e piccolo gluteo.','Femorali':'Ischiocrurali e muscoli posteriori della coscia.'};
let selectedMuscle='Petto';
function selectMuscle(name){selectedMuscle=name;document.querySelectorAll('.anatomy-hotspot').forEach(p=>p.classList.toggle('active',p.dataset.muscle===name));renderMuscle()}
function renderMuscle(){const groups=muscleMap[selectedMuscle]||[];const items=allExercises().filter(e=>groups.includes(e.gruppo)||((selectedMuscle==='Bicipiti'||selectedMuscle==='Tricipiti')&&e.target.toLowerCase().includes(selectedMuscle==='Bicipiti'?'bicipit':'tricipit')));$('muscleTitle').textContent=selectedMuscle;$('muscleDescription').textContent=muscleDesc[selectedMuscle]||'Esercizi per il distretto selezionato.';$('muscleCount').textContent=items.length+' esercizi';$('muscleExercises').innerHTML=items.map(e=>'<button class="exercise-card" data-muscle-add="'+esc(e.id)+'"><b class="text-sm">'+esc(e.nome)+'</b><span class="muted text-xs block mt-1">'+esc(e.target)+' · '+esc(e.attrezzatura)+'</span><span class="text-violet-300 text-xs block mt-2">+ Aggiungi alla seduta</span></button>').join('');$('muscleExercises').querySelectorAll('[data-muscle-add]').forEach(b=>b.onclick=()=>{addExercise(b.dataset.muscleAdd);switchTab('session')})}
document.querySelectorAll('.anatomy-hotspot').forEach(b=>b.addEventListener('click',()=>selectMuscle(b.dataset.muscle)));
function setView(which){const front=which==='front';$('bodyFront').style.display=front?'block':'none';$('bodyBack').style.display=front?'none':'block';$('frontBtn').setAttribute('aria-pressed',String(front));$('backBtn').setAttribute('aria-pressed',String(!front))}
$('frontBtn').onclick=()=>setView('front');$('backBtn').onclick=()=>setView('back');
function volume(session){return session.exercises.reduce((sum,e)=>sum+e.sets.reduce((n,s)=>n+(Number(s.kg)||0)*(Number(s.reps)||0),0),0)}
function allSets(id){return sessions.flatMap((s,si)=>s.exercises.filter(e=>e.id===id).flatMap(e=>e.sets.filter(x=>Number(x.kg)>0&&Number(x.reps)>0).map(x=>({...x,date:s.date,session:s.name,si})) ))}
function renderStats(){const total=sessions.reduce((a,s)=>a+volume(s),0);const ids=new Set(sessions.flatMap(s=>s.exercises.map(e=>e.id)));let prs=0;ids.forEach(id=>{const sets=allSets(id);if(sets.length)prs++});$('statSessions').textContent=sessions.length;$('statVolume').textContent=Math.round(total).toLocaleString('it-IT')+' kg';$('statPR').textContent=prs}
function createCustomExercise(){const name=$('customExName').value.trim(),group=$('customExGroup').value.trim(),equipment=$('customExEquipment').value.trim(),target=$('customExTarget').value.trim();if(!name||!group||!equipment){$('customExStatus').textContent='Inserisci almeno nome, gruppo muscolare e attrezzatura.';return}if(allExercises().some(e=>e.nome.toLocaleLowerCase('it')===name.toLocaleLowerCase('it'))){$('customExStatus').textContent='Esiste già un esercizio con questo nome.';return}const id='custom-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);const ex={id,nome:name,inglese:'',gruppo:group,target:target||group,sinergici:'',pattern:'Custom',attrezzatura:equipment,curva:'Non specificata',rom:'Non specificato',custom:true,defaultSets:Math.max(1,Math.min(20,Number($('customExSets').value)||3)),defaultReps:$('customExReps').value.trim()||'—',restSeconds:Math.max(0,Math.min(3600,Number($('customExRest').value)||0))};customExercises.push(ex);saveCustomExercises();$('customExName').value='';$('customExStatus').textContent='Esercizio salvato nella libreria personale.';renderSearch();renderMuscle();addExercise(id)}
$('createCustomExercise').addEventListener('click',createCustomExercise);
function saveWorkout(){const exercises=draft.map(d=>({id:d.id,restSeconds:Number(d.restSeconds)||0,sets:d.sets.filter(s=>Number(s.kg)>0&&Number(s.reps)>0).map(s=>({kg:Number(s.kg),reps:Number(s.reps),rir:s.rir===''?null:Number(s.rir)}))})).filter(e=>e.sets.length);if(!exercises.length){$('saveMessage').textContent='Inserisci almeno una serie con carico e ripetizioni.';return}const session={id:Date.now(),name:$('sessionName').value.trim()||'Workout',date:$('sessionDate').value||today(),exercises};sessions.push(session);sessions.sort((a,b)=>(a.date||'').localeCompare(b.date||''));persist();draft=[];renderDraft();$('sessionName').value='Workout';$('sessionDate').value=today();$('saveMessage').textContent='Seduta salvata correttamente!';renderLatest();renderStats()}
$('saveWorkout').onclick=saveWorkout;
function renderLatest(){const s=sessions[sessions.length-1];$('latestWorkout').innerHTML=s?'<p class="text-sm font-semibold">'+esc(s.name)+'</p><p class="muted text-xs mt-1">'+esc(s.date)+' · '+s.exercises.length+' esercizi · '+Math.round(volume(s)).toLocaleString('it-IT')+' kg di volume</p><div class="space-y-2 mt-3">'+s.exercises.map(e=>{const x=exercise(e.id);return '<div class="flex justify-between gap-2 text-sm border-t border-slate-700 pt-2"><span>'+esc(x?.nome||e.id)+'</span><span class="muted">'+e.sets.length+' serie · recupero '+Math.floor((Number(e.restSeconds)||0)/60)+'m '+((Number(e.restSeconds)||0)%60)+'s</span></div>'}).join('')+'</div>':'<p class="muted text-sm">Non hai ancora registrato sedute. Il tuo primo allenamento apparirà qui.</p>'}
function renderHistory(){$('historyList').innerHTML=sessions.length?[...sessions].reverse().map(s=>'<article class="rounded-xl border border-slate-700 bg-slate-950/40 p-4"><div class="flex flex-wrap justify-between gap-2"><div><h3 class="font-semibold">'+esc(s.name)+'</h3><p class="muted text-xs mt-1">'+esc(s.date)+' · '+s.exercises.length+' esercizi</p></div><div class="text-right"><b class="stat">'+Math.round(volume(s)).toLocaleString('it-IT')+' kg</b><p class="muted text-xs">volume</p></div></div><div class="flex flex-wrap gap-2 mt-3">'+s.exercises.map(e=>'<span class="pill text-xs">'+esc(exercise(e.id)?.nome||e.id)+'</span>').join('')+'</div><button class="text-rose-300 text-xs mt-3" data-delete="'+s.id+'">Elimina seduta</button></article>').join(''):'<p class="muted text-sm">Il registro è vuoto: salva una seduta per iniziare a monitorare i progressi.</p>';$('historyList').querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{if(confirm('Eliminare questa seduta?')){sessions=sessions.filter(s=>String(s.id)!==b.dataset.delete);persist();renderHistory();renderLatest();renderStats();renderProgress()}})}
function weeklyDateKey(offset){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+offset);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function secondaryGroups(ex){
 const text=String(ex?.sinergici||'').toLocaleLowerCase('it');
 const rules=[
  ['Pettorali',['pettorale','pettorali']],
  ['Spalle e cuffia',['deltoide','trapezio','sovraspinato','infraspinato']],
  ['Dorso e colonna',['dorsale','romboidi','erettori','rotondo']],
  ['Braccia',['bicipite','tricipite','brachiale','brachiali','brachioradiale','avambracci','avambraccio','anconeo']],
  ['Arti inferiori',['quadricipiti','quadricipite','glute','ischiocrurali','adduttori','gastrocnemio','soleo','tibiale','psoas']],
  ['Core e addominali',['addome','obliqui','trasverso','core']]
 ];
 return rules.filter(([group,terms])=>terms.some(term=>text.includes(term))).map(([group])=>group).filter(group=>group!==(ex?.gruppo||'Altro'));
}
function collectWeeklySets(startKey,endKey){
 const primary={},secondary={},patterns={},curves={};let total=0,primaryTotal=0,secondaryTotal=0;
 sessions.filter(session=>session.date>=startKey&&session.date<=endKey).forEach(session=>{
  (session.exercises||[]).forEach(item=>{
   const ex=exercise(item.id)||{},sets=(item.sets||[]).filter(set=>Number(set.kg)>0&&Number(set.reps)>0);
   if(!sets.length)return;
   const group=ex.gruppo||'Altro',secondaries=secondaryGroups(ex),pattern=String(ex.pattern||'').toLocaleLowerCase('it'),curve=String(ex.curva||'Non specificata');
   total+=sets.length;primary[group]=(primary[group]||0)+sets.length;primaryTotal+=sets.length;
   secondaries.forEach(name=>{secondary[name]=(secondary[name]||0)+sets.length;secondaryTotal+=sets.length});
   if(pattern.includes('push'))patterns.Push=(patterns.Push||0)+sets.length;
   if(pattern.includes('pull'))patterns.Pull=(patterns.Pull||0)+sets.length;
   if(pattern.includes('squat'))patterns.Squat=(patterns.Squat||0)+sets.length;
   if(pattern.includes('hinge'))patterns.Hinge=(patterns.Hinge||0)+sets.length;
   curves[curve]=(curves[curve]||0)+sets.length;
  });
 });
 return {total,primaryTotal,secondaryTotal,primary,secondary,patterns,curves};
}
function renderWeeklyVolume(){
 const currentStart=weeklyDateKey(-6),currentEnd=weeklyDateKey(0),previousStart=weeklyDateKey(-13),previousEnd=weeklyDateKey(-7);
 const current=collectWeeklySets(currentStart,currentEnd),previous=collectWeeklySets(previousStart,previousEnd);
 $('weeklyVolumeRange').textContent=currentStart.slice(5)+' → '+currentEnd.slice(5);
 $('weeklyTotalSets').textContent=current.total;
 const delta=current.total-previous.total,deltaText=previous.total?((delta>0?'+':'')+delta+' rispetto ai 7 giorni precedenti'):(current.total?'Nessun dato nella settimana precedente':'Nessuna serie registrata nelle due settimane');
 $('weeklyTotalDelta').textContent=deltaText;
 $('weeklyPrimarySets').textContent=current.primaryTotal;
 $('weeklySecondarySets').textContent=current.secondaryTotal;
 const groups=[...new Set([...Object.keys(current.primary),...Object.keys(previous.primary),...Object.keys(current.secondary),...Object.keys(previous.secondary)])].sort((a,b)=>(current.primary[b]||0)-(current.primary[a]||0)||a.localeCompare(b,'it'));
 $('weeklyMuscleTable').innerHTML=groups.length?'<div class="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] gap-x-2 text-[11px] muted pb-1"><span>Distretto</span><span class="text-right">Serie</span><span class="text-right">Δ</span><span class="text-right">Sinerg.</span></div>'+groups.map(group=>{const delta=(current.primary[group]||0)-(previous.primary[group]||0);return '<div class="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] gap-x-2 items-center border-t border-slate-700 py-2 text-sm"><span>'+esc(group)+'</span><b class="stat text-right">'+(current.primary[group]||0)+'</b><span class="muted text-right">'+(delta>0?'+':'')+delta+'</span><span class="muted text-right">'+(current.secondary[group]||0)+'</span></div>'}).join(''):'<p class="muted text-sm">Registra una seduta con serie valide per visualizzare il riepilogo.</p>';
 const patternRows=['Push','Pull','Squat','Hinge'].map(name=>[name,current.patterns[name]||0]);
 const curveRows=Object.entries(current.curves).sort((a,b)=>b[1]-a[1]);
 $('weeklyPatternSummary').innerHTML='<div><p class="muted text-xs mb-2">Pattern di movimento · serie</p>'+patternRows.map(([name,value])=>'<div class="flex justify-between gap-3 text-sm py-1"><span>'+name+'</span><b class="stat">'+value+'</b></div>').join('')+'</div><div class="border-t border-slate-700 pt-3"><p class="muted text-xs mb-2">Curve di resistenza · serie</p>'+(curveRows.length?curveRows.map(([name,value])=>'<div class="flex justify-between gap-3 text-sm py-1"><span>'+esc(name)+'</span><b class="stat">'+value+'</b></div>').join(''):'<p class="muted text-sm">Nessun dato disponibile.</p>')+'</div>';
  const balance=(a,b,label)=>{
   const av=current.patterns[a]||0,bv=current.patterns[b]||0;
   if(!av&&!bv)return '<p class="muted text-xs">'+label+': dati insufficienti.</p>';
   if(!av||!bv)return '<p class="text-amber-300 text-xs">'+label+': manca una delle due componenti nel periodo registrato ('+a+' '+av+' · '+b+' '+bv+'). Verifica se è una scelta programmata.</p>';
   const ratio=Math.max(av,bv)/Math.min(av,bv);
   return ratio>=1.5?'<p class="text-amber-300 text-xs">'+label+': distribuzione da monitorare ('+a+' '+av+' · '+b+' '+bv+'). Rapporto '+ratio.toFixed(1)+' : 1.</p>':'<p class="text-emerald-300 text-xs">'+label+': distribuzione relativamente vicina ('+a+' '+av+' · '+b+' '+bv+').</p>';
  };
  $('weeklyPatternSummary').insertAdjacentHTML('beforeend','<div class="border-t border-slate-700 pt-3 space-y-2"><p class="muted text-xs">Controlli orientativi · ultimi 7 giorni</p>'+balance('Push','Pull','Spinta / trazione')+balance('Squat','Hinge','Dominanza ginocchio / anca')+'<p class="muted text-xs">Confronti descrittivi delle sole serie registrate, non target universali. Le etichette delle curve non indicano da sole se lo stimolo avviene in allungamento o accorciamento: servono dati biomeccanici più specifici.</p></div>');

}
function renderProgress(){renderWeeklyVolume();const ids=[...new Set(sessions.flatMap(s=>s.exercises.map(e=>e.id)))];const sel=$('progressExercise');const old=sel.value;sel.innerHTML=ids.length?ids.map(id=>'<option value="'+esc(id)+'">'+esc(exercise(id)?.nome||id)+'</option>').join(''):'<option value="">Registra una seduta per iniziare</option>';if(ids.includes(old))sel.value=old;sel.onchange=drawProgress;drawProgress();const prs=ids.map(id=>({id,best:Math.max(0,...allSets(id).map(s=>Number(s.kg)||0))})).sort((a,b)=>b.best-a.best);$('prList').innerHTML=prs.length?prs.map(p=>'<div class="flex justify-between border-b border-slate-700 py-2 text-sm"><span>'+esc(exercise(p.id)?.nome||p.id)+'</span><b class="stat">'+p.best+' kg</b></div>').join(''):'<p class="muted text-sm">I tuoi PR appariranno dopo la prima seduta.</p>'}
function drawProgress(){const id=$('progressExercise').value;if(!id){$('bestLoad').textContent='—';$('progressChart').innerHTML='<p class="muted text-sm">Nessun dato ancora disponibile.</p>';$('progressTable').innerHTML='';return}const sets=allSets(id);const best=Math.max(0,...sets.map(s=>Number(s.kg)||0));$('bestLoad').textContent=best+' kg';const byDate={};sets.forEach(s=>{byDate[s.date]??={best:0,volume:0};byDate[s.date].best=Math.max(byDate[s.date].best,Number(s.kg));byDate[s.date].volume+=Number(s.kg)*Number(s.reps)});const rows=Object.entries(byDate).sort((a,b)=>a[0].localeCompare(b[0]));const max=Math.max(1,...rows.map(r=>r[1].best));$('progressChart').innerHTML=rows.length?'<div class="flex items-end gap-2 h-40 border-b border-slate-600 px-2">'+rows.map(([date,v])=>'<div class="flex-1 flex flex-col items-center justify-end h-full gap-1"><span class="text-xs stat">'+v.best+' kg</span><div class="w-full max-w-16 rounded-t-md bg-violet-500/80" style="height:'+Math.max(5,v.best/max*100)+'%"></div><span class="muted text-[10px]">'+esc(date.slice(5))+'</span></div>').join('')+'</div><p class="muted text-xs mt-2">Carico massimo per seduta · kg</p>':'<p class="muted text-sm">Non ci sono ancora serie valide per questo esercizio.</p>';$('progressTable').innerHTML=rows.length?'<div class="overflow-x-auto"><table class="w-full text-sm"><thead class="muted"><tr><th class="text-left py-2">Data</th><th class="text-right">Carico max</th><th class="text-right">Volume</th></tr></thead><tbody>'+rows.map(([d,v])=>'<tr class="border-t border-slate-700"><td class="py-2">'+esc(d)+'</td><td class="text-right stat">'+v.best+' kg</td><td class="text-right stat">'+Math.round(v.volume)+' kg</td></tr>').join('')+'</tbody></table></div>':''}
renderSearch();renderDraft();selectMuscle('Petto');renderLatest();renderStats();renderProgress();
