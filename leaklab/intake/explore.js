/* Local-only diagnostics. None of the what-if edits change source data. */
function localLabel(v){
  if(target()!==5)return v;
  if(isSample===true)return v==='1'?'Offer':'No offer';
  if(isSample==='groups')return v==='1'?'Pass':'Fail';
  return v;
}
function auditTable(headers,rows,caption){
  const wrap=node('div','','auditTable'),table=node('table','');
  wrap.tabIndex=0;table.setAttribute('aria-label',caption);
  const head=table.createTHead().insertRow();
  headers.forEach(h=>{const th=node('th',h);th.title=h;head.append(th);});
  const body=table.createTBody();
  rows.forEach(line=>{
    const tr=body.insertRow();
    line.forEach(value=>{
      const td=tr.insertCell();
      if(value instanceof Node)td.append(value);else td.textContent=value;
      td.title=td.textContent;
    });
  });
  wrap.append(table);
  return wrap;
}
function setupExplore(){
  const {r,predictions,explanation}=lesson;
  const valid=r.columns.map((c,i)=>({c,i}))
    .filter(({c})=>['input','ignore','group'].includes(c.role)&&c.distinct>=2&&c.distinct<=20)
    .sort((a,b)=>(a.c.role==='ignore'?0:1)-(b.c.role==='ignore'?0:1)||a.c.distinct-b.c.distinct);
  $('slice').replaceChildren(...valid.map(({c,i})=>new Option(c.name,i)));
  $('slice').onchange=drawGroups;
  $('classStage').value='after';
  $('classStage').hidden=!r.comparison.before;
  $('classStage').onchange=drawClasses;
  $('vary').onchange=setVariation;
  $('simulate').onclick=simulate;
  $('revert').onclick=setVariation;
  $('alternate').oninput=()=>$('whatResult').replaceChildren();
  $('alternate').onkeydown=e=>{if(e.key==='Enter')simulate();};
  r.class_metrics={};
  for(const stage of r.comparison.before?['before','after']:['after']){
    const perf=Lab.performance(predictions,explanation.classes,stage);
    r.class_metrics[stage]={order:'Class indices follow first appearance in the CSV',metrics:perf.perClass,confusion:perf.matrix};
  }
}
function drawScenario(){
  const k=Number($('whichRecord').value),{explanation,stage,r}=lesson;
  const model=explanation[stage];
  const active=Mentor.explain(explanation,k,stage).terms
    .map(t=>t.column).filter(j=>model.parts.some(p=>p.column===j));
  $('vary').replaceChildren(...active.map(j=>new Option(r.columns[j].name,j)));
  for(const id of ['vary','alternate','simulate','revert'])$(id).disabled=!active.length;
  if(active.length)setVariation();
  else{
    $('alternate').value='';$('rangeHint').textContent='No input varies in training for this fit.';
    $('levels').replaceChildren();$('whatResult').replaceChildren();
  }
}
function setVariation(){
  const {stage,explanation}=lesson,k=Number($('whichRecord').value),j=Number($('vary').value);
  const value=data.records[explanation.test[k]][j];
  $('alternate').value=value;
  const parts=explanation[stage].parts.filter(p=>p.column===j);
  const dictionary=parts.find(p=>p.dictionary)?.dictionary;
  const range=parts.find(p=>p.sd);
  const prefix='Original value: '+(value||'(blank)')+'. ';
  const options=[];
  if(dictionary){
    for(const v of dictionary.keys()){if(v!=='')options.push(v);if(options.length===50)break;}
    $('rangeHint').textContent=prefix+'Choose a training category or type a new one. Suggestions show up to 50 categories.';
  }else{
    if(range)options.push(String(range.low),String(range.high));
    $('rangeHint').textContent=prefix+(range?'Training range: '+range.low+' to '+range.high+'.':'The model only uses whether this field is blank.');
  }
  $('levels').replaceChildren(...options.map(x=>new Option(x,x)));
  $('whatResult').replaceChildren();
}
function simulate(){
  const {stage,explanation}=lesson,k=Number($('whichRecord').value),j=Number($('vary').value);
  const box=$('whatResult');box.replaceChildren();
  let sim;
  try{sim=Lab.scenario(explanation,k,stage,j,$('alternate').value);}
  catch(error){box.append(node('p',error.message,'warn'));return;}
  const heading=sim.from===sim.to?'The prediction stays at “'+localLabel(sim.to)+'”.':
    'The prediction changes from “'+localLabel(sim.from)+'” to “'+localLabel(sim.to)+'”.';
  box.append(node('div',heading,'tip'));
  const rows=explanation.classes.map((v,i)=>{
    const delta=(sim.after[i]-sim.before[i])*100;
    return [localLabel(v),pct(sim.before[i]),pct(sim.after[i]),(delta>0.05?'+':'')+(Math.abs(delta)<.05?'0.0':delta.toFixed(1))+' pp'];
  });
  box.append(auditTable(['Class','Original','What if','Change'],rows,'Model scores under simulated input'));
  for(const m of sim.messages)box.append(node('p',m,'warn'));
  box.append(node('p',(explanation.classes.length>2?'These are relative scores across classes. ':'')+'“pp” means percentage points. This result describes the fitted model. It cannot establish real-world cause and effect.','sub'));
}
function drawGroups(){
  const {r,explanation,predictions}=lesson;
  const box=$('sliceResults');box.replaceChildren();
  const hasChoices=$('slice').options.length>0;
  $('slice').hidden=!hasChoices;
  if(!hasChoices){
    box.append(node('div','No eligible comparison field. Use an input, group or ignored column with 2–20 distinct values. IDs and marked removals are excluded.','tip'));
    return;
  }
  const j=Number($('slice').value),column=r.columns[j];
  const stats=Lab.slices(data,{report:r,explanation,predictions},j);
  const paired=!!r.comparison.before;
  const description=column.role==='input'?'This column is a model input. Mark it Ignore and rerun to compare groups without using it as a predictor.':
    'This field is excluded from both the training inputs and the model’s predictions.';
  box.append(node('p',description));
  const rows=stats.groups.map(g=>{
    const bar=node('span','','sliceScore'),fill=node('i',''),value=node('span','');
    fill.style.width=pct(g.after.accuracy);bar.append(fill);
    value.append(bar,document.createTextNode(pct(g.after.accuracy)));
    return [g.value||'(blank)',g.count,...(paired?[pct(g.before.accuracy)]:[]),value,g.count-g.after.correct];
  });
  if(rows.length)box.append(auditTable(['Group','Test rows',...(paired?['Before']:[]),paired?'After':'Accuracy','Errors'],rows,'Test scores by group'));
  if(stats.gap!==null)box.append(node('div','The gap between the highest and lowest displayed accuracy is '+(100*stats.gap).toFixed(1)+' percentage points'+(paired?' after removal.':'.'),'tip'));
  else box.append(node('div','At least two groups with five or more test rows each are needed to compare performance.','tip'));
  box.append(node('p','Groups with fewer than five test rows are hidden ('+stats.suppressed+' hidden). Small groups and different class mixes can make gaps unstable. Group labels stay in this tab.','sub'));
  r.group_review={column:column.name,min_test_rows:5,displayed:rows.length,suppressed:stats.suppressed,accuracy_gap_pp:stats.gap===null?null:stats.gap*100};
}
function drawClasses(){
  const {r,explanation}=lesson;
  const stats=r.class_metrics[$('classStage').value],names=explanation.classes.map(localLabel);
  const box=$('classResults'),rate=v=>v===null?'—':pct(v);
  box.replaceChildren(auditTable(['Class','Actual','Predicted','Recall','Precision','F1'],
    stats.metrics.map((s,i)=>[names[i],s.support,s.predicted,rate(s.recall),rate(s.precision),rate(s.f1)]),'Per-class performance'));
  const matrix=auditTable(['Actual ↓ / predicted →',...names],stats.confusion.map((row,i)=>[names[i],...row]),'Confusion matrix');
  matrix.querySelectorAll('tbody tr').forEach((tr,i)=>{
    for(let j=0;j<names.length;j++){
      const cell=tr.cells[j+1];
      if(i===j)cell.classList.add('good');
      else if(stats.confusion[i][j])cell.classList.add('orange');
    }
  });
  box.append(node('h3','Confusion matrix'),node('p','Read across each actual class. The green diagonal counts correct predictions. A dash in the scores above means the metric is undefined.'),matrix);
}
