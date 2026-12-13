(() => {
  'use strict';
  const FORMAT = 'planner-training-backup';
  const VERSION = 1;
  const KEYS = ['planner-ibrido-settings-v2','planner-ibrido-log-v2','planner-ibrido-chat-v1','planner-custom-exercises-v1','planner-workout-log-v1','planner-week-exercises-v1','planner-coach-provider-v1'];
  const allowed = (key) => KEYS.includes(key) || /^planner-ibrido-v1-\d{4}-\d{2}-\d{2}$/.test(key);
  const make = (tag, attrs, value) => { const node=document.createElement(tag); Object.entries(attrs||{}).forEach(([k,v])=>node.setAttribute(k,v)); if(value) node.textContent=value; return node; };
  const collect = () => { const data={}; for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&allowed(k))data[k]=localStorage.getItem(k);} return data; };
  const status = (message,error=false) => {const node=document.getElementById('plannerBackupStatus');if(node){node.textContent=message;node.classList.toggle('text-rose-300',error);node.classList.toggle('text-emerald-300',!error);}};
  function exportJSON(){
    const data=collect(), payload={format:FORMAT,version:VERSION,createdAt:new Date().toISOString(),app:'Planner Training',data};
    const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
    const a=make('a',{href:url,download:'planner-training-backup-'+new Date().toISOString().slice(0,10)+'.json'});
    document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
    status('Backup creato: '+Object.keys(data).length+' archivi inclusi. Le chiavi API sono escluse.');
  }
  function validate(p){
    if(!p||p.format!==FORMAT||p.version!==VERSION||!p.data||typeof p.data!=='object'||Array.isArray(p.data))throw new Error('File non riconosciuto o versione non supportata.');
    const entries=Object.entries(p.data);if(!entries.length)throw new Error('Il file non contiene dati da ripristinare.');
    for(const [k,v] of entries){if(!allowed(k)||typeof v!=='string')throw new Error('Il file contiene una voce non valida.');if(k!=='planner-coach-provider-v1'){try{JSON.parse(v);}catch{throw new Error('Dati non validi nell’archivio '+k+'.');}}}
    return Object.fromEntries(entries);
  }
  async function restore(file){
    if(!file)return;
    try{
      if(file.size>10485760)throw new Error('Il file supera il limite di sicurezza di 10 MB.');
      const p=JSON.parse(await file.text()), incoming=validate(p), current=collect();
      if(!window.confirm('Ripristinare '+Object.keys(incoming).length+' archivi dal backup del '+(p.createdAt||'data non indicata')+'?\\n\\nI dati locali attuali del Planner e dello storico allenamenti saranno sostituiti. Le chiavi API non saranno modificate.'))return;
      try{Object.keys(current).forEach(k=>localStorage.removeItem(k));Object.entries(incoming).forEach(([k,v])=>localStorage.setItem(k,v));}
      catch(e){Object.keys(collect()).forEach(k=>localStorage.removeItem(k));Object.entries(current).forEach(([k,v])=>localStorage.setItem(k,v));throw e;}
      status('Ripristino completato. Ricarico la pagina per aggiornare i dati.');
      window.setTimeout(()=>window.location.reload(),900);
    }catch(e){status(e instanceof Error?e.message:'Impossibile leggere il backup.',true);}
  }
  function mount(){
    const main=document.querySelector('main');if(!main||document.getElementById('plannerBackupPanel'))return;
    const section=make('section',{id:'plannerBackupPanel',class:'card p-5 md:p-6'});
    const title=make('h2',{class:'text-xl font-semibold'},'Backup e ripristino dei dati');
    const desc=make('p',{class:'muted text-sm mt-2'},'Esporta in JSON lo storico delle sedute, gli esercizi personalizzati, le impostazioni, il diario, la chat e le checklist. Il file resta sul tuo dispositivo.');
    const actions=make('div',{class:'flex flex-wrap gap-3 mt-4'});
    const out=make('button',{type:'button',class:'rounded-lg bg-violet-600 hover:bg-violet-500 px-4 py-2 text-sm font-semibold'},'Esporta backup JSON');
    const input=make('input',{type:'file',accept:'.json,application/json',hidden:''});
    const into=make('button',{type:'button',class:'rounded-lg border border-slate-600 hover:border-violet-400 px-4 py-2 text-sm font-semibold'},'Ripristina da JSON');
    const msg=make('p',{id:'plannerBackupStatus',class:'text-xs text-emerald-300 mt-3','aria-live':'polite'},'Consigliato: scarica periodicamente un backup e conservalo anche fuori dal dispositivo.');
    const note=make('p',{class:'muted text-xs mt-2'},'Le chiavi API Gemini e Groq sono escluse. Il ripristino sostituisce i dati locali del Planner, ma non modifica le chiavi API. Nessun dato viene caricato su un server.');
    out.addEventListener('click',exportJSON);into.addEventListener('click',()=>input.click());input.addEventListener('change',()=>{const f=input.files&&input.files[0];if(f)restore(f);input.value='';});
    actions.append(out,into,input);section.append(title,desc,actions,msg,note);main.appendChild(section);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();