/* Deterministic, in-browser holdouts and paired fits. Row numbers are zero based internally. */
const Reality = (() => {
  const core = typeof module==='undefined' ? Intake : require('./analysis.js');
  const lab=typeof module==='undefined'?Lab:require('./lab.js');
  const SEED=42;
  const range=n=>Array.from({length:n},(_,i)=>i);
  function random(seed=SEED){
    return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  }
  function shuffle(items,rand){
    for(let i=items.length-1;i>0;i--){
      const j=Math.floor(rand()*(i+1));
      [items[i],items[j]]=[items[j],items[i]];
    }
    return items;
  }
  function buckets(keys){
    const by=new Map();
    keys.forEach((k,i)=>{if(!by.has(k))by.set(k,[]);by.get(k).push(i);});
    return [...by.values()];
  }
  function randomSplit(labels){
    const rand=random(), train=[],test=[];
    for(const ids of buckets(labels)){
      shuffle(ids,rand);
      const size=ids.length<2?0:Math.max(1,Math.round(ids.length*.2));
      test.push(...ids.slice(0,size));train.push(...ids.slice(size));
    }
    return {train,test};
  }

  // Union both constraints transitively. A repeated input may connect two groups.
  function components(n,constraints){
    const parent=range(n);
    function root(i){
      while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i];}
      return i;
    }
    for(const keys of constraints){
      const seen=new Map();
      keys.forEach((k,i)=>{
        if(seen.has(k))parent[root(i)]=root(seen.get(k));
        else seen.set(k,i);
      });
    }
    return parent.map(root);
  }
  // Balance class counts and size, never break a component to hit a ratio.
  function groupSplit(labels,keys){
    const units=buckets(keys);
    if(units.length<2)return null;
    const n=labels.length, classId=new Map([...new Set(labels)].map((v,i)=>[v,i]));
    const y=labels.map(v=>classId.get(v)), totals=Array(classId.size).fill(0);
    y.forEach(k=>totals[k]++);
    const rand=random(),indices=range(units.length);
    let best=Infinity,chosen=null;
    for(let trial=0;trial<40;trial++){
      shuffle(indices,rand);
      let size=0;
      const counts=totals.map(()=>0);
      for(let k=0;k<indices.length-1;k++){
        const block=units[indices[k]];
        for(const i of block)counts[y[i]]++;
        size+=block.length;
        let cost=Math.abs(size/n-.2);
        for(let c=0;c<totals.length;c++){
          cost+=Math.abs(counts[c]/totals[c]-.2)/totals.length;
          if(!counts[c] || counts[c]===totals[c])cost+=5;
        }
        if(cost<best){best=cost;chosen=indices.slice(0,k+1);}
        if(cost<1e-10)break;
      }
      if(best<1e-10)break;
    }
    const test=chosen.flatMap(k=>units[k]),used=new Set(test);
    return {train:range(n).filter(i=>!used.has(i)),test};
  }

  function overlap(split,keys){
    const first=new Map(),common=new Set(),examples=[];
    let affected=0;
    for(const i of split.train)if(!first.has(keys[i]))first.set(keys[i],i);
    for(const i of split.test){
      const k=keys[i];
      if(!first.has(k))continue;
      affected++;common.add(k);
      if(examples.length<5)examples.push([first.get(k)+1,i+1]);
    }
    return {test_rows:affected,distinct:common.size,examples};
  }
  function plan(data,cfg){
    const {records,columns}=data;
    const {roles,target}=cfg;
    const select=role=>roles.flatMap((v,i)=>i!==target && v===role?[i]:[]);
    const keep=select('input'),removed=[...select('future'),...select('probe')].sort((a,b)=>a-b);
    const group=select('group')[0];
    const labels=records.map(r=>r[target]);
    const vectors=indices=>records.map(r=>JSON.stringify(indices.map(i=>r[i])));
    const inputs=vectors(keep),full=records.map(r=>JSON.stringify(r));
    const groups=group===undefined?null:records.map(r=>r[group]);
    const constraints=[];
    if(groups)constraints.push(groups);
    if(cfg.protect)constraints.push(inputs);
    const keys=constraints.length ? components(records.length,constraints):null;
    const naive=randomSplit(labels);
    const split=keys?groupSplit(labels,keys):naive;
    const describe=s=>s&&({
      train:s.train.length,test:s.test.length,
      same_inputs:overlap(s,inputs),exact_rows:overlap(s,full),
      shared_groups:groups?overlap(s,groups):null
    });
    const summary={seed:SEED,group_column:groups?columns[group].name:null,protect_inputs:!!cfg.protect,
      rule:[groups?'Whole groups':'',cfg.protect?'Matching inputs':''].filter(Boolean).join(' + ')||'Stratified rows',
      ordinary:describe(naive),selected:describe(split)};
    const classes=[...new Set(labels)];
    let reason='';
    if(!split) reason='The selected rules connect all rows. No separate test set is possible. Review your grouping column or input-matching rule.';
    else {
      const count=ids=>classes.map(c=>ids.filter(i=>labels[i]===c).length);
      summary.train_classes=count(split.train);summary.test_classes=count(split.test);
      if(Math.min(...summary.train_classes)<2||Math.min(...summary.test_classes)<1)
        reason='This split needs at least two training records and one test record from each class. Add examples or review the grouping rule.';
    }
    return {keep,removed,labels,classes,split,summary,reason,keys};
  }

  // Standardise numeric fields using training means/scales. Missing values get
  // a separate indicator. One-hot vocabulary and type decisions use train only.
  function encode(records,indices,train){
    const n=records.length, parts=[];
    let width=1;
    for(const j of indices){
      const values=train.map(i=>records[i][j]).filter(v=>v!=='');
      if(!values.length)continue;
      if(values.every(core.numeric)){
        let max=1,low=Infinity,high=-Infinity;
        for(const v of values){max=Math.max(max,Math.abs(Number(v)));low=Math.min(low,+v);high=Math.max(high,+v);}
        const mu=values.reduce((s,v)=>s+Number(v)/max,0)/values.length;
        const sd=Math.sqrt(values.reduce((s,v)=>s+(Number(v)/max-mu)**2,0)/values.length);
        if(sd>0){
          const params={max,mu,sd,low,high};
          const x=Float64Array.from(records,r=>lab.number(r[j],params));
          parts.push({column:j,x,idx:width++,...params});
        }
        if(values.length!==train.length)parts.push({column:j,indicator:true,x:Uint8Array.from(records,r=>+!core.numeric(r[j])),idx:width++});
      }else{
        const dictionary=new Map();
        for(const i of train)if(!dictionary.has(records[i][j]))dictionary.set(records[i][j],width++);
        const codes=new Int32Array(n);
        for(let i=0;i<n;i++)codes[i]=dictionary.get(records[i][j])??-1;
        parts.push({column:j,codes,dictionary});
      }
    }
    return {width,parts};
  }

  // L2-regularised logistic regression. Fixed steps use the training design's
  // trace as a bound on the loss gradient's Lipschitz constant.
  function fit(records,indices,y,split,explain=null){
    const {train,test}=split;
    const {width,parts}=encode(records,indices,train);
    let w=new Float64Array(width);
    const g=new Float64Array(width),z=new Float64Array(records.length);
    const lambda=.01;
    let trace=1;
    for(const p of parts){
      let norm=0;
      for(const i of train)norm+=p.x?p.x[i]**2:1;
      trace+=norm/train.length;
    }
    const step=1/(.25*trace+lambda);
    function forward(ids){
      for (const i of ids)z[i]=w[0];
      for(const {x,idx,codes} of parts){
        if(x){const b=w[idx];for(const i of ids)z[i]+=x[i]*b;}
        else for(const i of ids)if(codes[i]>=0)z[i]+=w[codes[i]];
      }
    }
    let previous=w.slice();
    for(let t=0;t<100;t++){
      forward(train);
      g.fill(0);
      for(const i of train){z[i]=1/(1+Math.exp(-z[i]))-y[i];g[0]+=z[i];}
      for(const {x,idx,codes} of parts){
        if(x){let sum=0;for(const i of train)sum+=x[i]*z[i];g[idx]=sum;}
        else for(const i of train)g[codes[i]]+=z[i];
      }
      for(let j=0;j<width;j++){
        const next=w[j]-step*(g[j]/train.length+(j?lambda*w[j]:0));
        w[j]=next+(t/(t+3))*(next-previous[j]);previous[j]=next;
      }
    }
    w=previous;forward(test);
    if(explain){
      // Centre each encoded term on its training mean. Combine a feature's
      // missing indicator and its numeric effect into the same contribution.
      const byColumn=new Map(indices.map(j=>[j,new Float64Array(test.length)]));
      explain.weights=[w];explain.parts=lab.compact(parts);
      explain.base=w[0];
      for(const {column,x,idx,codes} of parts){
        const term=i=>x?x[i]*w[idx]:codes[i]<0?0:w[codes[i]];
        const mean=train.reduce((sum,i)=>sum+term(i),0)/train.length;
        explain.base+=mean;
        const scores=byColumn.get(column);
        test.forEach((i,k)=>{scores[k]+=term(i)-mean;});
      }
      explain.terms=Array.from(byColumn,([column,values])=>({column,values,
        meanAbs:values.reduce((sum,v)=>sum+Math.abs(v),0)/test.length}));
      explain.scores=Float64Array.from(test,i=>z[i]);
    }
    return test.map(i=>Number(z[i]>=0));
  }
  function metrics(actual,predicted){
    const n=1+Math.max(...actual,...predicted),support=new Uint32Array(n),guesses=new Uint32Array(n),tp=new Uint32Array(n);
    let correct=0;
    for(let i=0;i<actual.length;i++){
      support[actual[i]]++;guesses[predicted[i]]++;
      if(actual[i]===predicted[i]){correct++;tp[actual[i]]++;}
    }
    let balanced=0,f1=0;
    for(let i=0;i<n;i++){
      balanced+=support[i]?tp[i]/support[i]:0;
      f1+=support[i]+guesses[i]?2*tp[i]/(support[i]+guesses[i]):0;
    }
    return {correct,accuracy:correct/actual.length,balanced_accuracy:balanced/n,macro_f1:f1/n};
  }
  function compare(data,p){
    if(p.reason)return {summary:{reason:p.reason},predictions:[]};
    const {split,keep,removed,classes,labels}=p;
    const y=labels.map(v=>classes.indexOf(v));
    const explanation={classes,test:split.test,records:data.records,after:{},before:removed.length?{}:null};
    function estimate(columns,result){
      result.columns=columns;
      return classes.length===2?fit(data.records,columns,y,split,result):
        lab.centroids(encode(data.records,columns,split.train),y,split,classes.length,result);
    }
    const retained=estimate(keep,explanation.after);
    const all=removed.length?estimate([...keep,...removed],explanation.before):retained;
    const actual=split.test.map(i=>y[i]);
    const predictions=split.test.map((k,i)=>({row:k+1,actual:labels[k],before:classes[all[i]],after:classes[retained[i]]}));
    const before=metrics(actual,all),after=metrics(actual,retained);
    return {summary:{model:classes.length===2?'Logistic regression':'Nearest centroid',removed:removed.map(i=>data.columns[i].name),
      before:removed.length?before:null,after,changed:all.filter((v,i)=>v!==retained[i]).length,
      difference_pp:removed.length?100*(before.accuracy-after.accuracy):null},predictions,explanation};
  }
  function check(data,cfg){
    const errors=core.validate(data,cfg);
    if(errors.length)throw Error(errors.join(' '));
    const p=plan(data,cfg);
    const report=core.audit(data,cfg,{training:p.split?.train??[],grouped:!!p.keys});
    report.version=4;
    report.split=p.summary;
    const model=compare(data,p);
    report.comparison=model.summary;
    if(model.explanation && p.classes.length===2){
      const aggregate=fit=>fit?fit.terms.map(t=>({
        column:data.columns[t.column].name,mean_absolute_log_odds:t.meanAbs
      })).sort((a,b)=>b.mean_absolute_log_odds-a.mean_absolute_log_odds):null;
      report.influence={reference:'Mean score on the training set',
        before:aggregate(model.explanation.before),after:aggregate(model.explanation.after)};
    }
    return {report,predictions:model.predictions,explanation:model.explanation};
  }
  return {check,plan,components,compare,metrics,encode,fit};
})();
if(typeof module!=='undefined' && module.exports)module.exports=Reality;
