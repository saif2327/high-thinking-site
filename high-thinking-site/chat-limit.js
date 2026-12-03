'use strict';

// معاملات IndexedDB تحفظ عداد السعودية وتنسّق حجز الرسائل بين التبويبات.
const ChatLimit=(()=>{
  const limit=10;
  const leaseMs=90000;
  const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',dateStyle:'short'});
  let database, notices;
  try{if(typeof BroadcastChannel==='function')notices=new BroadcastChannel('thinking-tutor-chat-quota');}catch{}
  function open(){
    if(!database){
      database=new Promise((resolve,reject)=>{
        const req=indexedDB.open('thinking-tutor-chat',1);
        req.onupgradeneeded=()=>req.result.createObjectStore('quota');
        req.onsuccess=()=>resolve(req.result);
        req.onerror=req.onblocked=()=>reject(new Error('تعذّر التخزين'));
      }).catch(error=>{database=null;throw error;});
    }
    return database;
  }
  async function update(action,reservation){
    try{
      const db=await open();
      const output=await new Promise((resolve,reject)=>{
        const writing=action!=='status';
        const tx=db.transaction('quota',writing?'readwrite':'readonly');
        const table=tx.objectStore('quota'), read=table.get('daily');
        let result;
        read.onsuccess=()=>{
          const day=date.format(new Date()), now=Date.now();
          const prior=read.result?.day===day?read.result:null;
          const count=Number.isSafeInteger(prior?.count)&&prior.count>=0?prior.count:0;
          const record={day,count,pending:(prior?.pending||[]).filter(entry=>entry.expires>now)};
          const remaining=()=>Math.max(0,limit-record.count-record.pending.length);
          let extra={};
          if(action==='reserve'&&remaining()){
            const id=Array.from(crypto.getRandomValues(new Uint32Array(4)),v=>v.toString(16).padStart(8,'0')).join('');
            record.pending.push({id,expires:now+leaseMs});
            extra={reservation:{day,id}};
          }else if(reservation?.day===day&&(action==='commit'||action==='release')){
            const index=record.pending.findIndex(entry=>entry.id===reservation.id);
            if(index>=0){
              record.pending.splice(index,1);
              if(action==='commit')record.count++;
              extra={settled:true};
            }
          }else if(action==='commit'&&reservation?.day&&reservation.day!==day){
            // الطلب الذي بدأ قبل منتصف الليل لا يخصم من اليوم الجديد.
            extra={settled:true};
          }
          if(writing)table.put(record,'daily');
          result={persistent:true,used:record.count,held:record.pending.length,remaining:remaining(),...extra};
        };
        tx.oncomplete=()=>resolve(result);
        tx.onerror=tx.onabort=()=>reject(tx.error);
      });
      if(action!=='status')try{notices?.postMessage('updated');}catch{}
      return output;
    }catch{return {persistent:false,used:null,held:0,remaining:null};}
  }
  return {
    limit,status:()=>update('status'),
    reserve:()=>update('reserve'),
    commit:entry=>update('commit',entry),
    release:entry=>update('release',entry),
    subscribe:listener=>notices?.addEventListener('message',listener)
  };
})();
