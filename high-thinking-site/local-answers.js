'use strict';

const LocalAnswers=(()=>{
  const unreadable=()=>{throw new Error('صيغة غير مدعومة');};
  const normalize=value=>String(value??'')
    .replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[\u061c\u200e\u200f\u2066-\u2069]/g,'')
    .replace(/[−–﹣]/g,'-').replace(/٫/g,'.').replace(/[،؛]/g,',')
    .replace(/[×·]/g,'*').replace(/÷/g,'/')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,s=>'^'+Array.from(s,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(d)).join('')).trim();
  const pairEquals=(a,b)=>M.close(a[0],b[0])&&M.close(a[1],b[1]);
  const finite=pair=>pair.every(Number.isFinite)?pair:unreadable();

  function expression(raw){
    const input=raw.replace(/\s/g,'').toLowerCase();
    const tokens=input.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|sqrt|[i√()+*/-]/g)||[];
    if(!tokens.length||tokens.length>100||tokens.join('')!==input)unreadable();
    let next=0;
    const peek=()=>tokens[next];
    function term(){
      const token=tokens[next++];
      if(token==='+')return term();
      if(token==='-')return term().map(n=>-n);
      if(token==='('){
        const value=sum();
        if(tokens[next++]!==')')unreadable();
        return value;
      }
      if(token==='i')return [0,1];
      if(token==='√'||token==='sqrt'){
        const [number,imaginary]=term();
        if(imaginary)unreadable();
        return number<0?[0,Math.sqrt(-number)]:[Math.sqrt(number),0];
      }
      if(!token||!/^[0-9.]/.test(token))unreadable();
      return finite([Number(token),0]);
    }
    function product(){
      let [a,b]=term();
      while(peek()==='*'||peek()==='/'||['i','√','sqrt','('].includes(peek())){
        const divide=peek()==='/';
        if(divide||peek()==='*')next++;
        const [c,d]=term();
        if(divide){
          const denominator=c*c+d*d;
          if(!denominator)unreadable();
          [a,b]=finite([(a*c+b*d)/denominator,(b*c-a*d)/denominator]);
        }else{
          [a,b]=finite([a*c-b*d,a*d+b*c]);
        }
      }
      return [a,b];
    }
    function sum(){
      let [a,b]=product();
      while(peek()==='+'||peek()==='-'){
        const sign=tokens[next++]==='+'?1:-1;
        const [c,d]=product();
        [a,b]=finite([a+sign*c,b+sign*d]);
      }
      return [a,b];
    }
    const value=sum();
    if(next!==tokens.length)unreadable();
    return value;
  }

  function roots(input,expected){
    const parts=input.split(/[,;و]/).map(part=>part.trim().replace(/^[xس](?:_?[12])?\s*=\s*/i,''));
    if(parts.length>2||parts.some(part=>!part))unreadable();
    const value=parts.length===1&&parts[0].includes('±')
      ?['+','-'].map(sign=>expression(parts[0].replace('±',sign)))
      :parts.map(expression);
    if(value.length!==2)return false;
    return [expected,[expected[1],expected[0]]].some(pair=>value.every((root,index)=>pairEquals(root,pair[index])));
  }

  function polynomial(input,variable){
    let raw=input.replace(/\s/g,'').replace(/^Q\([xaس]\)=/i,'').replace(/س/g,'x').toLowerCase();
    if(variable==='a')raw=raw.replace(/a/g,'x');
    const terms=raw.match(/[+-]?[^+-]+/g)||[];
    if(!terms.length||terms.length>20||terms.join('')!==raw)unreadable();
    const result=new Map();
    for(const term of terms){
      const part=/^([+-]?)(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?)?\*?(x(?:\^([0-7]))?)?$/.exec(term);
      if(!part||(!part[2]&&!part[3]))unreadable();
      const degree=part[3]?Number(part[4]??1):0;
      const value=part[2]?expression(part[2])[0]:1;
      result.set(degree,(result.get(degree)||0)+(part[1]==='-'?-value:value));
    }
    return result;
  }

  function compareDivision(input,reference){
    const parts=input.split(/[,;]/);
    if(parts.length>2)unreadable();
    const q=polynomial(parts[0],reference.variable);
    const r=parts.length===2?expression(parts[1].trim().replace(/^(?:R\s*=|الباقي\s*(?:=)?)\s*/i,'')):[0,0];
    if(!pairEquals(r,[reference.remainder,0]))return false;
    const highest=Math.max(reference.quotient.length-1,...q.keys());
    for(let degree=0;degree<=highest;degree++){
      if(!M.close(q.get(degree)||0,reference.quotient.at(-1-degree)||0))return false;
    }
    return true;
  }

  const formats={
    complex:'اكتب عددًا مثل 5+4i، أو كسرًا مثل 1/2.',
    roots:'اكتب الجذرين مثل 5i، -5i أو استخدم ±5i.',
    division:'اكتب الخارج مثل x+10. إذا كان الباقي غير صفر فاكتبه بعد فاصلة مثل R=2.'
  };
  function compare(value,reference){
    const input=normalize(value);
    if(!input)return {status:'empty',guidance:'أضف الناتج قبل التحقّق.'};
    try{
      if(input.length>250)unreadable();
      let correct;
      if(reference.kind==='roots')correct=roots(input,reference.values);
      else if(reference.kind==='division')correct=compareDivision(input,reference);
      else correct=pairEquals(expression(input.replace(/^z\s*=\s*/i,'')),reference.values);
      return {status:correct?'correct':'incorrect'};
    }catch{return {status:'unreadable',guidance:formats[reference.kind]};}
  }
  return {normalize,compare};
})();
