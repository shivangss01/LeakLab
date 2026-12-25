/* Evidence-based coaching. All statements are selected from measured facts
   and explicit column roles. No field name is treated as proof of timing. */
const Mentor=(()=>{
  const percent=x=>(100*x).toFixed(1)+'%';
  const modeled=c=>['input','future','probe'].includes(c.role);
  const has=(c,flag)=>c.flags.includes(flag);
  function priority(c){
    return (has(c,'Exact target copy')?100:0)+(c.role==='future'?60:0)+
      (c.role==='probe'?35:0)+(has(c,'Strong signal')?30:0)+(has(c,'Possible identifier')?20:0)+
      (has(c,'No variation')?10:0)+(c.missing?5:0)+(c.score??0);
  }
  function order(r){
    return r.columns.map((c,i)=>({c,i})).filter(({c})=>modeled(c))
      .sort((a,b)=>priority(b.c)-priority(a.c)).map(o=>o.i);
  }
  function advice(r,i){
    const c=r.columns[i], name='“'+c.name+'”', target='“'+r.target+'”';
    const evidence=[];
    const before=c.role==='input'?'after':'before';
    const term=r.influence?.[before]?.find(t=>t.column===c.name);
    if (c.score!=null) evidence.push(name+' alone scored '+percent(c.score)+
      ' balanced accuracy across five folds of the training data.');
    if(c.missing)evidence.push(c.missing+' of '+r.rows+' values are blank.');
    let title,why,action;
    if(has(c,'Exact target copy')){
      title='This column repeats the answer';
      why='Every value in '+name+' matches '+target+' in the '+r.rows+' rows checked. A model could use it as an answer key.';
      action='Trace both columns back to their source. Leave the duplicate out of training unless you can verify an independent measurement available in advance.';
    }else if(c.role==='future'){
      title='This clue arrives too late';
      why='The prediction point is “'+r.prediction_time+'”. You marked '+name+' as arriving later. A model making this decision on time would never have that value.';
      action='Keep it out of the final inputs. If you need the same information, use a version recorded by the prediction time.';
    }else if(has(c,'No variation')){
      title='There is little to learn here';
      why=name+' has fewer than two different nonblank values. Only the pattern of missing values could distinguish records.';
      action='Check whether the export lost data. Ignore the column if it carries no useful information.';
    }else if(has(c,'Possible identifier')){
      title='Check whether this identifies a person';
      why=name+' resembles an identifier. If the same person appears on both sides of a split, a model may recognise them instead of learning a general pattern.';
      action='Choose Group for repeated people, or ID for a unique record key. Neither role is used to predict the answer.';
    }else if(has(c,'Strong signal')){
      title='Strong evidence needs a timing check';
      why=name+' predicts '+target+' unusually well. That can be legitimate. Check who produced the value and when it first appeared.';
      action='Keep it if the original value was available on time and independent of the outcome. Otherwise mark it Too late.';
    }else if(c.role==='probe'){
      title='Compare the two fits';
      why='You chose to test '+name+'. A score change measures what happened on this split. It cannot tell us when the value became available.';
      action='Check its source and timestamp. If it was available in advance, consider keeping it and verify the result on fresh data.';
    }else if(c.missing){
      title='Missing values can give away the outcome';
      why='A blank in '+name+' can be meaningful if someone fills in the field only after a decision.';
      action='Check the collection process. Use the version of the field that would exist at prediction time, including its blanks.';
    }else{
      title='Check the history of this input';
      why='No automatic warning fired for '+name+'. Several ordinary-looking fields can still reveal the answer together.';
      action='Ask whether this value could be read before the decision, then verify its source. Try removing it to measure the difference.';
    }
    const fitName=c.role!=='input'?'before removal':r.comparison.before?'after removal':'for the selected model';
    if(term){
      const terms=r.influence[before],rank=1+terms.filter(t=>t.mean_absolute_log_odds>term.mean_absolute_log_odds).length;
      if(term.mean_absolute_log_odds<1e-9) evidence.push('This field had no measurable effect on test scores '+fitName+'.');
      else if(terms.length>1) evidence.push('By average impact on test predictions '+fitName+', this field ranked '+rank+' out of '+terms.length+'.');
    }
    const result=r.comparison;
    if(c.role!=='input' && result.before){
      const diff=result.difference_pp;
      const set=result.removed.length===1?'Removing this field':'Removing all '+result.removed.length+' marked fields together';
      evidence.push(set+(Math.abs(diff)<1e-8?' left accuracy unchanged.':
        ' '+(diff>0?'lowered':'raised')+' accuracy by '+Math.abs(diff).toFixed(1)+' percentage points.'));
    }
    if(!evidence.length)evidence.push(name+' has '+c.distinct+' distinct nonblank values in '+r.rows+' rows.');
    return {title,why,action,evidence};
  }
  function feedback(r,choice){
    const c=r.comparison;
    if(!choice||!c.before)return null;
    const d=c.before.correct-c.after.correct;
    const actual=d>0?'lower':d<0?'higher':'same';
    const message=actual==='same'?'Both fits got the same number right.':
      'The second model got '+Math.abs(d)+(d>0?' fewer':' more')+' right out of '+r.split.selected.test+' test rows.';
    return {actual,correct:choice===actual,message};
  }
  function explain(explanation,k,stage){
    const fit=explanation?.[stage];
    if(fit?.multi)return (typeof module==='undefined'?Lab:require('./lab.js')).multiExplain(explanation,k,stage);
    if(!fit||!Number.isInteger(k)||k<0||k>=fit.scores.length)return null;
    const classes=explanation.classes;
    // Prefer 1 for a standard 0/1 outcome independent of CSV record order.
    const direction=classes[0]==='1' && classes[1]==='0'?-1:1;
    const focus=classes[direction===1?1:0], other=classes[direction===1?0:1];
    const score=direction*fit.scores[k];
    return {focus,other,base:direction*fit.base,score,
      probability:1/(1+Math.exp(-score)),prediction:classes[Number(fit.scores[k]>=0)],
      terms:fit.terms.map(t=>({column:t.column,weight:direction*t.values[k]}))
        .sort((a,b)=>Math.abs(b.weight)-Math.abs(a.weight))};
  }
  function lesson(r){
    const a=r.split.ordinary,b=r.split.selected;
    if(r.comparison.reason)return {title:'Model comparison paused',body:r.comparison.reason};
    if(b.same_inputs.test_rows)return {title:'Inspect repeated inputs first',
      body:b.same_inputs.test_rows+' test rows match training inputs. Check the matching row numbers below. If they refer to the same event, keep them together and run the audit again.'};
    if(a.shared_groups?.test_rows && !b.shared_groups.test_rows)return {title:'Grouping prevented overlap',
      body:a.shared_groups.test_rows+' test rows shared a group with training in the random split. Your selected split has zero. The groups may represent different people or events, so the test cases can change.'};
    if(Math.abs(r.comparison.after.accuracy-r.comparison.after.balanced_accuracy)>=.10)
      return {title:'Compare class results',body:'Overall accuracy and balanced accuracy differ by at least 10 percentage points. Review recall for the smaller classes before trusting the overall result.'};
    if(r.comparison.removed.length>1)return {title:'Test one change at a time',body:'Several fields were removed together. The overall difference cannot be assigned to just one. Repeat with only one marked field to isolate its effect.'};
    return null;
  }
  return {order,advice,feedback,explain,lesson};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Mentor;
