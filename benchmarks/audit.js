// Run the same classifier and checks as the offline page. Return the holdout to the local verifier. Only aggregates are saved.
const {parse}=require('../leaklab/intake/analysis.js');
const {check}=require('../leaklab/intake/reality.js');
const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
const csv=readFileSync(0,'utf8'), original=parse(csv), t=original.columns.length-1;
const roles=original.columns.map(c=>c.unique>1?'input':'ignore');
function run(data,roleList,protect=false){
  const out=check(data,{target:t,roles:roleList,moment:'Before classification',protect});
  assert.ok(!out.report.comparison.reason,out.report.comparison.reason);
  return out;
}
const clean=run(original,roles);
const r=clean.report;
const signals=r.columns.filter(c=>c.flags.includes('Strong signal')).map(c=>c.name);
const records=original.records,labels=[...new Set(records.map(row=>row[t]))];
function variant(rate){
  // Change a rounded fraction of outcomes in a fixed shuffled order.
  let seed=711;
  const ids=records.map((_,i)=>i);
  for(let i=ids.length-1;i>0;i--){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const j=Math.floor((seed/4294967296)*(i+1));
    [ids[i],ids[j]]=[ids[j],ids[i]];
  }
  const changed=new Set(ids.slice(0,Math.round(records.length*rate)));
  const x=csv.trim().split(/\r?\n/);
  const modified=parse([x[0]+',later_field',...records.map((row,i)=>{
    const k=labels.indexOf(row[t]);
    const clue=rate===0?row[t]:'verified_'+((k+Number(changed.has(i)))%labels.length);
    return x[i+1]+','+clue;
  })].join('\n'));
  // The "probe" role requests a paired fit. Neither detection flag uses the timing declaration.
  const paired=run(modified,[...roles,'probe']);
  const a=paired.report,c=a.columns.at(-1);
  assert.deepEqual(paired.predictions.map(p=>[p.row,p.after]),clean.predictions.map(p=>[p.row,p.after]));
  if(!rate)assert.ok(c.flags.includes('Exact target copy'));
  return {altered:changed.size,flag:c.flags.find(f=>['Exact target copy','Strong signal'].includes(f))||null,
      screen:c.score,with_field:a.comparison.before.accuracy,without_field:a.comparison.after.accuracy};
}
const doubled=parse(csv.trim()+'\n'+csv.trim().split(/\r?\n/).slice(1).join('\n'));
const split=run(doubled,roles,true).report.split;
assert.equal(split.selected.same_inputs.test_rows,0);
assert.ok(split.ordinary.same_inputs.test_rows>0);
const overlap=s=>({test:s.test,matches:s.same_inputs.test_rows});
console.log(JSON.stringify({holdout:clean.predictions.map(p=>[p.row-1,p.after]),rows:r.rows,classes:labels.length,features:r.inputs.length,train:r.split.selected.train,test:r.split.selected.test,
    ...r.comparison.after,model:r.comparison.model,signals,exact:variant(0),noise05:variant(.05),noise20:variant(.20),
    doubled:{random:overlap(split.ordinary),protected:overlap(split.selected)}}));
