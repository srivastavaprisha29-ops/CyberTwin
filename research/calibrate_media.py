"""Fit probability mappings on a dedicated split; select thresholds separately."""
import argparse
import json
from pathlib import Path
from itertools import combinations
import numpy as np
from benchmark_onnx import read_split, read_source_ids, split_fingerprints
from evaluate_media import clip_keys, calibrate
from media_metrics import metrics

def sigmoid(z):
    return np.exp(-np.logaddexp(0,-z))

def fit_maps(scores,labels):
    from sklearn.linear_model import LogisticRegression
    from sklearn.isotonic import IsotonicRegression
    from scipy.optimize import minimize_scalar
    p=np.asarray(scores,dtype=float); y=np.asarray(labels)
    if p.ndim!=1 or p.shape!=y.shape or not np.isfinite(p).all() or not ((p>=0)&(p<=1)).all() or set(y)!={0,1}:
        raise ValueError("Need finite probability scores and both classes")
    def logits(v):
        v=np.clip(v,1e-7,1-1e-7)
        return np.log(v)-np.log1p(-v)
    z=logits(p)
    platt=LogisticRegression(C=1e6,max_iter=1000).fit(z[:,None],y)
    iso=IsotonicRegression(out_of_bounds="clip").fit(p,y)
    def loss(logt):
        a=z/np.exp(logt)
        return np.mean(np.logaddexp(0,a)-y*a)
    opt=minimize_scalar(loss,bounds=(-4,4),method="bounded")
    if not opt.success: raise ValueError("Temperature optimization failed")
    t=float(np.exp(opt.x))
    return {"raw":lambda v:v,"platt":lambda v:platt.predict_proba(logits(v)[:,None])[:,1],
        "isotonic":iso.predict,"temperature":lambda v:sigmoid(logits(v)/t)},t

def reliability(p,y,bins=10):
    p=np.asarray(p); y=np.asarray(y)
    ids=np.minimum(bins-1,(p*bins).astype(int))
    return [{"lower":i/bins,"upper":(i+1)/bins,"count":int((ids==i).sum()),
        "mean_score":float(p[ids==i].mean()) if (ids==i).any() else None,
        "positive_rate":float(y[ids==i].mean()) if (ids==i).any() else None} for i in range(bins)]

def benchmark(manifests,score_files,max_fpr):
    import csv
    splits=[read_split(p) for p in manifests]
    audits=[(read_source_ids(p),split_fingerprints(s),clip_keys(r for r,_ in s)) for p,s in zip(manifests,splits)]
    for a,b in combinations(audits,2):
        if any(x&y for x,y in zip(a,b)): raise ValueError("Cross-split leakage")
    def key(r): return tuple(r[k] for k in ("dataset","compression","clip_id"))
    data=[]
    for split,path in zip(splits,score_files):
        expected={key(r):r for r,_ in split}; seen={}
        with path.open(newline="",encoding="utf-8-sig") as f:
            for r in csv.DictReader(f):
                k=key(r); v=float(r["score"])
                if k in seen or k not in expected or r["label"]!=expected[k]["label"] or not np.isfinite(v) or not 0<=v<=1:
                    raise ValueError("Invalid or unmatched score")
                seen[k]=v
        if seen.keys()!=expected.keys(): raise ValueError("Missing scores")
        rows=[r for r,_ in split]
        data.append((rows,np.array([seen[key(r)] for r in rows]),np.array([int(r["label"]=="manipulated") for r in rows])))
    maps,t=fit_maps(data[0][1],data[0][2])
    report={}
    for name,fn in maps.items():
        def pack(i):
            rows,p,y=data[i]; v=fn(p)
            return [{**r,"score":float(s)} for r,s in zip(rows,v)],v,y
        cal,_,_=pack(1); test,v,y=pack(2)
        threshold=calibrate(cal,max_fpr)["threshold"]
        report[name]={"metrics":metrics(test,threshold),"reliability":reliability(v,y)}
    return {"methods":report,"temperature":t,"temperature_scope":"logit of clipped probability; equivalent to binary logit scaling only for genuine sigmoid outputs"}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for n in ("fit","threshold","test"):
        p.add_argument("--"+n,type=Path,required=True)
        p.add_argument("--"+n+"-scores",type=Path,required=True)
    p.add_argument("--max-fpr",type=float,default=.05)
    p.add_argument("--confirm-frozen-detector",action="store_true")
    a=p.parse_args()
    if not a.confirm_frozen_detector or not 0<=a.max_fpr<=1: p.error("Confirm frozen independent detector and valid FPR")
    try:
        print(json.dumps(benchmark([a.fit,a.threshold,a.test],[a.fit_scores,a.threshold_scores,a.test_scores],a.max_fpr),indent=2,allow_nan=False))
    except (ValueError,OSError,KeyError) as e: p.error(str(e))

if __name__=="__main__":
    main()
