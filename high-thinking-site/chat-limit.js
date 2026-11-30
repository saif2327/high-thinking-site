'use strict';
// يُحفظ اليوم والعدد فقط، ليبقى الحد بعد تحديث الصفحة. تقدم التمارين يبقى في الذاكرة.
const ChatLimit=(()=>{
  const max=3, date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',dateStyle:'short'});
  let database, backup, queue=Promise.resolve();
  const dayKey=()=>date.format(new Date());
  function open(){
    if(!database)database=new Promise((resolve,reject)=>{
      const request=indexedDB.open('thinking-tutor-chat',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('quota');
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(Error('blocked'));
    });
    return database;
  }
  function check(saved,day,consume){
    const count=saved?.day===day?saved.count:0, allowed=count<max;
    return {day,count:count+(consume&&allowed?1:0),allowed};
  }
  function quota(consume=false){
    const run=async()=>{
      const day=dayKey();
      try{
        const db=await open();
        const current=await new Promise((resolve,reject)=>{
          const tx=db.transaction('quota',consume?'readwrite':'readonly');
          const store=tx.objectStore('quota'), req=store.get('daily');
          let item;
          req.onsuccess=()=>{
            item=check(req.result,day,consume);
            if(consume&&item.allowed)store.put({day,count:item.count},'daily');
          };
          tx.oncomplete=()=>resolve(item);
          tx.onabort=tx.onerror=()=>reject(tx.error);
        });
        backup=current;
        return {...current,remaining:max-current.count,persistent:true};
      }catch{
        backup=check(backup,day,consume);
        return {...backup,remaining:max-backup.count,persistent:false};
      }
    };
    const pending=queue.then(run);queue=pending.catch(()=>{});return pending;
  }
  return {status:()=>quota(),take:()=>quota(true)};
})();