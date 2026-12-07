import {useCallback,useEffect,useRef,useState} from 'react';
import {client} from './AuthGate';

type Row = {data:unknown; updated_at:string};
type Pending<T> = {base:string|null; data:T};
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export function useCloudStorage<T>(userId:string,key:string,initial:T,normalize:(x:unknown)=>T){
 const [data,rawSet]=useState<T>(initial),[status,setStatus]=useState('Cargando datos…'),[ready,setReady]=useState(false),[conflict,setConflict]=useState(false),[retry,setRetry]=useState(0);
 const current=useRef(initial),base=useRef<string|null>(null),dirty=useRef(false),loaded=useRef(false),busy=useRef(false),blocked=useRef(false),alive=useRef(true);
 const journal=key+':cloud-pending', backup=key+':cloud-conflict', synced=key+':cloud-synced';
 function store(k:string,v:unknown){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch{return false;}}
 function clear(){try{localStorage.removeItem(journal);}catch{}}
 function apply(v:T){current.current=v;rawSet(v);store(key,v);store(synced,v);}
 function preserve(v:T){return store(backup,v);}
 const setData=useCallback((action:T|((prev:T)=>T))=>{
  if(!loaded.current||blocked.current)return;
  const next=typeof action==='function'?(action as (p:T)=>T)(current.current):action;
  if(equal(next,current.current))return;
  current.current=next;dirty.current=true;const saved=store(journal,{base:base.current,data:next});rawSet(next);store(key,next);setStatus(saved?'Cambios pendientes…':'Sin respaldo local; sincronizando…');setRetry(x=>x+1);
 },[key]);
 async function read():Promise<Row|null>{if(!client)throw Error('Sin conexión configurada');const {data,error}=await client.from('lifebalance_data').select('data,updated_at').eq('user_id',userId).maybeSingle();if(error)throw error;return data;}
 function flag(_remote:Row|null){if(!preserve(current.current)){setStatus('Conflicto: exporta tus datos antes de continuar');}else setStatus('Conflicto: cambios en otro dispositivo');blocked.current=true;setConflict(true); }
 async function sync(){
  if(!alive.current||busy.current||blocked.current)return;busy.current=true;
  try{
   if(!loaded.current){
    const remote=await read();if(!alive.current)return;
    let pending:Pending<T>|null=null;try{const p=localStorage.getItem(journal);if(p){const q=JSON.parse(p);if(q.base===null||typeof q.base==='string')pending={base:q.base,data:normalize(q.data)};}}catch{}
    const local=current.current;const hasLocal=(()=>{try{return !!localStorage.getItem(key);}catch{return false;}})();
    if(pending){current.current=pending.data;rawSet(pending.data);base.current=pending.base;dirty.current=true;if((remote?.updated_at??null)!==pending.base){if(remote&&equal(normalize(remote.data),pending.data)){base.current=remote.updated_at;dirty.current=false;clear();apply(pending.data);}else{flag(remote);loaded.current=true;setReady(true);return;}}}
    else if(remote){const value=normalize(remote.data);if(hasLocal&&!equal(local,value)){let previouslySynced=false;try{previouslySynced=equal(normalize(JSON.parse(localStorage.getItem(synced)||'null')),local);}catch{}if(!previouslySynced){flag(remote);loaded.current=true;setReady(true);return;}}base.current=remote.updated_at;apply(value);}
    else {base.current=null;dirty.current=true;if(!store(journal,{base:null,data:local}))setStatus('No se pudo guardar respaldo local');}
    loaded.current=true;setReady(true);
   }
   if(!alive.current)return;
   if(dirty.current){
    setStatus('Sincronizando…');const snapshot=current.current,version=base.current;
    const stamp=new Date(Math.max(Date.now(),version?Date.parse(version)+1:0)).toISOString();
    if(!client)throw Error('Sin conexión');
    const query=version===null?client.from('lifebalance_data').insert({user_id:userId,data:snapshot,updated_at:stamp}):client.from('lifebalance_data').update({data:snapshot,updated_at:stamp}).eq('user_id',userId).eq('updated_at',version);
    const {data:written,error}=await query.select('updated_at').maybeSingle();if(!alive.current)return;
    if(error&&error.code!=='23505')throw error;
    if(!written){const remote=await read();if(!alive.current)return;if(remote&&equal(normalize(remote.data),snapshot)){base.current=remote.updated_at;}else{flag(remote);return;}}
    else base.current=written.updated_at;
    dirty.current=!equal(snapshot,current.current);if(dirty.current){store(journal,{base:base.current,data:current.current});setRetry(x=>x+1);}else {clear();store(synced,snapshot);}
   }else{
    const remote=await read();if(!alive.current)return;
    if(dirty.current){setRetry(x=>x+1);return;}
    if(remote&&remote.updated_at!==base.current){const v=normalize(remote.data);base.current=remote.updated_at;apply(v);}
    else if(!remote&&base.current!==null){flag(null);return;}
   }
   if(alive.current)setStatus(dirty.current?'Cambios pendientes…':'Datos sincronizados');
  }catch{if(alive.current)setStatus('Error de conexión · Reintentar');}finally{busy.current=false;}
 }
 useEffect(()=>{alive.current=true;void sync();const timer=window.setInterval(()=>void sync(),5000);const resume=()=>{if(document.visibilityState==='visible')void sync();};window.addEventListener('online',resume);window.addEventListener('focus',resume);document.addEventListener('visibilitychange',resume);return()=>{alive.current=false;clearInterval(timer);window.removeEventListener('online',resume);window.removeEventListener('focus',resume);document.removeEventListener('visibilitychange',resume);};},[userId,key]);
 useEffect(()=>{const t=window.setTimeout(()=>void sync(),350);return()=>clearTimeout(t);},[retry]);
 async function useRemote(){if(busy.current)return;busy.current=true;try{const remote=await read();if(!remote)throw Error('No hay datos remotos');if(!preserve(current.current))throw Error('No se pudo preservar');const v=normalize(remote.data);base.current=remote.updated_at;dirty.current=false;blocked.current=false;clear();apply(v);setConflict(false);setStatus('Datos sincronizados');}catch{setStatus('No se pudo cargar la nube. Exporta tu copia y reintenta.');}finally{busy.current=false;}}
 function downloadBackup(){let v:unknown=current.current;try{const s=localStorage.getItem(backup);if(s&&!blocked.current)v=JSON.parse(s);}catch{}const url=URL.createObjectURL(new Blob([JSON.stringify(v,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='LifeBalance_Data_conflicto.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return {data,setData,status,ready,conflict,useRemote,downloadBackup,retry:()=>void sync()};
}
