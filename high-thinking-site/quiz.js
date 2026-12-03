'use strict';

// ستة أسئلة متوازنة، تُصحّح محليًا باستخدام الحلول المرجعية المشتركة مع الدروس.
const Quiz=(()=>{
  const [complex,division]=LESSONS;
  const pick=(lesson,id)=>{
    const item=lesson.items.find(entry=>entry.id===id);
    return {key:lesson.id+':'+id,lesson,item};
  };
  const questions=[
    pick(complex,'5A'),pick(division,'2A'),pick(complex,'5B'),
    pick(division,'4A'),pick(complex,'2C'),pick(division,'4B')
  ];
  function grade(answers){
    const missing=questions.find(({key})=>!String(answers.get(key)??'').trim());
    if(missing)return {missing:missing.key};
    const feedback=questions.map(({key,item})=>{
      const reference=build(item);
      return {key,reference,...LocalAnswers.compare(answers.get(key),reference)};
    });
    const score=feedback.filter(item=>item.status==='correct').length;
    return {score,total:questions.length,feedback};
  }
  return {questions,grade};
})();
