'use strict';
// لتبديل المزود: غيّر اسم المحوّل ومعرّف النموذج في السطرين التاليين.
const AI_PROVIDER = 'gemini';
const AI_MODEL = 'gemini-3.8-flash';
const AI = (() => {
  let key='';
  const adapters={
    async openai(model, token, prompt, schema, signal){
      const body={model,messages:[{role:'user',content:prompt}]};
      if(schema)body.response_format={type:'json_schema',json_schema:{name:'math_tutor',strict:true,schema}};
      const r=await fetch('https://api.openai.com/v1/chat/completions',{
        method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
        body:JSON.stringify(body),signal,redirect:'error',referrerPolicy:'no-referrer'
      });
      if(!r.ok)throw Error('provider');
      return ((await r.json()).choices?.[0]?.message?.content || '').trim();
    },
    async gemini(model, token, prompt, schema, signal){
      const url='https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent';
      const body={contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{maxOutputTokens:2048}};
      if(schema)Object.assign(body.generationConfig,{responseMimeType:'application/json',responseJsonSchema:schema});
      const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':token},body:JSON.stringify(body),signal,redirect:'error',referrerPolicy:'no-referrer'});
      if(!r.ok)throw Error('provider');
      const result=await r.json();
      return (result.candidates?.[0]?.content?.parts || []).filter(p=>!p.thought).map(p=>p.text||'').join('').trim();
    }
  };
  async function run({prompt,schema,validate,fallback}){
    if(!key) return {value:fallback(),offline:true};
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),20000);
    try{
      const raw=await adapters[AI_PROVIDER](AI_MODEL,key,prompt,schema,controller.signal);
      const value=schema?JSON.parse(raw):raw;
      if(!validate(value))throw Error('format');
      return {value,offline:false};
    }catch{
      return {value:fallback(),offline:true};
    }finally{clearTimeout(timer);}
  }
  return {run,setKey:s=>{key=s.trim();},hasKey:()=>Boolean(key)};
})();
