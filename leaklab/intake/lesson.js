/* Local lesson state is discarded on any edit. Only the advice summaries are exported. */
let lesson=null;
function resetLesson(){
  lesson=null;
  for(const key of ['slice','levels','vary','classResults','sliceResults','whatResult','rangeHint'])$(key).replaceChildren();
  $('alternate').value='';
  for(const id of ['guessResult','rowNarrative','coaching','facts','decision','specific','reviewField','whichRecord','math','bars'])$(id).replaceChildren();
  $('guessResult').hidden=true;
  $('reality').replaceChildren();
}
function teach(r,predictions,explanation,choice){
  const order=Mentor.order(r);
  lesson={r,predictions,explanation,stage:explanation?.before?'before':'after'};
  const feedback=Mentor.feedback(r,choice),hint=Mentor.lesson(r);
  r.mentor={mode:'Local rules and measured model contributions',split_note:hint,
    guidance:order.filter(i=>r.columns[i].flags.length || i===order[0] || r.columns[i].role==='probe')
      .map(i=>({column:r.columns[i].name,...Mentor.advice(r,i)}))};
  $('guessResult').hidden=!feedback;
  if(feedback){
    $('guessResult').replaceChildren(node('b',feedback.correct?'Your prediction matched. ':'A different result. '),
      document.createTextNode(feedback.message+' The comparison uses identical test rows.'));
  }
  $('specific').replaceChildren();
  if(hint)$('specific').append(node('b',hint.title),node('p',hint.body));
  $('reviewField').replaceChildren(...order.map(i=>new Option(r.columns[i].name+' · '+roleNames[r.columns[i].role],i)));
  $('reviewField').onchange=coach;
  $('adviceBtn').onclick=()=>viewLesson(false);
  for(const key of ['explainBtn','whatBtn','groupsBtn','classesBtn'])$(key).hidden=!explanation;
  $('whatBtn').onclick=()=>viewLesson('what');
  $('groupsBtn').onclick=()=>viewLesson('groups');
  $('classesBtn').onclick=()=>viewLesson('classes');
  $('explainBtn').onclick=()=>viewLesson(true);
  if(explanation){
    setupExplore();
    const options=document.createDocumentFragment();
    const sorted=predictions.map((p,k)=>({p,k,changed:p.before!==p.after}))
      .sort((a,b)=>Number(b.changed)-Number(a.changed)||a.k-b.k);
    for(const {p,k,changed} of sorted)options.append(new Option('Row '+p.row+(changed?' · Changed':''),k));
    $('whichRecord').replaceChildren(options);
    $('whichRecord').onchange=redraw;
    $('stageBar').hidden=!explanation.before;
    $('pre').onclick=()=>{lesson.stage='before';redraw();};
    $('post').onclick=()=>{lesson.stage='after';redraw();};
  }
  viewLesson(false);
}
function viewLesson(mode){
  lesson.mode=mode;
  $('whyPanel').hidden=mode!==true&&mode!=='what';
  $('reasonContent').hidden=mode!==true;
  $('scenario').hidden=mode!=='what';
  $('coachPanel').hidden=mode!==false;
  $('slicePanel').hidden=mode!=='groups';
  $('classPanel').hidden=mode!=='classes';
  for(const [id,tab] of [['adviceBtn',false],['explainBtn',true],['whatBtn','what'],['groupsBtn','groups'],['classesBtn','classes']])
    $(id).setAttribute('aria-pressed',String(mode===tab));
  if(mode==='groups')drawGroups();
  else if(mode==='classes')drawClasses();
  else if(mode===false)coach();
  else redraw();
}
function redraw(){
  $('pre').setAttribute('aria-pressed',String(lesson.stage==='before'));
  $('post').setAttribute('aria-pressed',String(lesson.stage==='after'));
  if(lesson.mode==='what')drawScenario();else drawReason();
}
function jumpToRow(row){
  $('whichRecord').value=lesson.predictions.findIndex(p=>p.row===row);
  viewLesson(true);
  $('mentor').scrollIntoView({block:'start'});
  $('whichRecord').focus({preventScroll:true});
}
function coach(){
  const r=lesson.r,i=Number($('reviewField').value),c=r.columns[i],a=Mentor.advice(r,i);
  const panel=$('coaching'),fix=node('p','');
  fix.append(node('b',a.action));
  panel.replaceChildren(node('h3',a.title),node('p',a.why),fix);
  $('facts').replaceChildren(...a.evidence.map(e=>node('li',e)));
  const decision=$('decision');
  decision.replaceChildren();
  if(c.role==='input' && r.columns.some((v,j)=>j!==i&&v.role==='input'&&v.distinct>1)){
    const button=node('button','Test removing this column →');
    button.onclick=()=>{roles[i]='probe';changeTarget();run();};
    decision.append(button);
  }else if(c.role==='probe'){
    const button=node('button','Restore as input and rerun →');
    button.onclick=()=>{roles[i]='input';changeTarget();run();};
    decision.append(button);
  }
  const edit=node('button','Review column role');
  edit.onclick=()=>{
    tab(false);
    const field=$('schema').rows[i].querySelector('select');
    field.scrollIntoView({block:'center'});field.focus({preventScroll:true});
  };
  decision.append(edit);
}
function drawReason(){
  const {r,predictions,explanation,stage}=lesson, k=Number($('whichRecord').value);
  const p=predictions[k],e=Mentor.explain(explanation,k,stage);
  const second=Mentor.explain(explanation,k,stage==='before'?'after':'before');
  const label=v=>isSample&&isSample!=='tickets'&&target()===5 ?
    (isSample==='groups'?(v==='1'?'Pass':'Fail'):(v==='1'?'Offer':'No offer')) : v;
  const sign=v=>Math.abs(v)<0.0005?'0.000':(v>0?'+':'−')+Math.abs(v).toFixed(3);
  $('pre').setAttribute('aria-pressed',String(stage==='before'));
  $('post').setAttribute('aria-pressed',String(stage==='after'));
  const stats=node('div','','rowMetrics');
  for(const [name,value] of [['Observed outcome',label(p.actual)],['Model prediction',label(e.prediction)],[(e.multi?'Relative score for “':'Estimate for “')+label(e.focus)+'”',pct(e.probability)]]){
    const cell=node('div','');cell.append(node('small',name),node('b',value));stats.append(cell);
  }
  const largest=e.terms[0];
  const message=e.multi?'These bars compare “'+e.focus+'” with “'+e.other+'”. The relative score uses all classes and is not a calibrated probability.':Math.abs(largest.weight)<1e-10?
    'No feature moved this row away from the average training score.':
    '“'+r.columns[largest.column].name+'” had the largest push toward “'+label(largest.weight>0?e.focus:e.other)+'” relative to the training average.';
  const change=second?' Retraining can also change the weights of the other inputs.':'';
  $('rowNarrative').replaceChildren(stats,node('p',message+change));
  const bars=$('bars'),key=node('div','','barKey');
  key.append(node('span','← Toward “'+label(e.other)+'”'),node('span','Toward “'+label(e.focus)+'” →'));
  bars.replaceChildren(key);
  const bound=Math.max(1e-12,Math.abs(largest.weight),Math.abs(second?.terms[0]?.weight||0));
  for(const {column,weight} of e.terms){
    const line=node('div','','explainBar'),title=node('strong',r.columns[column].name);
    const val=data.records[p.row-1][column]||'(blank)';
    title.append(node('small',val.length>52?val.slice(0,52)+'…':val));
    const track=node('div','','track4'),fill=node('i','');
    fill.style.width=(50*Math.abs(weight)/bound)+'%';
    fill.style[weight<0?'right':'left']='50%';
    fill.style.background=weight<0?'#db7550':'#008c75';
    track.append(fill);
    const amt=node('div',sign(weight),'number4');
    amt.style.color=weight<0?'#a44324':'#006652';
    line.append(title,track,amt);bars.append(line);
  }
  const sum=e.terms.reduce((n,t)=>n+t.weight,0);
  $('binaryMath').hidden=!!e.multi;
  $('math').textContent=e.multi?'Starting margin ('+sign(e.base)+') plus the input contributions ('+sign(sum)+') gives a margin of '+sign(e.score)+' for “'+e.focus+'” over “'+e.other+'”. A positive margin favours the first class. The nearest-centroid classifier picks the largest score across all classes. Relative scores use softmax over the negative half squared distances.':'Average training score ('+sign(e.base)+') plus all feature contributions ('+sign(sum)+') gives '+sign(e.score)+' log-odds for “'+label(e.focus)+'”, equivalent to '+pct(e.probability)+'.';
}
