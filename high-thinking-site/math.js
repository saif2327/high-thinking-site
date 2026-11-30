'use strict';
// الحساب مستقل عن واجهة العرض وعن خدمة الذكاء الاصطناعي.
const M = (() => {
  const fmt = x => String(Number(x.toPrecision(12)));
  const close = (x,y) => Math.abs(x-y) <= 1e-10*Math.max(1,Math.abs(x),Math.abs(y));
  const signed = (x,s='') => (x<0?' - ':' + ')+fmt(Math.abs(x))+s;
  const z = (a,b) => fmt(a)+signed(b,'i');
  const poly = a => a.map((x,i) => {
    const p=a.length-i-1, v=p===0?'':p===1?'x':'x^{'+p+'}';
    return x===0?'':(x<0?'-':'+')+(Math.abs(x)===1&&v?'':fmt(Math.abs(x)))+v;
  }).join('').replace(/^\+/,'') || '0';
  function complex(a,b,c,d,op) {
    if (!['add','sub','mul','div'].includes(op)) throw Error('op');
    let re, im, work;
    if(op==='mul'){re=a*c-b*d;im=a*d+b*c;work='الحقيقي: ac − bd؛ التخيلي: ad + bc، لأن i² = −1.';}
    else if(op==='div'){
      const s=c*c+d*d;if(!s)throw Error('لا يمكن القسمة على صفر.');
      re=(a*c+b*d)/s;im=(b*c-a*d)/s;
      work='اضرب في مرافق المقسوم عليه. المقام الحقيقي = '+fmt(s)+'.';
    } else {
      const t=op==='add'?1:-1;re=a+t*c;im=b+t*d;work=op==='add'?'اجمع الجزأين الحقيقيين، ثم اجمع معاملي i.':'اطرح الجزأين الحقيقيين، ثم اطرح معاملي i.';
    }
    const expr='('+z(a,b)+')'+({add:'+',sub:'-',mul:'\\times',div:'\\div'}[op])+'('+z(c,d)+')';
    return {expr, answer:z(re,im), steps:[work,'الجزء الحقيقي: '+fmt(re)+'، ومعامل i: '+fmt(im)+'.'], values:[re,im]};
  }
  function quad(a,b,c) {
    if(!a)throw Error('قيمة a يجب ألا تساوي صفرًا.');
    const square=b*b, product=4*a*c, raw=square-product, delta=Math.abs(raw)<=8*Number.EPSILON*Math.max(square,Math.abs(product))?0:raw, den=2*a;
    const abs=Math.abs(delta), root=Math.sqrt(abs), center=-b/den;
    const real=delta>=0?[(-b+root)/den,(-b-root)/den]:[center,Math.abs(root/den)];
    const dType=delta===0?'جذر حقيقي مكرر':delta>0?'جذران حقيقيان مختلفان':'جذران مركبان مترافقان';
    const sb=Number.isInteger(root), mid=fmt(-b);
    const exact=delta===0?'x='+fmt(center):delta>0&&sb?'x_1='+fmt(real[0])+',\\quad x_2='+fmt(real[1]):'x=\\frac{'+mid+'\\pm '+(sb?fmt(root):'\\sqrt{'+fmt(abs)+'}')+(delta<0?'i':'')+'}{'+fmt(den)+'}';
    return {expr:poly([a,b,c])+'=0',answer:exact,steps:['استخرج a = '+fmt(a)+'، b = '+fmt(b)+'، c = '+fmt(c)+'.','احسب المميز: ('+fmt(b)+')² − 4 × ('+fmt(a)+') × ('+fmt(c)+') = '+fmt(delta)+'.','نوع الجذور: '+dType+'. عوّض في القانون العام.'], approximate:delta>0?real.map(fmt).join(' ، '):delta<0?z(real[0],real[1])+' ، '+z(real[0],-real[1]):'',delta,values:real};
  }
  function divide(a,r) {
    if(a.length<2||a.length>8||!a[0])throw Error('أدخل من معاملين إلى ثمانية، واجعل المعامل الأول غير صفري.');
    const row=[a[0]], mul=[''], steps=['أنزل المعامل الأول: '+fmt(a[0])+'.'];
    for(let i=1;i<a.length;i++){
      const m=row[i-1]*r;mul.push(fmt(m));row.push(a[i]+m);
      steps.push('اضرب '+fmt(row[i-1])+' × ('+fmt(r)+') = '+fmt(m)+'، ثم اجمع مع '+fmt(a[i])+' فتحصل على '+fmt(row[i])+'.');
    }
    const q=row.slice(0,-1), rem=row.at(-1);
    steps.push('العدد الأخير هو الباقي، والأعداد قبله معاملات خارج القسمة.');
    return {expr:'('+poly(a)+')\\div ('+poly([1,-r])+')',answer:'Q(x)='+poly(q)+',\\quad R='+fmt(rem),steps,table:[a.map(fmt),mul,row.map(fmt)],values:row};
  }
  return {complex,quad,divide,poly,fmt,close};
})();