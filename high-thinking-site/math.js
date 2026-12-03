'use strict';
// الحسابات مشتركة بين الشرح والحاسبة والتدريب والتصحيح.
const M = (() => {
  const fmt = n => String(Number(n.toPrecision(14)));
  const close = (a,b) => Math.abs(a-b) <= Math.max(1e-11,8e-14*Math.max(Math.abs(a),Math.abs(b)));
  const step = (text,tex='') => ({text,tex});
  const z = (a,b) => {
    if(!b)return fmt(a);
    const term=(Math.abs(b)===1?'':fmt(Math.abs(b)))+'i';
    return a?fmt(a)+(b<0?'-':'+')+term:(b<0?'-':'')+term;
  };
  function poly(coefficients,variable='x'){
    const terms=coefficients.map((value,index)=>{
      if(!value)return '';
      const degree=coefficients.length-index-1;
      const exponent=degree>1?variable+'^{'+degree+'}':degree===1?variable:'';
      const coefficient=Math.abs(value)===1&&degree?'':fmt(Math.abs(value));
      return (value<0?'-':'+')+coefficient+exponent;
    });
    return terms.join('').replace(/^\+/,'')||'0';
  }
  function complex(a,b,c,d,op){
    const operators={add:'+',sub:'-',mul:'\\cdot',div:'\\div'};
    if(!Object.hasOwn(operators,op))throw new Error('اختر عملية صحيحة.');
    let re, im, steps;
    if(op==='mul'){
      re=a*c-b*d;
      im=a*d+b*c;
      steps=[step('وزّع الضرب واستعمل مربع الوحدة التخيلية.','i^2=-1'),
        step('اجمع الجزء الحقيقي ومعامل الجزء التخيلي.','('+fmt(a)+'\\cdot '+fmt(c)+'-'+fmt(b)+'\\cdot '+fmt(d)+')+('+fmt(a)+'\\cdot '+fmt(d)+'+'+fmt(b)+'\\cdot '+fmt(c)+')i')];
    }else if(op==='div'){
      const denominator=c*c+d*d;
      if(!denominator)throw new Error('لا يمكن القسمة على صفر.');
      re=(a*c+b*d)/denominator;
      im=(b*c-a*d)/denominator;
      steps=[step('اضرب البسط والمقام في مرافق المقسوم عليه.',z(c,-d)),
        step('المقام أصبح عددًا حقيقيًا. اقسم جزأي البسط عليه.','c^2+d^2='+fmt(denominator))];
    }else{
      const sign=op==='sub'?-1:1;
      re=a+sign*c;
      im=b+sign*d;
      const symbol=operators[op];
      steps=[step(op==='sub'?'اطرح الجزأين الحقيقيين ثم اطرح معاملي الجزء التخيلي.':'اجمع الجزأين الحقيقيين ثم معاملي الجزء التخيلي.',
        '('+fmt(a)+symbol+'('+fmt(c)+'))+('+fmt(b)+symbol+'('+fmt(d)+'))i')];
    }
    steps.push(step('اكتب الناتج على الصورة القياسية.',z(re,im)));
    return {kind:'complex',expr:'('+z(a,b)+')'+operators[op]+'('+z(c,d)+')',answer:z(re,im),steps,values:[re,im]};
  }
  function power(n){
    if(!Number.isSafeInteger(n))throw new Error('أسّ الوحدة التخيلية يجب أن يكون عددًا صحيحًا.');
    const mod=((n%4)+4)%4;
    const values=[[1,0],[0,1],[-1,0],[0,-1]][mod];
    return {kind:'complex',expr:'i^{'+n+'}',answer:z(...values),values,
      steps:[step('قوى الوحدة التخيلية تتكرر كل أربع خطوات.','i^4=1'),
        step('حدّد الباقي غير السالب عند قسمة الأس على أربعة.',n+'=4\\cdot('+((n-mod)/4)+')+'+mod),
        step('استخدم القيمة التي تقابل الباقي.','i^{'+mod+'}='+z(...values))]};
  }
  function squareParts(n){
    let outside=1,inside=n;
    for(let factor=2;factor*factor<=inside;factor++){
      while(inside%(factor*factor)===0){
        outside*=factor;
        inside/=factor*factor;
      }
    }
    return [outside,inside];
  }
  function negativeRoot(n){
    if(!Number.isInteger(n)||n>=0||n < -1000000)throw new Error('أدخل عددًا صحيحًا سالبًا من −1000000 إلى −1.');
    const [whole,rest]=squareParts(-n);
    const answer=(whole===1?'':fmt(whole))+'i'+(rest===1?'':'\\sqrt{'+rest+'}');
    return {kind:'complex',expr:'\\sqrt{'+n+'}',answer,values:[0,Math.sqrt(-n)],
      steps:[step('افصل الجذر السالب إلى وحدة تخيلية وجذر موجب.','\\sqrt{'+n+'}=i\\sqrt{'+(-n)+'}'),
        step('أخرج العامل المربع من تحت الجذر.','\\sqrt{'+n+'}='+answer)]};
  }
  function imaginaryEquation(a,c){
    if(!a||c/a<=0||!Number.isInteger(c/a))throw new Error('هذه المسألة تتطلب مربعًا معزولًا بقيمة سالبة صحيحة.');
    const magnitude=c/a, root=negativeRoot(-magnitude);
    return {kind:'roots',expr:poly([a,0,c])+'=0',answer:'x=\\pm '+root.answer,values:[root.values,[0,-root.values[1]]],
      steps:[step('اطرح الحد الثابت من الطرفين، ثم اقسم على معامل المربع.','x^2='+(-magnitude)),
        step('خذ الجذر مع الإشارتين، ثم بسّط الجذر السالب.','x=\\pm\\sqrt{'+(-magnitude)+'}=\\pm '+root.answer)]};
  }
  function divide(coefficients,r,variable='x'){
    if(!['x','a'].includes(variable)||!Number.isFinite(r)||coefficients.length<2
      ||coefficients.length>8||!coefficients[0]||!coefficients.every(Number.isFinite)){
      throw new Error('أدخل معاملين إلى ثمانية. يجب أن يكون المعامل الأول غير صفري.');
    }
    const row=[coefficients[0]], products=[null];
    const steps=[step('أنزل المعامل الأول كما هو.',fmt(coefficients[0]))];
    for(let index=1;index<coefficients.length;index++){
      const product=row.at(-1)*r;
      products.push(product);
      row.push(coefficients[index]+product);
      steps.push(step('اضرب الناتج السابق في قيمة القسمة ثم اجمع مع المعامل التالي.',
        '('+fmt(row[index-1])+')\\cdot('+fmt(r)+')='+fmt(product)+',\\quad '+fmt(coefficients[index])+'+('+fmt(product)+')='+fmt(row[index])));
    }
    const quotient=row.slice(0,-1), remainder=row.at(-1);
    const dividend=poly(coefficients,variable), divisor=poly([1,-r],variable), result=poly(quotient,variable);
    steps.push(step('الأعداد قبل الأخيرة معاملات الخارج، والعدد الأخير هو الباقي.'));
    steps.push(step('تحقق بضرب الخارج في المقسوم عليه، ثم أضف الباقي.',
      '('+divisor+')('+result+')+('+fmt(remainder)+')='+dividend));
    return {kind:'division',variable,expr:'('+dividend+')\\div('+divisor+')',
      answer:'Q('+variable+')='+result+',\\quad R='+fmt(remainder),
      steps,table:[coefficients,products,row],values:row,quotient,remainder,r};
  }
  return {complex,power,negativeRoot,imaginaryEquation,divide,poly,fmt,close,step};
})();
