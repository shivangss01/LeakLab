const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parse}=require('../leaklab/intake/analysis.js');
const {check,plan}=require('../leaklab/intake/reality.js');
const L=require('../leaklab/intake/lab.js'),M=require('../leaklab/intake/mentor.js');
const read=name=>parse(require('node:fs').readFileSync(require('node:path').join(__dirname,'../examples/'+name+'.csv'),'utf8'));
const d=read('support'),cfg={target:5,moment:'Before routing',roles:['id','input','input','input','future','input','ignore']};
const o=check(d,cfg),ex=o.explanation;
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-9);
test('three-class experiment keeps the holdout fixed and removes only resolved_by',()=>{
  const c=o.report.comparison;
  assert.deepEqual([c.before.correct,c.after.correct,c.changed],[139,110,33]);
  assert.equal(o.report.split.selected.train,600);
  assert.deepEqual(ex.test,plan(d,cfg).split.test);
  assert.equal(o.predictions.length,150);
  assert.deepEqual(ex.after.columns,[1,2,3]);
  assert.ok(o.report.columns[4].score>.95);
  assert.equal(o.report.columns[6].score,null);
});
test('every class margin equals the sum of the displayed terms and the reference',()=>{
  for(const stage of ['before','after'])o.predictions.forEach((row,k)=>{
    const e=M.explain(ex,k,stage);
    close(e.terms.reduce((n,t)=>n+t.weight,e.base),e.score);
    assert.equal(row[stage],e.prediction);
    assert.notEqual(e.focus,e.other);
    assert.ok(e.probability>=0&&e.probability<=1);
  });
});
test('fixed-fit scenarios preserve rows, original scores, report and predictions',()=>{
  const saved=JSON.stringify(o);
  const impact=L.scenario(ex,0,'before',4,'unknown');
  assert.match(impact.messages[0],/Unseen/);
  close(impact.after.reduce((a,b)=>a+b),1);
  const same=L.scenario(ex,0,'before',4,d.records[ex.test[0]][4]);
  assert.deepEqual(same.before,same.after);
  assert.equal(same.to,o.predictions[0].before);
  assert.throws(()=>L.scenario(ex,0,'after',4,'Accounts'),/valid test row/);
  assert.equal(JSON.stringify(o),saved);
});
test('numeric edits can change the prediction and flag unsupported values',()=>{
  const k=ex.test.indexOf(386);
  const simulate=v=>L.scenario(ex,k,'after',2,v);
  assert.equal(simulate(5).from,'Connectivity');
  assert.equal(simulate(5).to,'Access');
  assert.match(simulate('').messages.join(),/blank/);
  assert.match(simulate(150).messages.join(),/training range/);
  assert.throws(()=>simulate('Infinity'),/finite/);
});
test('holdout group totals reconcile with the overall fit',()=>{
  const s=L.slices(d,o,6);
  assert.deepEqual(s.groups.map(g=>[g.value,g.count,g.after.correct]),[['Phone',55,42],['Chat',49,25],['Portal',46,43]]);
  close(s.gap,43/46-25/49);
  for(const stage of ['before','after'])assert.equal(s.groups.reduce((n,g)=>n+g[stage].correct,0),o.report.comparison[stage].correct);
  for(const j of [0,4,5])assert.throws(()=>L.slices(d,o,j),/comparison column/);
});
test('small groups are suppressed before the gap is calculated',()=>{
  const s=L.slices(d,o,6,50);
  assert.equal(s.suppressed,2);
  assert.equal(s.groups.length,1);
  assert.equal(s.gap,null);
  const copy=structuredClone(d);
  for(const i of ex.test.slice(0,4))copy.records[i][6]='Rare';
  const small=L.slices(copy,o,6);
  assert.equal(small.suppressed,1);
  assert.doesNotMatch(JSON.stringify(small),/Rare/);
});
test('undefined rates stay distinct from zero in class scores',()=>{
  const a=L.performance([{actual:'A',after:'A'},{actual:'B',after:'A'}],['A','B','C'],'after');
  assert.deepEqual(a.matrix,[[1,0,0],[1,0,0],[0,0,0]]);
  close(a.perClass[0].f1,2/3);
  assert.equal(a.perClass[1].recall,0);
  assert.equal(a.perClass[1].precision,null);
  assert.equal(a.perClass[2].f1,null);
});
test('multiclass groups stay separate and skip row-wise screening',()=>{
  const data=structuredClone(d);
  data.records.forEach((r,i)=>r[0]='case'+Math.floor(i/3));
  const result=check(data,{...cfg,roles:['group',...cfg.roles.slice(1)]});
  assert.equal(result.report.split.selected.shared_groups.test_rows,0);
  assert.equal(result.report.columns[4].score,null);
  assert.equal(result.explanation.classes.length,3);
});
test('upper class limit is supported without a paired fit',()=>{
  const data=parse('x,target\n'+Array.from({length:300},(_,i)=>[i%30,'c'+i%30].join(',')).join('\n'));
  const result=check(data,{target:1,roles:['input','input'],moment:'Before'});
  assert.equal(result.explanation.before,null);
  assert.equal(result.explanation.classes.length,30);
  assert.equal(result.report.comparison.after.accuracy,1);
  assert.equal(M.explain(result.explanation,0,'after').prediction,result.predictions[0].actual);
});
test('editing a binary feature also leaves the base prediction intact',()=>{
  const a=check(read('placements'),{...cfg,roles:cfg.roles.slice(0,6)});
  const k=a.explanation.test.indexOf(210);
  const scenario=L.scenario(a.explanation,k,'before',4,'1');
  assert.equal(scenario.from,'0');
  assert.equal(scenario.to,'1');
  assert.equal(a.predictions[k].before,'0');
});
