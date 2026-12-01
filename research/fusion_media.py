"""Fuse independently generated, source-audited detector scores."""
import argparse
import csv
import json
from pathlib import Path
from itertools import combinations
import numpy as np
from compare_media import compare
from benchmark_onnx import read_split, read_source_ids, split_fingerprints
from evaluate_media import clip_keys

DETECTORS=("xception","frequency","temporal")
def key(r): return tuple(r[k] for k in ("dataset","compression","clip_id"))

def load(manifest, scores):
    rows=read_split(manifest)
    expected={key(r):r for r,_ in rows}
    columns=[]
    for path in scores:
        values={}
        with path.open(newline="",encoding="utf-8-sig") as f:
            for r in csv.DictReader(f):
                k=key(r)
                if k in values or k not in expected or r["label"]!=expected[k]["label"]:
                    raise ValueError("Unmatched or duplicate score")
                s=float(r["score"])
                if not np.isfinite(s) or not 0<=s<=1:
                    raise ValueError("Invalid score")
                values[k]=s
        if values.keys()!=expected.keys():
            raise ValueError("Missing detector scores; no silent imputation")
        columns.append([values[key(r)] for r,_ in rows])
    return [r for r,_ in rows],np.asarray(columns).T

def weighted(x,weights):
    w=np.asarray(weights,dtype=float)
    if w.shape!=(x.shape[1],) or not np.isfinite(w).all() or (w<0).any() or w.sum()<=0:
        raise ValueError("Invalid weights")
    return x@(w/w.sum())

def benchmark(manifests,score_paths,weights,max_fpr):
    from sklearn.linear_model import LogisticRegression
    splits=[read_split(p) for p in manifests]
    audits=[(read_source_ids(p),split_fingerprints(s),clip_keys(r for r,_ in s)) for p,s in zip(manifests,splits)]
    for a,b in combinations(audits,2):
        if any(x&y for x,y in zip(a,b)):
            raise ValueError("Cross-split leakage")
    loaded=[load(p,s) for p,s in zip(manifests,score_paths)]
    labels=[int(r["label"]=="manipulated") for r in loaded[0][0]]
    def pack(i,v): return [{**r,"score":float(s)} for r,s in zip(loaded[i][0],v)]
    def stack(indices):
        m=LogisticRegression(max_iter=1000,random_state=42)
        m.fit(loaded[0][1][:,indices],labels)
        return [pack(i,m.predict_proba(loaded[i][1][:,indices])[:,1]) for i in (1,2)]
    individual={name:[pack(i,loaded[i][1][:,j]) for i in (1,2)] for j,name in enumerate(DETECTORS)}
    average=[pack(i,weighted(loaded[i][1],weights)) for i in (1,2)]
    full=stack([0,1,2])
    def cmp(a,b): return compare(a[0],b[0],a[1],b[1],max_fpr)
    return {"weighted_vs_individual":{n:cmp(s,average) for n,s in individual.items()},
        "stacked_vs_individual":{n:cmp(s,full) for n,s in individual.items()},
        "stacked_vs_weighted":cmp(average,full),
        "ablation":{n:cmp(stack([k for k in range(3) if k!=j]),full) for j,n in enumerate(DETECTORS)},
        "test_disagreement":{"mean_range":float(np.ptp(loaded[2][1],axis=1).mean()),
        "fraction_range_ge_half":float((np.ptp(loaded[2][1],axis=1)>=.5).mean())},
        "protocol":{"weights":list(weights),"detectors":DETECTORS,"stack_fit":"independent meta-training scores required"}}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for n in ("meta","calibration","test"):
        p.add_argument("--"+n,type=Path,required=True)
        p.add_argument("--"+n+"-scores",type=Path,nargs=3,required=True)
    p.add_argument("--weights",type=float,nargs=3,default=[1,1,1])
    p.add_argument("--max-fpr",type=float,default=.05)
    p.add_argument("--confirm-independent-scores",action="store_true")
    a=p.parse_args()
    if not a.confirm_independent_scores or not 0<=a.max_fpr<=1:
        p.error("Confirm independently generated scores and valid FPR")
    try:
        print(json.dumps(benchmark([a.meta,a.calibration,a.test],[a.meta_scores,a.calibration_scores,a.test_scores],a.weights,a.max_fpr),indent=2,allow_nan=False))
    except (ValueError,OSError,KeyError) as e:
        p.error(str(e))

if __name__=="__main__":
    main()
