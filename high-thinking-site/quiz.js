'use strict';

// الأرقام كما وردت في صورة الاختبار، وحُوّل الجزء المقالي ب إلى اختيارات.
const Quiz=(()=>{
  const questions=[
    {key:'1',topic:'الأعداد المركبة',prompt:'ما ناتج الجذر الآتي؟',expr:'\\sqrt{-50}',options:['5\\sqrt{2}','\\sqrt{5}\\,i','5\\sqrt{2}\\,i'],correct:2,why:'نكتب خمسين على صورة خمسة وعشرين في اثنين، ونستخرج i لأن العدد تحت الجذر سالب.'},
    {key:'2',topic:'الأعداد المركبة',prompt:'ما قيمة هذه القوة؟',expr:'i^{51}',options:['-1','i','-i'],correct:2,why:'باقي قسمة 51 على 4 هو 3، فنأخذ القيمة الثالثة في دورة القوى، وهي سالب i.'},
    {key:'6',topic:'قسمة كثيرات الحدود',prompt:'ما ناتج القسمة؟',expr:'\\frac{18a^7bc+9a^3b^3-6a^3b}{3a^3b}',options:['6a^4c+3b^2-2','6a^4+3b^2','6a^4+3b-2'],correct:0,why:'نقسم كل حد على المقام. يبقى c في الحد الأول، ويصبح أس b في الحد الثاني اثنين.'},
    {key:'10',topic:'الأعداد المركبة',prompt:'أي قيمتين تجعلان الطرفين متساويين؟',expr:'2x+(y-1)i=6+4i',options:['x=3,\\ y=5','x=4,\\ y=7','x=6,\\ y=4'],correct:0,why:'نساوي الجزأين الحقيقيين فنحصل على 2x = 6. ثم نساوي معاملي i فنحصل على y − 1 = 4.'},
    {key:'14',topic:'قسمة كثيرات الحدود',prompt:'ما باقي القسمة؟',expr:'(4x^3-2x+7)\\div(x+1)',options:['13','5','9'],correct:1,why:'نعوّض بسالب واحد لأنه يجعل المقسوم عليه صفرًا. نحصل على سالب أربعة زائد اثنين زائد سبعة، أي خمسة.'},
    {key:'ب',topic:'القسمة التركيبية',prompt:'استعمل القسمة التركيبية. أي تعبير يمثّل الناتج كاملًا؟',expr:'(x^3-5x^2+2x+19)\\div(x-3)',options:['x^2-2x-4','x^2-2x-4-\\frac{7}{x-3}','x^2-2x-4+\\frac{7}{x-3}'],correct:2,why:'نستعمل 3 في جدول القسمة. الصف الأخير هو 1، ثم −2، ثم −4، ثم 7. السبعة هي الباقي، فنضيفها مقسومة على المقسوم عليه.'}
  ];
  function grade(answers){
    const missing=questions.find(q=>!q.options.some((_,i)=>String(i)===answers.get(q.key)));
    if(missing)return {missing:missing.key};
    const feedback=questions.map(q=>({key:q.key,correct:answers.get(q.key)===String(q.correct)}));
    return {feedback,total:questions.length,score:feedback.filter(r=>r.correct).length};
  }
  return {questions,grade};
})();