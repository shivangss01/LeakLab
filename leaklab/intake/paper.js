// Both reports use native text and tables so browser PDF output remains searchable.
// Data from uploaded files is written with textContent. No cell values are printed.
function bindPapers(){
  const paper=$('paper'),viewer=$('reader'),title=document.title;
  let focus,offset;
  const add=(type,text,cls)=>paper.appendChild(node(type,text,cls));
  const heading=(eyebrow,name)=>{
    paper.replaceChildren();
    const top=add('div','','paperBrand');
    top.append(node('b','LeakLab'),node('span',eyebrow+'   /   v0.7'));
    add('h1',name);
  };
  const section=text=>add('h2',text);
  const text=s=>add('p',s);
  function numbers(entries){
    const wrap=add('div','','paperNumbers');
    for(const [name,value,context] of entries){
      const tile=node('div','');
      tile.append(node('span',name),node('strong',value),node('small',context));
      wrap.append(tile);
    }
  }
  function table(headers,items){
    const tab=add('table',''),tr=tab.createTHead().insertRow();
    for(const h of headers)tr.append(node('th',h));
    const body=tab.createTBody();
    for(const row of items){
      const line=body.insertRow();
      for(const v of row)line.insertCell().textContent=v;
    }
  }
  function takeaway(lead,body){
    const block=add('div','','takeaway');
    block.append(node('b',lead),node('p',body));
  }
  const stamp=msg=>add('p',msg,'stamp');
  function show(trigger,filename){
    focus=trigger;offset=window.scrollY;
    document.title=filename;
    document.body.classList.add('reading');
    viewer.hidden=false;
    window.scrollTo(0,0);
    $('closePaper').focus({preventScroll:true});
  }
  function close(){
    viewer.hidden=true;paper.replaceChildren();
    document.body.classList.remove('reading');
    document.title=title;
    window.scrollTo(0,offset);
    focus?.focus({preventScroll:true});
  }
  $('closePaper').onclick=close;
  document.addEventListener('keydown',e=>{if(!viewer.hidden && e.key==='Escape')close();});
  $('savePaper').onclick=()=>window.print();
  $('paperBtn').onclick=()=>{
    if(!report)return;
    const r=report,c=r.comparison,s=r.split.selected,b=r.split.ordinary;
    const paired=!!c.before;
    const dataset=isSample===true?'Synthetic placements':isSample==='tickets'?'Synthetic support tickets':
      isSample==='groups'?'Synthetic student records':isSample==='iris'?'Iris flowers':'Local CSV';
    heading('DATASET AUDIT',dataset);
    text('Predict “'+r.target+'”  ·  '+r.prediction_time);
    const metric=(name,m)=>[name,pct(m.accuracy),m.correct+' of '+s.test+' correct'];
    const overview=[['Records',pretty(r.rows),r.inputs.length+' retained inputs']];
    if(c.reason){
      overview.push(['Classes',String(r.class_counts_descending.length),'Target outcomes']);
    }else{
      if(paired)overview.push(metric('Before removal',c.before));
      overview.push(metric(paired?'After removal':'Accuracy',c.after));
      if(!paired)overview.push(['Macro F1',c.after.macro_f1.toFixed(3),r.class_counts_descending.length+' classes']);
    }
    numbers(overview);
    if(c.reason)takeaway('Scoring paused',c.reason);
    else{
      const diff=c.difference_pp;
      if(paired)text((Math.abs(diff)<1e-8?'Accuracy held steady':'Accuracy '+(diff>0?'fell':'rose')+' by '+Math.abs(diff).toFixed(1)+' percentage points')+' on the same test set. '+c.changed+' predictions changed. Removed fields include '+c.removed.slice(0,3).join(', ')+(c.removed.length>3?' and '+(c.removed.length-3)+' more.':'.'));
      section('Model performance');
      const scores=(name,m)=>[name,pct(m.accuracy),pct(m.balanced_accuracy),m.macro_f1.toFixed(3)];
      table(['Fit','Accuracy','Balanced accuracy','Macro F1'],[...(paired?[scores('Before',c.before)]:[]),scores(paired?'After':'Selected',c.after)]);
      text(c.model+' · '+s.train+' training rows · '+s.test+' test rows · Seed '+r.split.seed);
    }
    section('Overlap between training and test data');
    table(['Test rows with a match','Same inputs','Full row','Same group'],[['Random split',b],['Selected split',s]].filter(x=>x[1]).map(([name,v])=>[name+' ('+v.test+')',v.same_inputs.test_rows,v.exact_rows.test_rows,v.shared_groups?.test_rows??'—']));
    text(r.split.rule+'. '+(s?.same_inputs.test_rows?'Investigate repeated inputs before relying on these scores.':'Matching inputs need context. Different records can legitimately share measurements.'));
    const indices=Mentor.order(r),top=indices.slice(0,4);
    section('Inputs to review'+(indices.length>4?' · 4 of '+indices.length:''));
    table(['Field','Role','Screen','Review cue'],top.map(i=>{
      const v=r.columns[i];
      return [v.name,roleNames[v.role],v.score==null?'—':pct(v.score),v.flags.slice(0,2).join(' · ')||'Check timing'];
    }));
    text(r.score_skip_reason||'The screen measures five-fold balanced accuracy for each field on training data. A score of 90% or higher calls for review. Lower scores can still hide leakage.');
    if(r.group_review){
      const g=r.group_review;
      text('Group check on '+g.column+' · '+g.displayed+' shown · '+g.suppressed+' hidden below five test rows · '+
        (g.accuracy_gap_pp==null?'Insufficient groups for comparison.':'Accuracy gap of '+g.accuracy_gap_pp.toFixed(1)+' percentage points. A gap alone cannot establish bias.'));
    }
    if(top.length){
      const tip=Mentor.advice(r,top[0]);
      takeaway(r.columns[top[0]].name+' · '+tip.title,tip.action);
    }
    stamp('Exploratory audit · Confirm findings on fresh data. Records, class labels and group names are omitted.'+(isSample==='iris'?' Iris by R. A. Fisher, UCI, doi.org/10.24432/C56C76. CC BY 4.0. Corrected scikit-learn data, renamed columns.':''));
    show($('paperBtn'),'LeakLab-audit');
  };
  $('bench').onclick=()=>{
    const rows=Object.entries(fixture.bench.datasets);
    const count=(key,flag)=>rows.filter(([,d])=>d[key].flag===flag).length;
    heading('VALIDATION  /  24 DEC 2026','When can a model see the answer?');
    text('We tested three public datasets and a two-digit subset. Then we added fields derived from the answers to see which shortcuts LeakLab would flag.');
    numbers([['Exact copies',count('exact','Exact target copy')+' / 4','Detected directly'],
      ['~95% agreement',count('noise05','Strong signal')+' / 4','Flagged for review'],
      ['~80% agreement',count('noise20','Strong signal')+' / 4','Flagged for review']]);
    section('Results on the original records');
    table(['Dataset','Rows','Correct','Accuracy','Balanced acc.','Macro F1'],rows.map(([name,d])=>[name,pretty(d.rows),d.correct+' / '+d.test,pct(d.accuracy),pct(d.balanced_accuracy),d.macro_f1.toFixed(3)]));
    const matches=rows.reduce((sum,[,v])=>sum+v.reference_matches,0);
    const cases=rows.reduce((sum,[,v])=>sum+v.test,0);
    text('One stratified split per task, seed 42. The 3 vs 8 subset reuses Digits records. Independent scikit-learn fits matched '+matches+' of '+cases+' predictions on the same test rows.');
    section('What the single-field screen missed');
    text('We changed about 5% or 20% of labels in a copy of each target. Training scores below show five-fold balanced accuracy. The review threshold is 90%.');
    table(['Dataset','5% changed','20% changed','Original fields flagged'],rows.map(([name,d])=>[name,pct(d.noise05.screen),pct(d.noise20.screen),d.signals.length]));
    takeaway('Two legitimate measurements also triggered review','Petal length and width are available before identifying a flower. Keep them for that task. Ask when a field was collected before deciding to remove it.');
    section('What happens when every record appears twice?');
    const fmt=x=>x.matches+' / '+x.test;
    table(['Matching test inputs','Random split','Kept together'],rows.map(([name,d])=>[name,fmt(d.doubled.random),fmt(d.doubled.protected)]));
    text('Grouping identical inputs eliminated overlap. Test membership and size can change.');
    stamp('Source · scikit-learn '+fixture.bench.sklearn+' built-in datasets. Nearest centroid for multiple classes and logistic regression for two. These controlled examples cannot estimate detection rates on unseen data.');
    show($('bench'),'LeakLab-benchmarks');
  };
}
