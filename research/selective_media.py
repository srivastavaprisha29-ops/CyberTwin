"""Selective prediction on matched independent detector scores."""
import argparse
import json
from pathlib import Path
from itertools import combinations
import numpy as np
from fusion_media import load
from benchmark_onnx import read_split, read_source_ids, split_fingerprints
from evaluate_media import clip_keys

def indicators(x,reference):
    x=np.asarray(x,dtype=float); reference=np.asarray(reference,dtype=float)
    if x.ndim!=2 or x.shape[1]!=3 or reference.ndim!=2 or reference.shape[1]!=3 or len(reference)<2:
        raise ValueError("Expected three detector scores and reference samples")
    if not all(np.isfinite(a).all() and ((a>=0)&(a<=1)).all() for a in (x,reference)):
        raise ValueError("Invalid scores")
    p=x.mean(1)
    disagreement=np.ptp(x,axis=1)
    distance=np.sqrt(np.mean(((x-reference.mean(0))/np.maximum(reference.std(0),.05))**2,axis=1))
    return p,disagreement,distance

def decide(p,d,o,threshold,margin,max_disagreement,max_distance):
    accepted=(np.abs(p-threshold)>=margin)&(d<=max_disagreement)&(o<=max_distance)
    return np.where(accepted,np.where(p>=threshold,1,0),-1)

def evaluate(pred,y):
    pred=np.asarray(pred); y=np.asarray(y)
    if pred.ndim!=1 or y.shape!=pred.shape or not len(y) or not np.isin(pred,[-1,0,1]).all() or not np.isin(y,[0,1]).all():
        raise ValueError("Invalid prediction or label arrays")
    accepted=pred!=-1
    n=int(accepted.sum())
    negatives=y==0; positives=y==1
    return {"n":len(y),"accepted":n,"abstained":len(y)-n,"coverage":float(accepted.mean()),
        "coverage_gap":float(abs(accepted[negatives].mean()-accepted[positives].mean())) if negatives.any() and positives.any() else None,
        "selective_risk":float((pred[accepted]!=y[accepted]).mean()) if n else None,
        "false_positive_rate_all_genuine":float((pred[negatives]==1).mean()) if negatives.any() else None,
        "false_negative_rate_all_manipulated":float((pred[positives]==0).mean()) if positives.any() else None,
        "genuine_coverage":float(accepted[negatives].mean()) if negatives.any() else None,
        "manipulated_coverage":float(accepted[positives].mean()) if positives.any() else None}

def qualifies(m,max_risk,min_coverage,max_gap,min_class_coverage):
    return (m["selective_risk"] is not None and m["selective_risk"]<=max_risk
        and m["coverage"]>=min_coverage and m["coverage_gap"] is not None
        and m["coverage_gap"]<=max_gap
        and min(m["genuine_coverage"],m["manipulated_coverage"])>=min_class_coverage)

def benchmark(manifests,score_paths,threshold,max_risk,min_coverage,max_gap=.2,min_class_coverage=.3):
    if not all(0<=v<=1 for v in (threshold,max_risk,min_coverage,max_gap,min_class_coverage)):
        raise ValueError("Invalid policy constraints")
    splits=[read_split(p) for p in manifests]
    audits=[(read_source_ids(p),split_fingerprints(s),clip_keys(r for r,_ in s)) for p,s in zip(manifests,splits)]
    for a,b in combinations(audits,2):
        if any(x&y for x,y in zip(a,b)): raise ValueError("Cross-split leakage")
    data=[load(p,s) for p,s in zip(manifests,score_paths)]
    ref=data[0][1]
    p,d,o=indicators(data[1][1],ref)
    y=np.array([int(r["label"]=="manipulated") for r in data[1][0]])
    if len(set(y))!=2: raise ValueError("Policy split requires both classes")
    distance_limit=float(np.quantile(indicators(ref,ref)[2],.95))
    candidates=[]
    for margin in (0,.025,.05,.1,.2,.3,.4):
        for disagreement in (.1,.2,.3,.5,1.):
            pred=decide(p,d,o,threshold,margin,disagreement,distance_limit)
            m=evaluate(pred,y)
            if qualifies(m,max_risk,min_coverage,max_gap,min_class_coverage):
                candidates.append((m["coverage"],-m["coverage_gap"],-m["selective_risk"],margin,disagreement))
    p,d,o=indicators(data[2][1],ref)
    y=np.array([int(r["label"]=="manipulated") for r in data[2][0]])
    if candidates:
        _,_,_,margin,disagreement=max(candidates)
        pred=decide(p,d,o,threshold,margin,disagreement,distance_limit)
        policy={"margin":margin,"max_disagreement":disagreement,"max_distance":distance_limit}
    else:
        pred=np.full(len(y),-1); policy=None
    curve=[{"margin":m,**evaluate(decide(p,d,o,threshold,m,1.,float("inf")),y)} for m in (0,.025,.05,.1,.2,.3,.4,.5)]
    test=evaluate(pred,y)
    return {"policy":policy,"test":test,"held_out_constraints_met":policy is not None and qualifies(test,max_risk,min_coverage,max_gap,min_class_coverage),"constraints":{"max_risk":max_risk,"min_coverage":min_coverage,"max_gap":max_gap,"min_class_coverage":min_class_coverage},"risk_coverage":curve,
        "decisions":[{"dataset":r["dataset"],"compression":r["compression"],"clip_id":r["clip_id"],"decision":{-1:"inconclusive",0:"genuine",1:"manipulated"}[int(v)],"score":float(s),"disagreement":float(a),"ood_proxy":float(b)} for r,v,s,a,b in zip(data[2][0],pred,p,d,o)],
        "scope":"Score-space distance is an OOD proxy, not a validated OOD detector; risk target is empirical, not guaranteed."}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for n in ("reference","policy","test"):
        p.add_argument("--"+n,type=Path,required=True)
        p.add_argument("--"+n+"-scores",type=Path,nargs=3,required=True)
    p.add_argument("--threshold",type=float,default=.5)
    p.add_argument("--max-risk",type=float,default=.1)
    p.add_argument("--min-coverage",type=float,default=.5)
    p.add_argument("--max-gap",type=float,default=.2)
    p.add_argument("--min-class-coverage",type=float,default=.3)
    p.add_argument("--confirm-independent-scores",action="store_true")
    a=p.parse_args()
    if not a.confirm_independent_scores or not all(0<=v<=1 for v in (a.threshold,a.max_risk,a.min_coverage,a.max_gap,a.min_class_coverage)): p.error("Invalid protocol")
    try:
        print(json.dumps(benchmark([a.reference,a.policy,a.test],[a.reference_scores,a.policy_scores,a.test_scores],a.threshold,a.max_risk,a.min_coverage,a.max_gap,a.min_class_coverage),indent=2,allow_nan=False))
    except (ValueError,OSError,KeyError) as e: p.error(str(e))

if __name__=="__main__": main()
