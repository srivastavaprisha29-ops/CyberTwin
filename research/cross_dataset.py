"""Evaluate frozen detector scores across domains without external threshold tuning."""
import argparse
import csv
import json
from pathlib import Path
from itertools import combinations
import numpy as np
from benchmark_onnx import read_split, read_source_ids, split_fingerprints
from evaluate_media import clip_keys, calibrate
from media_metrics import metrics

DOMAINS={"FaceForensics++","Celeb-DF v2","DFDC"}

def load(manifest,scores):
    split=read_split(manifest)
    def key(r): return tuple(r[k] for k in ("dataset","compression","clip_id"))
    expected={key(r):r for r,_ in split}
    groups={}
    with manifest.open(newline="",encoding="utf-8-sig") as f:
        for r in csv.DictReader(f): groups[key(r)]=r["source_id"]
    seen={}
    with scores.open(newline="",encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            k=key(r); s=float(r["score"])
            if k in seen or k not in expected or r["label"]!=expected[k]["label"] or not np.isfinite(s) or not 0<=s<=1:
                raise ValueError("Invalid matched score")
            seen[k]={**expected[k],"score":s,"source_id":groups[k]}
    if seen.keys()!=expected.keys(): raise ValueError("Incomplete score coverage")
    return list(seen.values()),(read_source_ids(manifest),split_fingerprints(split),clip_keys(r for r,_ in split))

def bootstrap(rows,threshold,reps=1000,seed=42):
    groups={}
    for r in rows: groups.setdefault(r["source_id"],[]).append(r)
    keys=sorted(groups)
    if len(keys)<2: return {"groups":len(keys),"valid_replicates":0,"intervals":{}}
    rng=np.random.default_rng(seed); values={}
    valid=0
    for _ in range(reps):
        sample=[r for k in rng.choice(keys,len(keys),replace=True) for r in groups[k]]
        if len({r["label"] for r in sample})<2: continue
        m=metrics(sample,threshold)
        valid+=1
        for k,v in m.items():
            if k not in ("n","threshold","ece_bins") and isinstance(v,(int,float)) and np.isfinite(v): values.setdefault(k,[]).append(v)
    return {"groups":len(keys),"valid_replicates":valid,"requested_replicates":reps,
        "intervals":{k:[float(x) for x in np.quantile(v,[.025,.975])] for k,v in values.items()} if valid>=max(20,reps//2) else {}}

def benchmark(manifests,scores,training_domain,max_fpr,reps):
    if len(manifests)!=3 or len(scores)!=3 or training_domain not in DOMAINS or not isinstance(reps,int) or not 20<=reps<=10000:
        raise ValueError("Invalid benchmark protocol")
    loaded=[load(p,s) for p,s in zip(manifests,scores)]
    for (_,a),(_,b) in combinations(loaded,2):
        if any(x&y for x,y in zip(a,b)): raise ValueError("Cross-split leakage")
    cal,internal,external=[x[0] for x in loaded]
    if any({r["dataset"] for r in rows}!={training_domain} for rows in (cal,internal)):
        raise ValueError("Calibration and internal test must match training domain")
    targets={r["dataset"] for r in external}
    if not targets or training_domain in targets or not targets<=DOMAINS: raise ValueError("Invalid external domains")
    threshold=calibrate(cal,max_fpr)["threshold"]
    def report(rows):
        if len({r["label"] for r in rows})<2: return {"status":"insufficient classes","n":len(rows)}
        return {"metrics":metrics(rows,threshold),"bootstrap":bootstrap(rows,threshold,reps)}
    base=report(internal)
    if "metrics" not in base: raise ValueError("Internal test requires both classes")
    result={}
    for target in sorted(targets):
        rows=[r for r in external if r["dataset"]==target]
        out=report(rows)
        out["compression"]={}
        for c in sorted({r["compression"] for r in rows}):
            a=report([r for r in internal if r["compression"]==c])
            b=report([r for r in rows if r["compression"]==c])
            out["compression"][c]={"internal":a,"external":b}
        if "metrics" in out:
            out["delta_external_minus_internal"]={k:v-base["metrics"][k] for k,v in out["metrics"].items() if k not in ("n","threshold","ece_bins") and isinstance(v,(int,float)) and isinstance(base["metrics"].get(k),(int,float))}
        result[target]=out
    return {"training_domain":training_domain,"threshold":threshold,"internal":base,"external":result,"bootstrap_seed":42,"training_independence":"operator attested"}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for n in ("calibration","internal","external"):
        p.add_argument("--"+n,type=Path,required=True)
        p.add_argument("--"+n+"-scores",type=Path,required=True)
    p.add_argument("--training-domain",choices=sorted(DOMAINS),required=True)
    p.add_argument("--max-fpr",type=float,default=.05)
    p.add_argument("--reps",type=int,default=1000)
    p.add_argument("--confirm-frozen-source-only-training",action="store_true")
    a=p.parse_args()
    if not a.confirm_frozen_source_only_training or not 0<=a.max_fpr<=1 or not 20<=a.reps<=10000: p.error("Invalid protocol")
    try:
        print(json.dumps(benchmark([a.calibration,a.internal,a.external],[a.calibration_scores,a.internal_scores,a.external_scores],a.training_domain,a.max_fpr,a.reps),indent=2,allow_nan=False))
    except (ValueError,OSError,KeyError) as e: p.error(str(e))

if __name__=="__main__": main()
