'use strict';
const $=id=>document.getElementById(id);
const fixture=JSON.parse($('fixture').textContent);
const node=(tag,text,cls='')=>{
  const el=document.createElement(tag); el.textContent=text; el.className=cls; return el;
};
const pretty=n=>n.toLocaleString('en-US');
const pct=v=>(100*v).toFixed(1)+'%';
const roleNames={input:'Input',id:'ID',group:'Group',future:'Too late',probe:'Test removal',ignore:'Ignore'};
let data,roles,report,isSample,revision=0;
const target=()=>Number($('target').value);
const settings=()=>({target:target(),roles:[...roles],protect:$('protect').checked,moment:$('moment').value});

function load(text,filename,sample=false) {
  const fresh=Intake.parse(text);
  data=fresh;
  isSample=sample;
  $('sampleDownload').hidden=!sample;
  roles=data.columns.map(c=>c.id?'id':c.unique<=1?'ignore':'input');
  if (sample && sample!=='iris') roles[4]='future';
  if(sample==='groups')roles[0]='group';
  if(sample==='tickets')roles[6]='ignore';
  $('protect').checked=false;
  for(const [id,key] of [['placements',true],['sample','groups'],['tickets','tickets'],['iris','iris']]){
    $(id).setAttribute('aria-pressed',String(sample===key));
  }
  $('irisSource').hidden=sample!=='iris';
  $('badge').textContent=sample==='iris'?'Real dataset':sample?'Synthetic example':'Local file';
  $('filename').textContent=filename;
  $('filename').title=filename;
  $('nrows').textContent=pretty(data.records.length);
  $('ncols').textContent=data.columns.length;
  $('blanks').textContent=pretty(data.columns.reduce((sum,c)=>sum+c.missing,0));
  $('target').replaceChildren(new Option('Choose a column','-1'),...data.columns.map((c,i)=>new Option(c.name,i)));
  $('target').value=sample==='iris'?'4':sample?'5':'-1';
  $('moment').value=sample==='iris'?'After measuring the flower, before identification':sample==='tickets'?'At ticket submission':sample==='groups'?'Before the final exam':sample?'Before interviews begin':'';
  const tr=node('tr','');
  for (const name of ['#',...data.columns.map(c=>c.name)])tr.append(node('th',name));
  $('heads').replaceChildren(tr);
  $('preview').replaceChildren();
  data.records.slice(0,10).forEach((row,i)=>{
    const tr=node('tr','');
    for (const value of [String(i+1),...row]) {
      const td=node('td',value||'—',value?'':'orange');
      td.title=value||'Blank'; tr.append(td);
    }
    $('preview').append(tr);
  });
  changeTarget();
  tab(false);
}

function changeTarget(){
  const t=target();
  $('schema').replaceChildren();
  data.columns.forEach((c,i)=>{
    const tr=node('tr','');
    const name=node('td',c.name); name.title=c.name;
    const cell=node('td','');
    if (i===t) cell.append(node('span','Target','badge'));
    else {
      const select=node('select','');
      select.setAttribute('aria-label','Role of '+c.name);
      for(const [k,v] of Object.entries(roleNames))select.add(new Option(v,k));
      select.value=roles[i];select.className='role '+roles[i];
      select.onchange=()=>{
        roles[i]=select.value;
        select.className='role '+roles[i];
        invalidate();
      };
      cell.append(select);
    }
    tr.append(name,cell,node('td',c.type),node('td',pretty(c.unique)),node('td',pretty(c.missing),c.missing?'orange':''));
    $('schema').append(tr);
  });
  const balances=t<0?[]:Intake.counts(data.records.map(r=>r[t]).filter(Boolean));
  $('balanceTitle').textContent=t<0?'Choose a target':pretty(balances.length)+(balances.length===1?' class':' classes');
  $('segments').replaceChildren();$('legend').replaceChildren();
  const colors=['#63e6d2','#ac9dff','#ffc778','#ff9dbb'];
  const total=balances.reduce((n,[,c])=>n+c,0);
  $('ringTotal').textContent=balances.length||'–';
  let cursor=0;
  if(!balances.length) $('legend').textContent=t<0?'Select a column to see its breakdown.':'All target values are blank.';
  const pieces=balances.length>4?[...balances.slice(0,3),['Remaining labels',balances.slice(3).reduce((s,b)=>s+b[1],0)]]:balances;
  pieces.forEach(([label,count],i)=>{
    const item=node('span',''),dot=node('i','');
    const length=count/total*100, gap=Math.min(.85,length*.1);
    const arc=document.createElementNS('http://www.w3.org/2000/svg','circle');
    for (const [key,val] of Object.entries({cx:50,cy:50,r:43,pathLength:100,'stroke-dasharray':(length-gap)+' '+(100-length+gap),'stroke-dashoffset':-cursor,stroke:colors[i]}))arc.setAttribute(key,val);
    cursor+=length;
    dot.style.background=colors[i];
    const name=isSample==='groups' && t===5?(label==='1'?'Passed':'Failed'):isSample===true && t===5?(label==='1'?'Placed':'No offer'):label;
    item.append(dot,node('em',name),node('b',pretty(count)),node('small',pct(count/total)));
    item.title=name+' '+pct(count/total);
    $('segments').append(arc);$('legend').append(item);
  });
  invalidate();
}
function invalidate(){
  revision++; report=null;
  resetLesson();
  $('guess').disabled=false;
  $('guess').value='';
  $('forecast').hidden=!roles.some((r,i)=>i!==target() && ['probe','future'].includes(r));
  $('issues').textContent=''; $('findings').hidden=true;
  const t=target(),n=roles.filter((r,i)=>i!==t&&r==='input').length;
  $('include').textContent=n+' proposed input'+(n===1?'':'s')+' · '+(roles.length-n-(t>=0?1:0))+' excluded';
  const tip=$('tip');
  tip.replaceChildren();
  const message=(title,body)=>tip.append(node('b',title+' '),document.createTextNode(body));
  if(isSample==='iris' && t===4)message('A strong clue can be valid.','The petal measurements are known before identification. Run the audit to see why they still prompt a review.');
  else if(isSample==='tickets' && t===5)message('Routing a ticket.','The resolving team is recorded after routing. Compare the three queues, then open Group check to compare support channels.');
  else if(isSample==='groups' && t===5)message('Same student, three rows.','Group by learner_id to keep each student on one side of the split.');
  else if(isSample===true && t===5)message('Timing clue.','Onboarding emails arrive after hiring. Compare their signal with grades and interview practice.');
  else if(t<0)message('Start with the outcome.','Choose a label such as “placed”. Check the preview if you’re unsure which column to use.');
  else message('Review suggested roles.','Check identifiers and mark any fields collected after your prediction as “Too late”.');
}
function tab(rows){
  $('rows').hidden=!rows;$('cols').hidden=rows;
  $('scroll').scrollTop=$('scroll').scrollLeft=0;
  for(const [id,on] of [['colsTab',!rows],['rowsTab',rows]]){
    $(id).classList.toggle('active',on);$(id).setAttribute('aria-pressed',String(on));
  }
  $('colCount').textContent=rows?'First '+Math.min(10,data.records.length)+' rows':data.columns.length+' columns';
  $('roleHelp').textContent=rows?'Scroll across to inspect all fields.':'Choose “Test removal” to compare any suspect input.';
}

function results(predictions,explanation){
  teach(report,predictions,explanation,$('guess').value);
  inspection(report,predictions);
  const r=report;
  $('flags').replaceChildren();$('ranks').replaceChildren();
  $('scoreNote').textContent=r.score_skip_reason || 'Five-fold balanced accuracy on '+r.screen_rows+' training rows. Review signals of 90% or higher.';
  const ranked=r.columns.filter(c=>c.score!==null).sort((a,b)=>b.score-a.score);
  for(const c of ranked){
    const block=node('div','','rank'),title=node('div','','row'),bar=node('div','','bar');
    const name=node('span',c.name+(c.role==='future'?' · Too late':c.role==='probe'?' · Test removal':''));
    const fill=node('span','',c.score>=.90?'high':'');
    fill.style.width=pct(c.score);
    bar.append(fill);title.append(name,node('b',pct(c.score)));
    block.append(title,bar);$('ranks').append(block);
  }
  const messages={
    'Available too late':'Excluded from proposed inputs because you marked it as unavailable at prediction time.',
    'Exact target copy':'Every value matches the target. Remove this copy before training.',
    'Strong signal':'Check when this value was collected. A strong signal alone does not prove leakage.',
    'Possible identifier':'Check whether this column identifies a person or record.',
    'Blank values':'Check how missing data is recorded before training.',
    'No variation':'This feature has fewer than two populated values.'
  };
  let flagged=0;
  r.columns.forEach((c,i)=>{
    if(!c.flags.length)return;
    const box=node('div','','flag');flagged++;
    box.append(node('strong',c.name));
    for(const code of c.flags){
      if(code==='Strong signal' && c.role==='future')continue;
      box.append(node('p',messages[code]));
    }
    if(c.role==='input' && r.columns.some((other,k)=>k!==i && other.role==='input' && other.distinct>1)){
      const btn=node('button','Test this removal →');
      btn.onclick=()=>{
        roles[i]='probe';changeTarget();run();
      };
      box.append(btn);
    }
    $('flags').append(box);
  });
  if(!flagged)$('flags').append(node('p','No column flags from the checks performed. Review feature timing and potential combinations before drawing conclusions.','tip'));
  $('resultTitle').textContent='Audit results';
  const copies=r.columns.filter(c=>c.flags.includes('Exact target copy')).length;
  const late=r.columns.filter(c=>c.role==='future').length;
  const note=$('auditNote');
  note.textContent=(copies?copies+' exact target '+(copies===1?'copy':'copies')+' found. Review the source before trusting the score.':
    late?late+' '+(late===1?'field was':'fields were')+' marked too late. Compare the two models on the same test rows.':
    flagged?flagged+' '+(flagged===1?'column needs':'columns need')+' review. Strong predictors can be valid if known in time.':
    'No automatic flags. Check collection times anyway. Some leaks fall below the screening threshold.');
  note.className=copies?'warn':'summaryLine';
  $('dup').textContent='Full-row repeats: '+pretty(r.duplicate_rows)+' · Input-only repeats: '+pretty(r.repeated_inputs)+'. Counts include copies after the first occurrence. Different people can share identical inputs. See the overlap table for matches across the split.';
  $('guess').disabled=true;
  $('findings').hidden=false;
  $('findings').focus({preventScroll:true});
  $('findings').scrollIntoView({block:'start'});
}
function run(){
  const cfg=settings(), errs=Intake.validate(data,cfg);
  $('issues').textContent=errs.join(' ');
  if(errs.length){$('issues').scrollIntoView({block:'nearest'});return;}
  if($('check').disabled)return;
  $('runAgain').disabled=$('check').disabled=true;
  const snapshot=revision;
  const originalButton=[...$('check').childNodes];
  $('check').textContent='Checking…';
  setTimeout(()=>{
    try{
      if(snapshot!==revision)return;
      const outcome=Reality.check(data,cfg);
      report=outcome.report;
      results(outcome.predictions,outcome.explanation);
    }catch(err){$('issues').textContent=err.message;}
    finally{$('runAgain').disabled=$('check').disabled=false;$('check').replaceChildren(...originalButton);}
  },20);
}
function save(text,name,type){
  const url=URL.createObjectURL(new Blob([text],{type}));
  const a=document.createElement('a');
  a.download=name;a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
let ticket=0;
async function upload(file){
  const request=++ticket;
  $('uploadError').textContent='';
  try {
    if(!file || !/\.csv$/i.test(file.name))throw Error('Choose a file ending in .csv.');
    if(file.size>Intake.LIMIT)throw Error('The file is over 5 MiB. Select a smaller file.');
    const bytes=await file.arrayBuffer();
    if(request!==ticket || !$('picker').open)return;
    let str;
    try{str=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
    catch{throw Error('Save this file as UTF-8 CSV, then try again.');}
    load(str,file.name);
    $('picker').close();
  } catch(e){if(request===ticket)$('uploadError').textContent=e.message;}
}
$('open').onclick=()=>{$('uploadError').textContent='';$('picker').showModal();};
$('picker').onclose=()=>{ticket++;};
$('browse').onclick=()=>$('file').click();
$('file').onchange=e=>{upload(e.target.files[0]);e.target.value='';};
$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('over');};
$('drop').ondragleave=()=>$('drop').classList.remove('over');
$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('over');upload(e.dataTransfer.files[0]);};
$('rowsTab').onclick=()=>tab(true);
$('colsTab').onclick=()=>tab(false);
$('target').onchange=changeTarget;
$('moment').oninput=invalidate;
$('runAgain').onclick=$('check').onclick=run;
$('editSetup').onclick=()=>{
  $('target').focus({preventScroll:true});
  document.querySelector('.intro').scrollIntoView({block:'start'});
};
// Decorative contour lines sit behind the real target-balance chart.
for(let n=0;n<25;n++){
  const line=document.createElementNS('http://www.w3.org/2000/svg','path');
  line.setAttribute('d','M-20 '+(134+n*2)+' C110 '+(130-n*6)+' 143 '+(270-n*7)+' 245 '+(88-n*2)+' S380 '+(45+n*6)+' 450 '+(30+n*5));
  line.setAttribute('stroke',n>12?'#6cf1e5':'#af98ff');
  $('ribbon').append(line);
}
$('export').onclick=()=>{if(report)save(JSON.stringify(report,null,2),'LeakLab-check.json','application/json');};
$('sampleDownload').onclick=()=>save(isSample==='iris'?fixture.iris:isSample==='tickets'?fixture.tickets:isSample==='groups'?fixture.groups:fixture.csv,isSample==='iris'?'iris.csv':isSample==='tickets'?'support.csv':isSample==='groups'?'repeat-students.csv':'placements.csv','text/csv');
$('tickets').onclick=()=>load(fixture.tickets,'support.csv','tickets');
$('guideBtn').onclick=$('rolesGuide').onclick=()=>$('guide').showModal();
$('demoBtn').onclick=()=>{
  const frame=document.querySelector('iframe');
  if(!frame.getAttribute('src'))frame.src=URL.createObjectURL(new Blob([fixture.demo],{type:'text/html'}));
  $('demo').showModal();
};
document.querySelectorAll('.close').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
$('protect').onchange=invalidate;
$('repair').onclick=()=>{$('protect').checked=true;invalidate();run();};
$('sample').onclick=()=>load(fixture.groups,'repeat-students.csv','groups');
$('iris').onclick=()=>load(fixture.iris,'iris.csv','iris');
$('placements').onclick=()=>load(fixture.csv,'placements.csv',true);
$('placements').onclick();
bindPapers();

function inspection(r,rows){
  const {selected:s,ordinary:base,rule,group_column:group,protect_inputs:protectedInputs}=r.split;
  const comp=r.comparison, box=$('reality');
  box.replaceChildren();
  if(comp.reason)box.append(node('p',comp.reason,'warn'));
  else {
    const card=node('div','','fit'),headline=node('div','','row');
    const paired=!!comp.before;
    headline.append(node('h3',paired?'What changed after retraining?':'Model performance'),
      node('span',pretty(s.train)+' train · '+pretty(s.test)+' test','badge'));
    card.append(headline);
    const grid=node('div','','resultGrid');
    for(const [title,score,clean] of [['Before removal',comp.before,false],[paired?'After removal':'Selected inputs',comp.after,true]]){
      if(!score)continue;
      const metric=node('div','','outcome'+(clean?' safe':''));
      const bar=node('div','','bar'),fill=node('span','');
      fill.style.width=pct(score.accuracy);fill.style.background=clean?'#62dfbf':'#ffab8d';
      bar.append(fill);
      metric.append(node('strong',title+' · Accuracy'),node('b',pct(score.accuracy)),bar,
        node('small',score.correct+' of '+s.test+' correct'),
        node('small','Balanced accuracy '+pct(score.balanced_accuracy)+' · Macro F1 '+score.macro_f1.toFixed(3)));
      grid.append(metric);
    }
    card.append(grid);
    if(paired){
      const delta=comp.difference_pp;
      const change=Math.abs(delta)<.00001?'Accuracy stayed the same':('Accuracy '+(delta>0?'fell':'rose')+' by '+Math.abs(delta).toFixed(1)+' percentage points');
      card.append(node('p',change+' on the same test rows. '+comp.changed+' predictions changed.'),
        node('div','Removed from the second fit: '+comp.removed.join(', '),'ruleText'));
    }else card.append(node('p','Set a column to “Test removal” or “Too late” and rerun to compare two models on the same records.'));
    box.append(card);
    if(s.same_inputs.test_rows)box.append(node('div','Some test inputs also occur in training. The score may be optimistic. Review the matches below.','warn'));
    const detail=node('details','');
    const changed=rows.filter(x=>x.before!==x.after);
    const shown=(changed.length?changed:rows).slice(0,100);
    detail.append(node('summary',(changed.length?'Inspect changed predictions':'Inspect test predictions')+' · '+shown.length+' shown'));
    const wrap=node('div','','scroller'),table=node('table','');
    const header=table.createTHead().insertRow();
    for(const h of paired?['Data row','Actual','Before','After','Reason']:['Data row','Actual','Prediction','Reason'])header.append(node('th',h));
    const body=table.createTBody();
    for(const rec of shown){
      const tr=body.insertRow();
      if(rec.before!==rec.after)tr.className='diff';
      for(const v of paired?[rec.row,rec.actual,rec.before,rec.after]:[rec.row,rec.actual,rec.after]){
        const cell=tr.insertCell();cell.textContent=v;cell.title=v;
      }
      const why=node('button','Explain →','explainJump');
      why.onclick=()=>jumpToRow(rec.row);
      tr.insertCell().append(why);
    }
    wrap.append(table);detail.append(wrap);box.append(detail);
    box.append(node('p',comp.model+' · Fixed seed 42 · Repeated use of this test set is exploratory. Confirm any final result on fresh data.','sub'));
  }
  $('rule').textContent=rule;
  $('splitNote').textContent=(group?'Grouped by '+group+'. ':'')+'Counts refer to test records with a match in training. Random split: '+base.test+' test rows.'+(s?' Selected split: '+s.test+' test rows.':' Selected split unavailable.');
  $('cross').replaceChildren();$('pairs').replaceChildren();
  const cols=[['exact_rows','Entire row'],['same_inputs','Retained inputs'],['shared_groups','Same group']];
  for(const [key,label] of cols){
    if(!base[key])continue;
    const row=node('tr','');row.append(node('td',label));
    for(const split of [base,s])row.append(node('td',split?pretty(split[key].test_rows):'—',split?.[key].test_rows?'orange':''));
    $('cross').append(row);
  }
  const evidence=node('details','');
  evidence.append(node('summary','See matching row numbers'));
  for(const [name,split] of (s&&rule==='Stratified rows'?[['Selected',s]]:[['Random',base],['Selected',s]])){
    for(const [key,label] of cols){
      const pairs=split?.[key]?.examples;
      if(pairs?.length)evidence.append(node('p',name+' · '+label+' (train → test)  '+pairs.map(p=>p.join(' → ')).join(', '),'sub'));
    }
  }
  if(evidence.children.length>1){
    evidence.append(node('p','Up to five examples per check. Numbering starts at 1 for the first data row after the header.','sub'));
    $('pairs').append(evidence);
  }
  $('repair').hidden=protectedInputs||!s?.same_inputs.test_rows;
}
