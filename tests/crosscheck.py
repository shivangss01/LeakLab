"""Optional independent comparison on three synthetic samples. Requires Node and scikit-learn."""
import csv
import json
from pathlib import Path
import subprocess

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = """
const a=require('./leaklab/intake/analysis'),r=require('./leaklab/intake/reality');
const d=a.parse(require('fs').readFileSync('examples/'+process.argv[1]+'.csv','utf8'));
const cfg={target:5,roles:[process.argv[2],'input','input','input','future','input'],moment:'before'};
const p=r.plan(d,cfg);
console.log(JSON.stringify({split:p.split,pred:r.compare(d,p).predictions}));
"""
for name,role in [('placements','id'),('repeat-students','group')]:
    result=json.loads(subprocess.check_output(
        ['node','-e',SCRIPT,name,role],cwd=ROOT,text=True))
    with (ROOT/'examples'/f'{name}.csv').open(encoding='utf-8',newline='') as source:
        csv_rows=csv.reader(source)
        next(csv_rows)
        x=np.array([r[1:] for r in csv_rows],dtype=float)
    train=result['split']['train']
    test=result['split']['test']
    for key,count in [('before',4),('after',3)]:
        scale=StandardScaler().fit(x[train,:count])
        features=scale.transform(x[:,:count]).clip(-8,8)
        model=LogisticRegression(C=1/(0.01*len(train)),max_iter=1000,tol=1e-10)
        model.fit(features[train],x[train,-1])
        actual=model.predict(features[test])
        expected=np.array([int(p[key]) for p in result['pred']])
        matches=int((expected==actual).sum())
        print(f'{name} {key}   {matches}/{len(test)} agree')
        assert matches==len(test)

# Verify the multiclass implementation against a separate scikit-learn pipeline.
from sklearn.neighbors import NearestCentroid
from sklearn.preprocessing import OneHotEncoder
from sklearn.metrics import accuracy_score, balanced_accuracy_score, f1_score

script = SCRIPT.replace("'future','input'", "'future','input','ignore'").replace(
    'pred:r.compare(d,p).predictions','pred:r.compare(d,p).predictions,stats:r.compare(d,p).summary')
result = json.loads(subprocess.check_output(
    ['node','-e',script,'support','id'],cwd=ROOT,text=True))
with (ROOT/'examples/support.csv').open(encoding='utf-8',newline='') as f:
    rows=np.array(list(csv.reader(f))[1:])
train,test=result['split']['train'],result['split']['test']
for key,categories in [('before',[1,4]),('after',[1])]:
    onehot=OneHotEncoder(handle_unknown='ignore',sparse_output=False).fit(rows[train][:,categories])
    numeric=rows[:,[2,3]].astype(float)
    std=StandardScaler().fit(numeric[train])
    features=np.column_stack((std.transform(numeric).clip(-8,8),onehot.transform(rows[:,categories])))
    model=NearestCentroid().fit(features[train],rows[train,5])
    y=rows[test,5]
    pred=model.predict(features[test])
    match=sum(p==v[key] for p,v in zip(pred,result['pred']))
    print(f'support {key}   {match}/{len(test)} agree')
    assert match==len(test)
    scores=result['stats'][key]
    assert np.isclose(accuracy_score(y,pred),scores['accuracy'])
    assert np.isclose(balanced_accuracy_score(y,pred),scores['balanced_accuracy'])
    assert np.isclose(f1_score(y,pred,average='macro'),scores['macro_f1'])
