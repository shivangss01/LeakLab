const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {parse}=require('../leaklab/intake/analysis.js');
const {check,plan,compare,components,metrics,encode}=require('../leaklab/intake/reality.js');
const read=file=>parse(fs.readFileSync(path.join(__dirname,'../examples/'+file+'.csv'),'utf8'));
const enrollment=read('placements'),repeated=read('repeat-students');
const cfg={target:5,moment:'Before interviews',roles:['id','input','input','input','future','input']};
const grouped={...cfg,roles:['group','input','input','input','future','input']};

test('both fits use precisely the same held-out students',()=>{
  const p=plan(enrollment,cfg);
  const a=check(enrollment,cfg);
  assert.equal(p.split.train.length,480);
  assert.equal(p.split.test.length,120);
  assert.equal(new Set([...p.split.train,...p.split.test]).size,600);
  assert.deepEqual(a.predictions.map(x=>x.row-1),p.split.test);
  assert.equal(a.report.comparison.before.correct,115);
  assert.equal(a.report.comparison.after.correct,97);
  assert.equal(a.report.comparison.changed,24);
  assert.equal(a.report.screen_rows,480);
  assert.ok(a.report.columns[4].score>.96);
  assert.equal(a.report.columns[0].score,null);
  assert.deepEqual(a,check(enrollment,cfg));
});
test('sensitive row values do not appear in the export',()=>{
  const s=JSON.stringify(check(repeated,grouped).report);
  assert.doesNotMatch(s,/L0[0-9]{2}"/);
  assert.doesNotMatch(s,/"predictions"/);
});
test('groups protect students across splits without discarding any records',()=>{
  const p=plan(repeated,grouped);
  const ids=new Set(p.split.train.map(i=>repeated.records[i][0]));
  assert.ok(p.split.test.every(i=>!ids.has(repeated.records[i][0])));
  assert.equal(new Set([...p.split.train,...p.split.test]).size,240);
  assert.equal(p.summary.ordinary.shared_groups.test_rows,45);
  assert.equal(p.summary.ordinary.exact_rows.test_rows,25);
  assert.equal(p.summary.selected.shared_groups.test_rows,0);
  assert.equal(p.summary.selected.same_inputs.test_rows,0);
  assert.equal(p.summary.selected.exact_rows.test_rows,0);
  assert.ok(!p.keep.includes(0));
  assert.ok(!p.removed.includes(0));
  assert.equal(compare(repeated,p).summary.before.accuracy,1);
});
test('matching inputs can also be kept together without a group column',()=>{
  const {report:r}=check(repeated,{...cfg,protect:true});
  assert.ok(r.split.ordinary.same_inputs.test_rows>0);
  assert.equal(r.split.selected.same_inputs.test_rows,0);
  assert.equal(r.split.selected.exact_rows.test_rows,0);
});
test('overlapping constraints join transitively',()=>{
 const v=components(5,[['a','a','b','c','d'],[1,2,2,3,4]]);
 assert.equal(v[0],v[2]);assert.notEqual(v[0],v[3]);
});
test('impossible split never silently falls back to a random holdout',()=>{
 const d=parse('person,value,y\na,0,0\na,1,1\nb,1,0\nb,2,1\nc,2,0\nc,3,1');
 const {report:r}=check(d,{target:2,roles:['group','input','input'],moment:'before',protect:true});
 assert.equal(r.split.selected,null);
 assert.match(r.comparison.reason,/connect all rows/);
});
test('small binary and multiclass samples retain split diagnostics',()=>{
 const tiny={target:1,roles:['input','input'],moment:'before'};
 assert.match(check(parse('x,y\n1,A\n2,B\n3,B'),tiny).report.comparison.reason,/two training/);
 assert.match(check(parse('x,y\n1,A\n2,B\n3,C\n4,A'),tiny).report.comparison.reason,/two training/);
});
test('test-only categories and numeric outliers never change fitted encodings',()=>{
 const original=[['3','red'],['5','blue'],['6','new']];
 const changed=[['3','red'],['5','blue'],['1e300','other']];
 const a=encode(original,[0,1],[0,1]);
 const b=encode(changed,[0,1],[0,1]);
 assert.equal(a.width,4);assert.equal(b.width,4);
 assert.equal(a.parts[1].codes[2],-1);
 assert.deepEqual(a.parts[0].x.slice(0,2),b.parts[0].x.slice(0,2));
 assert.equal(b.parts[0].x[2],8);
});
test('identifiers and future fields never affect the retained fit',()=>{
 const alt=structuredClone(enrollment);
 for(const row of alt.records){row[0]=row[5];row[4]=String(1-Number(row[4]));}
 const a=check(enrollment,cfg), b=check(alt,cfg);
 assert.deepEqual(a.predictions.map(x=>x.after),b.predictions.map(x=>x.after));
});
test('test features have no effect on training-fold scores',()=>{
 const d=structuredClone(enrollment);
 for(const i of plan(d,cfg).split.test)d.records[i][1]='999';
 assert.equal(check(d,cfg).report.columns[1].score,check(enrollment,cfg).report.columns[1].score);
});
test('categorical features work with blanks and numeric values',()=>{
 const d=parse('label,x,color\n'+Array.from({length:60},(_,i)=>[i%2,i%4?'0':'',i%2?'blue':'red'].join(',')).join('\n'));
 const r=check(d,{target:0,moment:'intake',roles:['input','input','input']}).report;
 assert.equal(r.comparison.before,null);
 assert.equal(r.comparison.after.accuracy,1);
});
test('voluntary removal triggers paired retraining without claiming future information',()=>{
 const r=check(enrollment,{...cfg,roles:['id','input','input','input','probe','input']}).report;
 assert.deepEqual(r.comparison.removed,['onboarding_email']);
 assert.ok(!r.columns[4].flags.includes('Available too late'));
});
test('balanced accuracy and macro F1 account for both labels',()=>{
 const m=metrics([0,0,0,1],[0,0,0,0]);
 assert.equal(m.balanced_accuracy,.5);assert.equal(m.accuracy,.75);assert.equal(m.macro_f1,3/7);
});
