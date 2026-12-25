const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {parse,validate,audit}=require('../leaklab/intake/analysis.js');
const sample=parse(fs.readFileSync(path.join(__dirname,'../examples/placements.csv'),'utf8'));
const cfg={target:5,moment:'Before interviews',roles:['id','input','input','input','future','input']};
const config=(roles,target=1)=>({roles,target,moment:'Before the event'});
test('CSV handles BOM, quotes, commas and embedded line breaks',()=>{
 const d=parse('\uFEFFa,b,c\r\n"1,2","3""4","a\nb"\r\n\r\n5,,6');
 assert.deepEqual(d.records,[['1,2','3"4','a\nb'],['5','','6']]);
 assert.equal(d.columns[1].missing,1);
});
test('bad files reject ambiguous interpretations',()=>{
 for(const s of ['','a,b','A,a\n1,2',',b\n1,2','a,b\n1','a,b\n",2','a,b\n"1"a,2','a,b\n1,2,3','b\n5','a,b\n1,\0','a,b\n1,'+'x'.repeat(8193)])
   assert.throws(()=>parse(s));
});
test('sample roles and split diagnostics',()=>{
 const result=audit(sample,cfg);
 assert.deepEqual(result.inputs,['cgpa','mock_interview','project_count']);
 assert.equal(result.columns[0].score,null);
 assert.equal(result.columns[5].score,null);
 assert.ok(result.columns[4].flags.includes('Strong signal'));
 assert.ok(Math.abs(result.columns[4].score-0.9666)<0.0001);
 assert.equal(result.repeated_inputs,1);
 assert.equal(result.duplicate_rows,0);
 assert.ok(sample.columns[0].id);
 assert.ok(!JSON.stringify(result).includes('S001'));
});
test('a high score does not change the selected role',()=>{
 const r=audit(sample,{...cfg,roles:['id','input','input','input','input','input']});
 assert.equal(r.columns[4].role,'input');
 assert.deepEqual(r.columns[4].flags,['Strong signal']);
});
test('target and prediction timing are required',()=>{
 assert.equal(validate(sample,{...cfg,target:-1,moment:' '}).length,2);
 assert.throws(()=>audit(parse('a,y\n1,\n2,A\n3,B'),config(['input','input'])),/blank/);
 assert.throws(()=>audit(parse('a,y\n1,A\n2,A'),config(['input','input'])),/classification/);
 assert.throws(()=>audit(sample,{...cfg,roles:Array(6).fill('ignore')}),/Keep at least/);
});
test('a perfect target copy is flagged even in a small dataset',()=>{
 const d=parse('x,y\nA,A\nB,B\nA,A');
 const r=audit(d,config(['input','input']));
 assert.ok(r.columns[0].flags.includes('Exact target copy'));
 assert.equal(r.duplicate_rows,1);assert.ok(r.score_skip_reason);
});
test('grouping pauses row-based cross-validation and keeps group out of features',()=>{
 const r=audit(sample,{...cfg,roles:['id','input','input','group','future','input']});
 assert.equal(r.group,'project_count');
 assert.equal(r.columns[4].score,null);
 assert.deepEqual(r.inputs,['cgpa','mock_interview']);
 assert.throws(()=>audit(sample,{...cfg,roles:['id','group','group','input','input','input']}),/only one/);
});
test('unseen categories cannot memorize individual labels',()=>{
 const d=parse('name,target\n'+Array.from({length:40},(_,i)=>'k'+i+','+i%2).join('\n'));
 const r=audit(d,config(['input','input']));
 assert.equal(r.columns[0].score,0.5);
 assert.ok(r.columns[0].flags.includes('Possible identifier'));
});
test('threshold and categorical models recover strong binary rules',()=>{
 const d=parse('number,text,target\n'+Array.from({length:60},(_,i)=>[i%2?120:15,i%2?'red':'green',i%2].join(',')).join('\n'));
 const r=audit(d,config(['input','input','input'],2));
 assert.equal(r.columns[0].score,1); assert.equal(r.columns[1].score,1);
});
test('undersized multiclass datasets still get a schema report',()=>{
 const d=parse('a,b\n1,A\n2,B\n3,C\n4,A');
 assert.match(audit(d,config(['input','input'])).score_skip_reason,/five examples/);
});
