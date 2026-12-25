/* Shared by the browser and the Node test suite. No network or disk access. */
const Intake = (() => {
  const LIMIT = 5 * 1024 * 1024;
  const numeric = v => /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v) && Number.isFinite(Number(v));
  function parse(text) {
    text = text.replace(/^\uFEFF/,'');
    if (text.includes('\0')) throw Error('Save this file as UTF-8 CSV. Binary files cannot be read.');
    if (text.length > LIMIT) throw Error('Choose a CSV up to 5 MiB.');
    const records = [];
    let line = [], value = '', quoted = false, ended = false, cells = 0;
    const fail = msg => { throw Error('Record '+(records.length+1)+' — '+msg); };
    function field() {
      if (value.length > 8192) fail('one value exceeds 8,192 characters.');
      line.push(value.trim());
      if (line.length > 100) fail('choose at most 100 columns.');
      value = ''; ended = false;
    }
    function finish() {
      if (!line.length && !value.trim() && !ended) { value=''; return; }
      field();
      if (records.length && records[0].length !== line.length)
        fail('expected '+records[0].length+' fields but found '+line.length+'. Check commas or quoted values.');
      cells += line.length;
      if (cells>500000 || records.length>20000) fail('use a smaller sample, up to 20,000 rows and 500,000 cells including headers.');
      records.push(line); line = [];
    }
    for (let i=0; i<text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c !== '"') value += c;
        else if (text[i+1] === '"') {value += '"'; i++;}
        else {quoted = false; ended = true;}
      } else if (c === ',') field();
      else if (c === '\r' || c === '\n') {
        finish();
        if (c === '\r' && text[i+1] === '\n') i++;
      } else if (ended) {
        if (!/\s/.test(c)) fail('unexpected text after a closing quote.');
      } else if (c === '"') {
        if (value.trim()) fail('unexpected quote. Enclose the whole field in quotes.');
        value = ''; quoted = true;
      } else value += c;
    }
    if (quoted) fail('a quoted value has no closing quote.');
    finish();
    const names = records.shift();
    if (!names || !records.length) throw Error('Include a header and at least one data row.');
    if (names.length<2) throw Error('Use a comma-separated file with at least two columns.');
    if (names.some(n=>!n || n.length>128 || /[\r\n]/.test(n))) throw Error('Give every column a single-line name of 1–128 characters.');
    if (new Set(names.map(s=>s.toLowerCase())).size !== names.length) throw Error('Two column names match. Rename one before importing.');
    const columns = names.map((name,i)=>{
      const values = records.map(r=>r[i]).filter(Boolean);
      const unique = new Set(values).size;
      const type = !unique ? 'Empty' : values.every(numeric) ? 'Number' : 'Text';
      const id = /(^|[_. -])(id|uuid|guid|index|roll[ _-]?(no|number)|email[ _-]?address)$/i.test(name)
        || /[a-z]Id$/.test(name) || /^(student|user|employee|customer)id$/i.test(name)
        || (type==='Text' && unique===records.length && records.length>=10)
        || (type==='Number' && unique===records.length && values.length>=10 &&
            values.every((v,j)=>Number.isInteger(+v) && +v===+values[0]+j));
      return {name,type,unique,missing:records.length-values.length,id};
    });
    return {records,columns};
  }

  function counts(values) {
    const m = new Map();
    for (const x of values) m.set(x,(m.get(x)||0)+1);
    return [...m].sort((a,b)=>b[1]-a[1]);
  }
  function duplicateCount(records, indices) {
    const keys = new Set(records.map(r=>JSON.stringify(indices.map(j=>r[j]))));
    return records.length-keys.size;
  }
  function validate(data, config) {
    const {columns,records}=data, {roles,target,moment}=config;
    const errors=[];
    if (!columns[target]) errors.push('Choose the column you want to predict.');
    else {
      const y=columns[target];
      if (y.missing) errors.push('The target has '+y.missing+' blank cells. Fill or remove these rows first.');
      if (y.unique<2 || y.unique>30) errors.push('Choose a classification target with 2 to 30 different labels.');
      if (y.unique===records.length && records.length>2) errors.push('Every target value is different. Choose a repeating class label.');
    }
    if (!moment.trim()) errors.push('Describe when the prediction must be made.');
    const features=roles.flatMap((role,i)=>i!==target && role==='input'?[i]:[]);
    if (!features.some(i=>columns[i].unique>1)) errors.push('Keep at least one input with two or more different values.');
    const groups=roles.flatMap((role,i)=>i!==target && role==='group'?[i]:[]);
    if (groups.length>1) errors.push('Choose only one grouping column.');
    if (groups.some(i=>columns[i].missing || columns[i].unique<2)) errors.push('A grouping column needs at least two groups and no blanks.');
    return errors;
  }

  // Place each class into seeded, shuffled folds. These are exploratory diagnostics.
  function folds(y) {
    let seed=73;
    const out = Array(y.length);
    for (const label of [...new Set(y)].sort((a,b)=>a-b)) {
      const ids=y.flatMap((v,i)=>v===label?[i]:[]);
      for (let i=ids.length-1;i>0;--i) {
        seed=(Math.imul(1664525,seed)+1013904223)>>>0;
        const j=Math.floor(seed/4294967296*(i+1));
        [ids[i],ids[j]]=[ids[j],ids[i]];
      }
      ids.forEach((id,i)=>out[id]=i%5);
    }
    return out;
  }

  // Train a one-feature rule. Weights give each class equal importance.
  function train(trainRows, numericType) {
    const total=[0,0], groups=new Map();
    for (const [v,y] of trainRows) {
      const key=numericType && v!=='' ? +v : v;
      if (!groups.has(key)) groups.set(key,[0,0]);
      groups.get(key)[y]++; total[y]++;
    }
    const classify=pair=>pair && pair[1]*total[0]>pair[0]*total[1]?1:0;
    if (!numericType) return v=>classify(groups.get(v));
    const empty=groups.get('') || [0,0];
    groups.delete('');
    const left=[0,0],right=total.map((n,k)=>n-empty[k]);
    const score=a=>Math.max(a[0]*total[1], a[1]*total[0]);
    let best=-1, cut=-Infinity, lo=0,hi=classify(right);
    for (const [v,c] of [...groups].sort((a,b)=>a[0]-b[0])) {
      left[0]+=c[0]; left[1]+=c[1]; right[0]-=c[0]; right[1]-=c[1];
      const quality=score(left)+score(right);
      if (quality>best) {best=quality;cut=v;lo=classify(left);hi=classify(right);}
    }
    return v=>v===''?classify(empty):+v<=cut?lo:hi;
  }
  function balancedAccuracy(values,y,fold,numericType) {
    const n=[0,0],hits=[0,0];
    for(let f=0;f<5;f++) {
      const fit=[];
      for(let i=0;i<y.length;i++) if(fold[i]!==f)fit.push([values[i],y[i]]);
      const predict=train(fit,numericType);
      for(let i=0;i<y.length;i++) if(fold[i]===f) {
        n[y[i]]++;
        if(predict(values[i])===y[i]) hits[y[i]]++;
      }
    }
    return (hits[0]/n[0]+hits[1]/n[1])/2;
  }

  // For more than two labels, fit a univariate nearest mean for numerical
  // inputs or compare class-conditional frequencies for categorical ones.
  function multiScore(v,y,fold,size){
    const total=Array(size).fill(0),hits=Array(size).fill(0);
    for(let f=0;f<5;f++){
      const n=total.map(()=>0),means=total.map(()=>0),pop=total.map(()=>0),lookup=new Map();
      let quantitative=true,scale=1;
      for(let i=0;i<v.length;i++)if(fold[i]!==f && v[i]!==''){
        if(!numeric(v[i])){quantitative=false;break;}
        scale=Math.max(scale,Math.abs(Number(v[i])));
      }
      for(let i=0;i<v.length;i++)if(fold[i]!==f){
        const c=y[i];n[c]++;
        if(quantitative && v[i]!==''){means[c]+=Number(v[i])/scale;pop[c]++;}
        else{
          if(!lookup.has(v[i]))lookup.set(v[i],new Map());
          const m=lookup.get(v[i]);m.set(c,(m.get(c)||0)+1);
        }
      }
      for(let i=0;i<v.length;i++)if(fold[i]===f){
        const x=v[i],freq=lookup.get(x);
        let best=-Infinity,guess=0;
        for(let c=0;c<size;c++){
          const score=quantitative && numeric(x)?
            (pop[c]?-Math.abs(Number(x)/scale-means[c]/pop[c]):-Infinity):
            (freq?.get(c)||0)/n[c];
          if(score>best){guess=c;best=score;}
        }
        total[y[i]]++;hits[y[i]]+=+(guess===y[i]);
      }
    }
    return hits.reduce((sum,h,c)=>sum+h/total[c],0)/size;
  }

  function audit(data,cfg,options={}) {
    const errors=validate(data,cfg);
    if (errors.length) throw Error(errors.join(' '));
    const {records,columns}=data, {target,moment,roles}=cfg;
    const role= i=>i===target?'target':roles[i];
    const labels=records.map(r=>r[target]);
    const training=options.training??records.map((_,i)=>i);
    const fitLabels=training.map(i=>labels[i]);
    const balance=counts(fitLabels);
    const group=columns.findIndex((c,i)=>role(i)==='group');
    let skip='';
    if(group!==-1 || options.grouped)skip='Linked rows are kept together. The individual row-based screen is paused to respect this split.';
    else if(balance.length<2 || balance.length!==new Set(labels).size)skip='Training data must contain every class.';
    else if(balance.some(row=>row[1]<5))skip='Each class needs at least five examples for five-fold scoring.';
    const y=balance.length===2?fitLabels.map(v=>Number(v===balance[0][0])):fitLabels.map(v=>balance.findIndex(b=>b[0]===v));
    const fold=skip?[]:folds(y);
    const profiles=columns.map((c,i)=>{
      const a={name:c.name,role:role(i),type:c.type,missing:c.missing,distinct:c.unique,score:null,flags:[]};
      if (!['input','future','probe'].includes(a.role))return a;
      const values=records.map(r=>r[i]);
      if(a.role==='future')a.flags.push('Available too late');
      if (values.every((v,k)=>v===labels[k])) a.flags.push('Exact target copy');
      if(c.id)a.flags.push('Possible identifier');
      if(c.unique<=1)a.flags.push('No variation');
      if(c.missing)a.flags.push('Blank values');
      if(!skip && c.unique>1) {
        const subset=training.map(k=>values[k]);
        a.score=balance.length===2?balancedAccuracy(subset,y,fold,subset.every(v=>!v || numeric(v))):
          multiScore(subset,y,fold,balance.length);
        if(a.score>=0.9 && !a.flags.includes('Exact target copy'))a.flags.push('Strong signal');
      }
      return a;
    });
    const inputs=profiles.flatMap((p,i)=>p.role==='input'?[i]:[]);
    return {version:1,rows:records.length,target:columns[target].name,prediction_time:moment.trim(),
      group:group<0?null:columns[group].name, class_counts_descending:counts(labels).map(b=>b[1]),
      duplicate_rows:duplicateCount(records,columns.map((_,i)=>i)),
      repeated_inputs:duplicateCount(records,inputs),inputs:inputs.map(i=>columns[i].name),
      screen_rows:training.length,metric:'Exploratory five-fold balanced accuracy per feature',score_skip_reason:skip,columns:profiles};
  }
  return {parse, validate, counts, audit, numeric, LIMIT};
})();
if(typeof module!=='undefined' && module.exports)module.exports=Intake;
