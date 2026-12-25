const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {parse}=require('../leaklab/intake/analysis.js');
const {check}=require('../leaklab/intake/reality.js');
const mentor=require('../leaklab/intake/mentor.js');
const read=name=>parse(fs.readFileSync(path.join(__dirname,'../examples/'+name+'.csv'),'utf8'));
const cfg={target:5,moment:'Before interviews begin',roles:['id','input','input','input','future','input']};
const sample=check(read('placements'),cfg);
const grouped=check(read('repeat-students'),{...cfg,roles:['group',...cfg.roles.slice(1)]});
const smallConfig={target:0,moment:'Before',roles:['input','input','input','probe']};
const mixed=parse('label,color,score,flag\n'+Array.from({length:150},(_,i)=>[1-i%2,['blue','white','green'][i%3],i%5?i%17:'',i%2].join(',')).join('\n'));
function verify(outcome){
  const {predictions,explanation,report}=outcome;
  for(const stage of ['before','after']){
    if(!explanation[stage])continue;
    predictions.forEach((row,k)=>{
      const e=mentor.explain(explanation,k,stage);
      const total=e.terms.reduce((n,t)=>n+t.weight,e.base);
      assert.ok(Math.abs(total-e.score)<1e-9);
      assert.ok(Math.abs(1/(1+Math.exp(-total))-e.probability)<1e-9);
      assert.equal(e.prediction,row[stage]);
      assert.ok(e.terms.every(t=>['input','probe','future'].includes(report.columns[t.column].role)));
      if(stage==='after')assert.ok(e.terms.every(t=>report.columns[t.column].role==='input'));
    });
  }
}
test('all synthetic placement predictions reconcile with their explanations',()=>verify(sample));
test('both group-safe fits also reconcile',()=>verify(grouped));
test('combine numeric, indicator and one-hot terms with reversed 0/1 ordering',()=>{
  const out=check(mixed,smallConfig);
  verify(out);
  const e=mentor.explain(out.explanation,0,'before');
  assert.equal(e.focus,'1');assert.equal(e.terms.length,3);
});
test('row 211 changes prediction and the removed feature disappears',()=>{
  const k=sample.predictions.findIndex(p=>p.row===211);
  const a=mentor.explain(sample.explanation,k,'before'),b=mentor.explain(sample.explanation,k,'after');
  assert.equal(a.terms[0].column,4);
  assert.ok(!b.terms.some(t=>t.column===4));
  assert.equal((a.probability*100).toFixed(1),'13.0');
  assert.equal((b.probability*100).toFixed(1),'73.5');
});
test('mentor ties timing to user input and reports the correct gap',()=>{
  const r=sample.report;
  assert.equal(mentor.order(r)[0],4);
  const advice=mentor.advice(r,4);
  assert.ok(advice.why.includes(cfg.moment));
  assert.match(advice.evidence.join(' '),/15.0 percentage points/);
  assert.equal(mentor.feedback(r,'lower').correct,true);
  assert.equal(mentor.feedback(r,'higher').correct,false);
  assert.equal(mentor.feedback(r,''),null);
});
test('a high-performing legitimate predictor is not automatically excluded',()=>{
  const d=parse('y,early\n'+Array.from({length:50},(_,i)=>[i%2,i%2?'good':'weak'].join(',')).join('\n'));
  const r=check(d,{...smallConfig,roles:['input','input']}).report;
  const a=mentor.advice(r,1);
  assert.match(a.why,/legitimate/);
  assert.equal(r.columns[1].role,'input');
  assert.equal(mentor.feedback(r,'lower'),null);
});
test('an exact copy takes priority and duplicate group evidence uses the selected split',()=>{
  assert.match(mentor.advice(grouped.report,4).title,/repeats/);
  assert.match(mentor.lesson(grouped.report).body,/45 test rows/);
});
test('multi-feature comparisons avoid attributing the whole change to one input',()=>{
  const r=check(read('placements'),{...cfg,roles:['id','input','input','probe','future','input']}).report;
  assert.match(mentor.advice(r,4).evidence.join(' '),/2 marked fields together/);
});
test('no explanation for undersized multiclass or out of range index',()=>{
  const r=check(parse('x,y\na,2\nb,3\nc,7\na,1'),{target:0,moment:'before',roles:['input','input']});
  assert.equal(mentor.explain(r.explanation,0,'after'),null);
  assert.equal(mentor.explain(sample.explanation,-1,'before'),null);
  assert.match(mentor.lesson(r.report).title,/paused/);
});
test('unseen text in numeric holdout stays finite',()=>{
  const d=read('placements');
  const i=sample.predictions[0].row-1;
  d.records[i][1]='unavailable';
  verify(check(d,cfg));
});
test('aggregates omit row terms, raw values and labels',()=>{
  const r=check(mixed,smallConfig).report;
  assert.equal(r.influence.after.length,2);
  assert.doesNotMatch(JSON.stringify(r),/blue|green|white|scores"|terms"/);
});
