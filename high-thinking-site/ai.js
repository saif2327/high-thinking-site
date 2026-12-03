'use strict';

const AI_MODEL='gemini-3.8-flash';
const AI=(()=>{
  const api='https://generativelanguage.googleapis.com/v1beta/models';
  const reasons={
    missing:'أضف مفتاح Gemini من الإعدادات للحصول على تحليل مخصّص.',
    key:'مفتاح Gemini غير صالح أو غير مخوّل. تحقّق منه في الإعدادات.',
    quota:'بلغ حساب Gemini حد الحصة أو معدل الطلبات. جرّب لاحقًا.',
    model:'النموذج غير متاح بهذا المفتاح. افحص قائمة النماذج في الإعدادات.',
    network:'تعذّر الاتصال بـ Gemini. تحقّق من الشبكة.',
    timeout:'تأخر رد Gemini. حاول مرة أخرى.',
    json:'تعذّرت قراءة JSON في رد Gemini. حاول مرة أخرى.',
    schema:'لم يطابق الرد البنية المطلوبة. حاول مرة أخرى.',
    empty:'لم يصل رد نصي مكتمل من Gemini.',
    provider:'تعذّر إكمال الطلب لدى Gemini. حاول مرة أخرى.'
  };
  class Failure extends Error{
    constructor(code){super(code);this.code=code;}
  }
  let key='';
  let revision=0;
  const result=(code,fallback)=>{
    const reason={code,message:reasons[code]};
    if(typeof fallback==='function'){
      try{return {status:'local',reason,value:fallback()};}catch{}
    }
    return {status:'failure',reason};
  };
  async function request(url,token,signal,body){
    const options={method:body?'POST':'GET',headers:{'x-goog-api-key':token},signal,redirect:'error',referrerPolicy:'no-referrer'};
    if(body){
      options.headers['Content-Type']='application/json';
      options.body=JSON.stringify(body);
    }
    let response;
    try{response=await fetch(url,options);}
    catch{throw new Failure(signal.aborted?'timeout':'network');}
    let payload;
    try{payload=await response.json();}
    catch{if(response.ok)throw new Failure(signal.aborted?'timeout':'json');}
    if(response.ok)return payload;
    const error=payload?.error;
    const details=Array.isArray(error?.details)?error.details:[];
    if(response.status===401||response.status===403||error?.status==='PERMISSION_DENIED'
      ||details.some(item=>item?.reason==='API_KEY_INVALID'))throw new Failure('key');
    if(response.status===429||error?.status==='RESOURCE_EXHAUSTED')throw new Failure('quota');
    if(response.status===404||error?.status==='NOT_FOUND')throw new Failure('model');
    throw new Failure('provider');
  }

  async function attempt(task,fallback){
    const token=key;
    if(!token)return result('missing',fallback);
    const controller=new AbortController();
    let timer;
    const deadline=new Promise((_,reject)=>{
      timer=setTimeout(()=>{
        reject(new Failure('timeout'));
        controller.abort();
      },20000);
    });
    try{
      const value=await Promise.race([task(token,controller.signal),deadline]);
      return {status:'success',value};
    }catch(error){
      return result(error instanceof Failure?error.code:'provider',fallback);
    }finally{clearTimeout(timer);}
  }
  function run({prompt,schema,fallback,validate=()=>true}){
    return attempt(async(token,signal)=>{
      const generationConfig={maxOutputTokens:4096};
      if(schema)Object.assign(generationConfig,{responseMimeType:'application/json',responseJsonSchema:schema});
      const data=await request(api+'/'+AI_MODEL+':generateContent',token,signal,{
        contents:[{role:'user',parts:[{text:prompt}]}],generationConfig
      });
      const candidate=data?.candidates?.[0];
      const parts=candidate?.content?.parts;
      if(!Array.isArray(parts)||(candidate.finishReason&&candidate.finishReason!=='STOP'))throw new Failure('empty');
      const raw=parts.filter(part=>!part?.thought&&typeof part?.text==='string').map(part=>part.text).join('').trim();
      if(!raw)throw new Failure('empty');
      let value=raw;
      if(schema){
        try{value=JSON.parse(raw);}catch{throw new Failure('json');}
      }
      if(!validate(value))throw new Failure('schema');
      return value;
    },fallback);
  }
  function checkModel(){
    return attempt(async(token,signal)=>{
      let cursor='';
      const seen=new Set();
      do{
        const parameters=new URLSearchParams({pageSize:'100'});
        if(cursor)parameters.set('pageToken',cursor);
        const data=await request(api+'?'+parameters,token,signal);
        if(!Array.isArray(data?.models))throw new Failure('schema');
        if(data.models.some(model=>model.name==='models/'+AI_MODEL
          &&model.supportedGenerationMethods?.includes('generateContent')))return AI_MODEL;
        cursor=data.nextPageToken;
        if(cursor&&seen.has(cursor))throw new Failure('schema');
        seen.add(cursor);
      }while(cursor);
      throw new Failure('model');
    });
  }
  return {
    run,checkModel,hasKey:()=>Boolean(key),revision:()=>revision,
    setKey:value=>{key=String(value??'').trim();revision++;}
  };
})();
