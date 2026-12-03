'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function load(files,exports,overrides={}){
  const context=vm.createContext({setTimeout,clearTimeout,...overrides});
  for(const file of [].concat(files)){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
  }
  return vm.runInContext('({'+exports+'})',context);
}

test('both calculator examples and all ten textbook exercises',()=>{
  const {M,LESSONS,build,practiceItems,mixedItems}=load(['math.js','content.js'],'M,LESSONS,build,practiceItems,mixedItems');
  assert.deepEqual(Array.from(LESSONS,lesson=>lesson.number),['3-1','3-4']);
  const [complex,division]=LESSONS;
  assert.equal(build(complex.sample).answer,'30+30i');
  assert.equal(build(division.sample).answer,'Q(x)=2x^{2}-5x+6,\\quad R=0');
  assert.equal(M.divide([1,-13,12],1).answer,'Q(x)=x-12,\\quad R=0');
  assert.equal(M.negativeRoot(-27).answer,'3i\\sqrt{3}');
  assert.equal(M.negativeRoot(-1).answer,'i');
  assert.equal(M.power(-31).answer,'i');
  assert.equal(M.complex(3,4,1,-2,'div').answer,'-1+2i');
  assert.throws(()=>M.complex(1,0,0,0,'div'),/صفر/);
  assert.throws(()=>M.divide([0,1,2],2),/غير صفري/);
  const expectedComplex=['-1-2i','5+4i','-12','-i','x=\\pm 5i'];
  assert.deepEqual(Array.from(practiceItems(complex),item=>build(item).answer),expectedComplex);
  assert.equal(build(complex.items[1]).expr,'(4+6i)-(-1+2i)');
  const rows=[
    [2,-5,6,0],[1,10,0],[2,-3,5,0],[3,-2,7,0],[4,-8,18,-40,92]
  ];
  assert.deepEqual(Array.from(practiceItems(division),item=>Array.from(build(item).values)),rows);
  assert.equal(build(division.items.at(-1)).answer,'Q(a)=4a^{3}-8a^{2}+18a-40,\\quad R=92');
  assert.equal(mixedItems().length,10);
  assert.deepEqual(Array.from(mixedItems(),entry=>entry.lesson.id),Array.from({length:10},(_,index)=>index%2?'division':'complex'));
});

test('five higher-order solutions match their checked arithmetic',()=>{
  const {M,MY_SOLUTIONS}=load(['math.js','content.js'],'M,MY_SOLUTIONS');
  assert.deepEqual(Array.from(MY_SOLUTIONS,item=>item.id),['56','57','59','37','38']);
  const pair=M.complex(0,4,0,3,'mul').values;
  assert.equal(M.complex(...pair,0,2,'mul').answer,'-24i');
  const square=M.complex(1,2,1,2,'mul').values;
  assert.equal(M.complex(...square,1,2,'mul').answer,'-11-2i');
  assert.equal(M.complex(2,4,2,-4,'mul').answer,'20');
  assert.equal(M.divide([2,-4,3,-1],3).remainder,26);
  assert.equal(M.divide([2,-4,3,-1],-3).remainder,-100);
  assert.equal(M.divide([1,7,-30],3).remainder,0);
});

test('offline checks accept Arabic digits and equivalent forms while distinguishing errors',()=>{
  const {M,LocalAnswers}=load(['math.js','local-answers.js'],'M,LocalAnswers');
  const status=(value,out)=>LocalAnswers.compare(value,out).status;
  const number=M.complex(4,6,-1,2,'sub');
  assert.equal(status('٥ + ٤ i',number),'correct');
  assert.equal(status('٤i + ٥',number),'correct');
  assert.equal(status('5+4.000001i',number),'incorrect');
  assert.equal(status('سالب خمسة',number),'unreadable');
  assert.equal(status('',number),'empty');
  assert.equal(status('تنفيذ(5+4i)',number),'unreadable');
  const roots=M.imaginaryEquation(4,100);
  assert.equal(status('x=−٥i و x=٥i',roots),'correct');
  assert.equal(status('±5i',roots),'correct');
  assert.equal(status('5i',roots),'incorrect');
  assert.equal(status('3i√3',M.negativeRoot(-27)),'correct');
  const divided=M.divide([4,0,2,-4,12],-2,'a');
  assert.equal(status('4a³−8a²+18a−40، R=٩٢',divided),'correct');
  assert.equal(status('4a^3-8a^2+18a-40',divided),'incorrect');
  assert.equal(status('x+10',M.divide([1,7,-30],3)),'correct');
});

test('Gemini transport handles auth, quota, network, model, JSON, schema and timeout',async()=>{
  let transport,last,fast=false;
  const {AI,AI_MODEL}=load('ai.js','AI,AI_MODEL',{
    URLSearchParams:class{
      constructor(value){this.values=value;}
      set(key,value){this.values[key]=value;}
      toString(){return Object.entries(this.values).map(([k,v])=>k+'='+v).join('&');}
    },
    AbortController:class{signal={aborted:false};abort(){this.signal.aborted=true;}},
    setTimeout:(fn,ms)=>setTimeout(fn,fast?1:ms),
    fetch:(url,options)=>{last={url,options};return transport(url,options);}
  });
  const conf={prompt:'exercise',schema:{type:'object'},validate:r=>r?.score===7,fallback:()=>({local:true})};
  const response=(status,data)=>({ok:status===200,status,json:async()=>data});
  const sample=text=>response(200,{candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]});
  assert.equal((await AI.run(conf)).reason.code,'missing');
  assert.equal(last,undefined);
  AI.setKey('synthetic-testing-token');
  transport=async()=>sample('{"score":7}');
  const ok=await AI.run(conf);
  assert.equal(ok.status,'success');
  assert.equal(ok.value.score,7);
  assert.equal(JSON.parse(last.options.body).generationConfig.maxOutputTokens,4096);
  assert.match(last.url,/gemini-3\.8-flash:generateContent/);
  for(const [setup,code] of [
    [()=>response(400,{error:{details:[{reason:'API_KEY_INVALID'}]}}),'key'],
    [()=>response(403,{}),'key'],[()=>response(429,{}),'quota'],[()=>response(404,{}),'model'],
    [()=>sample('oops'),'json'],[()=>sample('{"score":4}'),'schema'],
    [()=>{throw new TypeError('synthetic-testing-token');},'network']
  ]){
    transport=async()=>setup();
    const failure=await AI.run(conf);
    assert.equal(failure.status,'local');
    assert.equal(failure.reason.code,code);
    assert.equal(JSON.stringify(failure).includes('synthetic-testing-token'),false);
  }
  transport=async url=>url.includes('pageToken=two')
    ?response(200,{models:[{name:'models/'+AI_MODEL,supportedGenerationMethods:['generateContent']}]})
    :response(200,{models:[],nextPageToken:'two'});
  assert.equal((await AI.checkModel()).value,AI_MODEL);
  assert.equal(last.options.method,'GET');
  transport=async()=>response(200,{models:[]});
  assert.equal((await AI.checkModel()).reason.code,'model');
  transport=()=>new Promise(()=>{});
  fast=true;
  assert.equal((await AI.run(conf)).reason.code,'timeout');
  assert.equal(last.options.signal.aborted,true);
});

test('quota remains at ten successful replies across tabs and resets in Riyadh',async()=>{
  let now=Date.parse('2026-12-03T20:55:00Z'), sequence=0, processing=Promise.resolve();
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',dateStyle:'short'}).format(new Date(now));
  let saved={day,count:3};
  const connection={transaction(){
    const tx={objectStore(){return {
      get(){
        const req={};
        processing=processing.then(()=>{
          req.result=JSON.parse(JSON.stringify(saved));
          req.onsuccess();
          tx.oncomplete();
        });
        return req;
      },
      put(value){saved=JSON.parse(JSON.stringify(value));}
    };}};
    return tx;
  }};
  const indexedDB={open(){
    const req={result:connection};
    Promise.resolve().then(()=>req.onsuccess());
    return req;
  }};
  const environment={indexedDB,crypto:{getRandomValues(a){return a.fill(++sequence);}},Date:class extends Date{
    constructor(){super(now);}
    static now(){return now;}
  }};
  const open=()=>load('chat-limit.js','ChatLimit',environment).ChatLimit;
  const left=open(),right=open();
  assert.equal(left.limit,10);
  assert.equal((await left.status()).remaining,7);
  const pending=await Promise.all(Array.from({length:10},(_,index)=>(index%2?left:right).reserve()));
  const held=pending.flatMap(value=>value.reservation?[value.reservation]:[]);
  assert.equal(held.length,7);
  await left.release(held[0]);
  assert.equal((await right.status()).used,3);
  const replacement=(await right.reserve()).reservation;
  for(const hold of [replacement,...held.slice(1)])assert.equal((await left.commit(hold)).settled,true);
  assert.equal((await open().status()).used,10);
  assert.equal((await open().reserve()).reservation,undefined);
  now=Date.parse('2026-12-03T21:00:00Z');
  assert.equal((await right.status()).remaining,10);
});

test('six-question quiz requires completion and scores both lessons',()=>{
  const {Quiz}=load(['math.js','content.js','local-answers.js','quiz.js'],'Quiz');
  assert.equal(Quiz.questions.length,6);
  assert.deepEqual(Array.from(Quiz.questions,q=>q.lesson.id),['complex','division','complex','division','complex','division']);
  const answers=new Map();
  assert.equal(Quiz.grade(answers).missing,'complex:5A');
  const values=['-١-٢i','x+10','٥+٤i','2x²-3x+5','-i','3x²-2x+7'];
  Quiz.questions.forEach((q,i)=>answers.set(q.key,values[i]));
  assert.equal(Quiz.grade(answers).score,6);
  answers.set('complex:5B','3+8i');
  answers.set('division:4A','كتبت حلي');
  const reviewed=Quiz.grade(answers);
  assert.equal(reviewed.score,4);
  assert.equal(reviewed.feedback[2].reference.answer,'5+4i');
  assert.equal(reviewed.feedback[2].status,'incorrect');
  assert.equal(reviewed.feedback[3].status,'unreadable');
});
