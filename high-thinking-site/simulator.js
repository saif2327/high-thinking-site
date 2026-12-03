'use strict';

// محلّل حسابي محدود بمفاتيح المحاكي. كل قيمة زوج حقيقي وتخيلي.
const DeskMath = (() => {
  const product = ([a,b],[c,d]) => [a*c-b*d,a*d+b*c];
  function quotient([a,b],[c,d]){
    const n=c*c+d*d;
    if(!n) throw Error('القسمة على صفر غير ممكنة.');
    return [(a*c+b*d)/n,(b*c-a*d)/n];
  }
  function solve(source,ans=[0,0]){
    const s=source.replaceAll('×','*').replaceAll('÷','/').replaceAll('−','-');
    const tokens=s.match(/Ans|\d*\.\d+|\d+\.?\d*|[i√()+*/^-]/g)||[];
    if(tokens.join('')!==s || tokens.length>150) throw Error('راجع العبارة أو اختصرها.');
    let p=0;
    function atom(){
      const t=tokens[p++];
      if(t==='Ans') return ans;
      if(t==='i') return [0,1];
      if(t==='('){
        const v=sum();
        if(tokens[p++]!==')') throw Error('أغلق القوس بزر ).');
        return v;
      }
      if(t==='√'){
        const [a,b]=atom();
        if(b) throw Error('أدخل عددًا حقيقيًا تحت الجذر.');
        return a<0?[0,Math.sqrt(-a)]:[Math.sqrt(a),0];
      }
      if(t && /^\d|^\./.test(t)) return [Number(t),0];
      throw Error('أكمل العدد أو العملية ثم اضغط =.');
    }
    function signed(){
      if(tokens[p]==='-'){p++;return signed().map(x=>-x);}
      let v=atom();
      if(tokens[p]==='^'){
        p++;
        const [n,b]=signed();
        if(b || !Number.isInteger(n)||Math.abs(n)>1000) throw Error('اختر أسًا صحيحًا بين −1000 و1000.');
        let value=[1,0];
        for(let i=0;i<Math.abs(n);i++) value=product(value,v);
        v=n<0?quotient([1,0],value):value;
      }
      return v;
    }
    function term(){
      let v=signed();
      while(p<tokens.length){
        const t=tokens[p];
        if(t==='*'||t==='/') p++;
        else if(!['i','(','Ans','√'].includes(t)) break;
        v=t==='/'?quotient(v,signed()):product(v,signed());
      }
      return v;
    }
    function sum(){
      let v=term();
      while(['+','-'].includes(tokens[p])){
        const sign=tokens[p++]==='+'?1:-1,w=term();
        v=[v[0]+sign*w[0],v[1]+sign*w[1]];
      }
      return v;
    }
    const v=sum();
    if(p!==tokens.length || !v.every(Number.isFinite)) throw Error('راجع ترتيب الرموز وحجم الأعداد.');
    return v;
  }
  function display([a,b]){
    const f=n=>String(Number(n.toPrecision(12)));
    const imag=Math.abs(b)===1?'i':f(Math.abs(b))+'i';
    return !b?f(a):(a?f(a)+(b<0?' − ':' + '):b<0?'−':'')+imag;
  }
  return {solve,display};
})();

const deskMemory=new Map();
class LessonDesk extends HTMLElement {
  connectedCallback(){
    const lesson=this.getAttribute('lesson');
    if(!deskMemory.has(lesson)) deskMemory.set(lesson,{keys:[],ans:[0,0],mode:'COMP',menu:false,message:'',done:false});
    const state=deskMemory.get(lesson);
    const keys=['AC','DEL','(',')','Ans','7','8','9','÷','√','4','5','6','×','^','1','2','3','−','i','0','.','+','='];
    const labels={AC:'مسح الشاشة',DEL:'حذف آخر رمز',Ans:'الناتج السابق','^':'رفع إلى أس','√':'جذر تربيعي','=':'يساوي'};
    this.innerHTML='<div class="desk" role="group" aria-label="محاكي الحاسبة العلمية"><div class="lcd" dir="ltr"><strong class="desk-mode"></strong><div class="entry"></div><output aria-live="polite"></output></div><div class="desk-modes"><button type="button" data-k="MODE" aria-expanded="false">MODE</button><span hidden><button type="button" data-k="COMP">1 · COMP</button> <button type="button" data-k="CMPLX">2 · CMPLX</button></span></div><div class="pad" dir="ltr">'+keys.map(k=>'<button type="button" data-k="'+k+'" aria-label="'+(labels[k]||k)+'">'+k+'</button>').join('')+'</div></div>';
    const draw=()=>{
      this.querySelector('.desk-mode').textContent=state.mode;
      this.querySelector('.desk-modes span').hidden=!state.menu;
      this.querySelector('[data-k="MODE"]').setAttribute('aria-expanded',String(state.menu));
      this.querySelector('.entry').textContent=state.keys.join('')||'0';
      this.querySelector('output').textContent=state.menu?'اختر 1 للحساب العادي أو 2 للأعداد المركبة.':state.message;
    };
    this.onclick=e=>{
      const k=e.target.closest('[data-k]')?.dataset.k;
      if(!k)return;
      if(k==='MODE'){state.menu=!state.menu;}
      else if(state.menu){
        if(['COMP','CMPLX','1','2'].includes(k)){
          const next=['CMPLX','2'].includes(k)?'CMPLX':'COMP';
          if(next!==state.mode){state.keys=[];state.done=false;state.ans=[0,0];}
          state.mode=next;state.menu=false;state.message='';
          this.querySelector('[data-k="MODE"]').focus();
        }else if(k==='AC'){state.menu=false;}
      }
      else if(k==='i'&&state.mode==='COMP'){state.message='اضغط MODE ثم اختر CMPLX لإدخال i.';}
      else if(k==='AC'){state.keys=[];state.done=false;state.message='';}
      else if(k==='DEL'){state.keys.pop();state.done=false;state.message='';}
      else if(k==='='){
        if(state.done)return;
        try{const value=DeskMath.solve(state.keys.join(''),state.ans);
          if(value[1]!==0&&state.mode==='COMP')throw Error('للناتج التخيلي اضغط MODE ثم اختر CMPLX.');
          state.ans=value;state.message=DeskMath.display(state.ans);state.done=true;}
        catch(error){state.message=error.message;state.done=false;}
      }else{
        if(state.done)state.keys=['+','−','×','÷','^'].includes(k)?['Ans']:[];
        if(state.keys.length<150)state.keys.push(k);
        if(k==='√' && state.keys.length<150)state.keys.push('(');
        state.done=false;state.message='';
      }
      draw();
    };
    draw();
  }
}
customElements.define('lesson-desk',LessonDesk);
