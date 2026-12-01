"""Experimental temporal forensic features and source-disjoint evaluation."""
import argparse
import json
from pathlib import Path
import numpy as np
from frequency_media import features
from score_media import decode_frames, score_clip
from benchmark_onnx import read_split, read_source_ids, split_fingerprints
from evaluate_media import clip_keys
from compare_media import compare

def align(a,b,limit=4):
    # Compare a fixed central region; never wrap image boundaries.
    h,w=a.shape
    core=a[limit:h-limit,limit:w-limit]
    best=None
    for dy in range(-limit,limit+1):
        for dx in range(-limit,limit+1):
            patch=b[limit+dy:h-limit+dy,limit+dx:w-limit+dx]
            residual=patch-core
            key=(float(np.mean(np.abs(residual))),abs(dx)+abs(dy),dy,dx)
            if best is None or key<best[0]:
                best=(key,residual)
    return best[0][2:],best[1]

def sequence(frames):
    x=np.asarray(frames,dtype=np.float64)/255
    if x.ndim!=3 or x.shape[1:]!=(64,64) or len(x)<2 or not np.isfinite(x).all():
        raise ValueError("Expected at least two finite 64x64 frames")
    spectral=np.stack([features(f) for f in frames])
    residuals=[]; shifts=[]
    for a,b in zip(x[:-1],x[1:]):
        shift,r=align(a,b)
        shifts.append(shift)
        residuals.append([np.mean(np.abs(r)),np.std(r),np.quantile(np.abs(r),.95)])
    residuals=np.asarray(residuals)
    delta=np.abs(np.diff(spectral,axis=0))
    signal=residuals[:,0]
    power=np.abs(np.fft.rfft(signal-signal.mean()))**2
    high=power[len(power)//2:].sum()/(power.sum()+1e-12)
    return np.concatenate([residuals.mean(0),residuals.std(0),residuals.max(0),
        delta.mean(0),delta.max(0),np.abs(shifts).mean(0),
        [high,np.max(np.abs(np.diff(signal))) if len(signal)>1 else 0.]])

def benchmark(paths,max_fpr, *, export_scores=False):
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler
    from sklearn.linear_model import LogisticRegression
    splits=[read_split(p) for p in paths]
    ids=[read_source_ids(p) for p in paths]
    hashes=[split_fingerprints(s) for s in splits]
    clips=[clip_keys(r for r,_ in s) for s in splits]
    for i in range(3):
        for j in range(i):
            if ids[i]&ids[j] or hashes[i]&hashes[j] or clips[i]&clips[j]:
                raise ValueError("Cross-split leakage")
    spectral=[]; temporal=[]
    for split in splits:
        s=[]; t=[]
        for _,p in split:
            frames=np.frombuffer(decode_frames(p),dtype=np.uint8).reshape(-1,64,64)
            f=np.stack([features(frame) for frame in frames])
            s.append(np.r_[f.mean(0),f.std(0)])
            t.append(sequence(frames))
        spectral.append(np.stack(s)); temporal.append(np.stack(t))
    y=[int(r["label"]=="manipulated") for r,_ in splits[0]]
    def fit(arrays):
        model=make_pipeline(StandardScaler(),LogisticRegression(max_iter=1000,random_state=42))
        model.fit(arrays[0],y)
        return [[{**r,"score":float(v)} for (r,_),v in zip(splits[i],model.predict_proba(arrays[i])[:,1])] for i in (1,2)]
    base=[[{**r,"score":score_clip(p)} for r,p in splits[i]] for i in (1,2)]
    s=fit(spectral); t=fit(temporal)
    combined=fit([np.c_[a,b] for a,b in zip(spectral,temporal)])
    def cmp(a,b): return compare(a[0],b[0],a[1],b[1],max_fpr)
    report = {"temporal_vs_frame_change":cmp(base,t),"temporal_vs_spectral":cmp(s,t),
        "combined_vs_spectral":cmp(s,combined),"protocol":{"seed":42,"fps":5,"translation_limit":4,"temporal_features":41}}
    if export_scores:
        report["scores"]={"spectral":s,"temporal":t,"combined":combined}
    return report

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ("train","calibration","test"):
        p.add_argument("--"+name,type=Path,required=True)
    p.add_argument("--max-fpr",type=float,default=.05)
    a=p.parse_args()
    if not 0<=a.max_fpr<=1: p.error("Invalid FPR")
    try:
        print(json.dumps(benchmark([a.train,a.calibration,a.test],a.max_fpr),indent=2,allow_nan=False))
    except (ValueError,OSError) as e: p.error(str(e))

if __name__=="__main__":
    main()
