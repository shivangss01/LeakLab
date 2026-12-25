// Everything here runs in the current tab. Fitted parameters never enter the report.
const Lab=(()=>{
  const core=typeof module==='undefined'?Intake:require('./analysis.js');
  const number=(v,p)=>!core.numeric(v)?0:Math.max(-8,Math.min(8,(Number(v)/p.max-p.mu)/p.sd));
  const code=(p,v)=>p.dictionary?.get(v)??-1;
  function effect(fit,column,value,k=0){
    const w=fit.weights[k];
    let delta=0;
    for (const p of fit.parts) {
      if(p.column!==column)continue;
      if(p.dictionary){
        const idx=code(p,value);
        if(idx>=0)delta+=w[idx];
      }else delta+=w[p.idx]*(p.indicator?Number(!core.numeric(value)):number(value,p));
    }
    return delta;
  }
  function compact(parts){
    return parts.map(({codes,x,...params})=>params);
  }
  function winner(scores){
    let top=0;
    for(let c=1;c<scores.length;c++)if(scores[c]>scores[top])top=c;
    return top;
  }
  const probs=scores=>{
    const top=Math.max(...scores),exp=scores.map(v=>Math.exp(v-top)),z=exp.reduce((a,b)=>a+b,0);
    return exp.map(v=>v/z);
  };

  // A nearest-centroid classifier in standardised numeric / one-hot space.
  // Maximising x·mu - ||mu||²/2 is equivalent to minimising squared distance.
  function centroids(encoded,y,split,nClasses,out){
    const {width,parts}=encoded,{train,test}=split;
    const weights=Array.from({length:nClasses},()=>new Float64Array(width));
    const counts=new Uint32Array(nClasses);
    for(const i of train)counts[y[i]]++;
    for(const p of parts){
      for(const i of train) {
        const w=weights[y[i]];
        if(p.x)w[p.idx]+=p.x[i];else w[p.codes[i]]++;
      }
    }
    const scores=[];
    weights.forEach((w,c)=>{
      let norm=0;
      for(let j=1;j<width;j++){
        w[j]/=counts[c];norm+=w[j]*w[j];
      }
      w[0]=-norm/2;
      const values=new Float64Array(test.length).fill(w[0]);
      for(const p of parts) {
        for(let k=0;k<test.length;k++){
          const i=test[k];
          if(p.x)values[k]+=p.x[i]*w[p.idx];
          else if(p.codes[i]>=0)values[k]+=w[p.codes[i]];
        }
      }
      scores.push(values);
    });
    Object.assign(out,{weights,parts:compact(parts),multi:true,classScores:scores});
    return test.map((_,k)=>winner(scores.map(ar=>ar[k])));
  }

  function multiExplain(ex,k,stage){
    const model=ex[stage],ref=ex.before||ex.after;
    if(!model||!Number.isInteger(k)||k<0||k>=ex.test.length)return null;
    const baseScores=ref.classScores.map(s=>s[k]);
    const focus=winner(baseScores);
    const otherTop=winner(ex.after.classScores.map(s=>s[k]));
    const other=otherTop!==focus?otherTop:winner(baseScores.map((v,i)=>i===focus?-Infinity:v));
    const scores=model.classScores.map(s=>s[k]);
    const base=model.weights[focus][0]-model.weights[other][0];
    const terms=model.columns.map(column=>{
      const v=ex.records[ex.test[k]][column];
      return {column,weight:effect(model,column,v,focus)-effect(model,column,v,other)};
    }).sort((a,b)=>Math.abs(b.weight)-Math.abs(a.weight));
    return {multi:true,focus:ex.classes[focus],other:ex.classes[other],base,
      score:scores[focus]-scores[other],probability:probs(scores)[focus],
      prediction:ex.classes[winner(scores)],terms};
  }

  function scenario(ex,k,stage,column,raw){
    const model=ex?.[stage];
    if(!model||!model.columns.includes(column)||!Number.isInteger(k)||k<0||k>=ex.test.length)
      throw Error('Select an input used by this model and a valid test row.');
    const value=String(raw).trim(),original=ex.records[ex.test[k]][column];
    const parts=model.parts.filter(p=>p.column===column);
    const category=parts.find(p=>p.dictionary);
    if(!parts.length)throw Error('This column has no fitted variation. Choose a different one.');
    if(!category && value!=='' && !core.numeric(value))throw Error('Enter a finite number or leave the field blank.');
    const shift=c=>effect(model,column,value,c)-effect(model,column,original,c);
    const prior=model.multi?model.classScores.map(s=>s[k]):[0,model.scores[k]];
    const next=model.multi?prior.map((v,c)=>v+shift(c)):[0,prior[1]+shift(0)];
    const prediction=s=>ex.classes[model.multi?winner(s):Number(s[1]>=0)];
    const messages=[];
    if(category && !category.dictionary.has(value))messages.push('Unseen category. Its one-hot contribution is zero.');
    if(!category && value==='')messages.push('A blank uses the training mean and the fitted missing-value indicator, if present.');
    const num=parts.find(p=>p.sd);
    if(num && value!=='' && (Number(value)<num.low||Number(value)>num.high))messages.push('Outside the training range. Treat this estimate cautiously.');
    if(num && value!=='' && Math.abs((Number(value)/num.max-num.mu)/num.sd)>8)messages.push('The standardised value was clipped to eight standard deviations.');
    return {from:prediction(prior),to:prediction(next),before:probs(prior),after:probs(next),messages};
  }
  function performance(predictions,classes,stage){
    const ids=new Map(classes.map((v,i)=>[v,i]));
    const matrix=classes.map(()=>classes.map(()=>0));
    let correct=0;
    for(const row of predictions){
      const actual=ids.get(row.actual),predicted=ids.get(row[stage]);
      matrix[actual][predicted]++;correct+=Number(actual===predicted);
    }
    const perClass=matrix.map((line,i)=>{
      const support=line.reduce((a,b)=>a+b,0),predicted=matrix.reduce((a,row)=>a+row[i],0),tp=line[i];
      return {support,predicted,tp,recall:support?tp/support:null,precision:predicted?tp/predicted:null,
        f1:support+predicted?2*tp/(support+predicted):null};
    });
    return {correct,accuracy:predictions.length?correct/predictions.length:null,perClass,matrix};
  }
  function slices(data,outcome,column,min=5){
    const c=outcome.report.columns[column];
    if(!c||['target','id','future','probe'].includes(c.role)||c.distinct<2||c.distinct>20)
      throw Error('Choose a non-target comparison column with 2–20 groups.');
    const groups=new Map();
    for(const p of outcome.predictions){
      const label=data.records[p.row-1][column];
      if(!groups.has(label))groups.set(label,[]);
      groups.get(label).push(p);
    }
    const results=[];
    let suppressed=0;
    for(const [value,rows] of groups){
      if(rows.length<min){suppressed++;continue;}
      const calc=stage=>performance(rows,outcome.explanation.classes,stage);
      results.push({value,count:rows.length,before:outcome.report.comparison.before?calc('before'):null,after:calc('after')});
    }
    results.sort((a,b)=>b.count-a.count);
    const rates=results.map(x=>x.after.accuracy);
    return {groups:results,suppressed,gap:rates.length>=2?Math.max(...rates)-Math.min(...rates):null};
  }
  return {number,compact,centroids,multiExplain,scenario,performance,slices};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Lab;
