"""Experimental spectral classifier; train, calibrate and test on disjoint clips."""
import argparse
import json
from pathlib import Path
import numpy as np
from score_media import decode_frames, score_clip
from benchmark_onnx import read_split, read_source_ids, split_fingerprints
from evaluate_media import clip_keys
from compare_media import compare

def features(frame):
    x=np.asarray(frame,dtype=np.float64)/255
    if x.shape!=(64,64) or not np.isfinite(x).all():
        raise ValueError("Expected finite 64x64 grayscale frame")
    centered=x-x.mean()
    window=np.hanning(64)
    power=np.abs(np.fft.fftshift(np.fft.fft2(centered*window[:,None]*window[None,:])))**2
    yy,xx=np.indices(x.shape)
    radius=np.hypot(xx-32,yy-32)/32
    total=power.sum()+1e-12
    radial=[power[(radius>=a)&(radius<b)].sum()/total for a,b in zip((0,.125,.25,.5,.75,1),( .125,.25,.5,.75,1,1.5))]
    # Orthonormal block DCT-II, excluding DC.
    k=np.arange(8)[:,None]; n=np.arange(8)[None,:]
    basis=np.cos(np.pi*(n+.5)*k/8)*np.sqrt(2/8)
    basis[0]/=np.sqrt(2)
    blocks=x.reshape(8,8,8,8).transpose(0,2,1,3)
    dct=basis@blocks@basis.T
    energy=(dct*dct).mean(axis=(0,1))
    energy[0,0]=0
    band=np.indices((8,8)).sum(axis=0)
    dct_ratios=[energy[(band>=a)&(band<b)].sum()/(energy.sum()+1e-12) for a,b in ((1,4),(4,8),(8,15))]
    residual=x[1:-1,1:-1]-(x[:-2,1:-1]+x[2:,1:-1]+x[1:-1,:-2]+x[1:-1,2:])/4
    dx=np.abs(np.diff(x,axis=1)); dy=np.abs(np.diff(x,axis=0))
    # Blocking proxies are sensitive to resize and codec; not direct quantization estimates.
    block=float((dx[:,7::8].mean()+dy[7::8,:].mean())/2)
    return np.array([*radial,*dct_ratios,np.mean(np.abs(residual)),np.std(residual),block,dx.mean(),dy.mean()])

def clip_features(path):
    frames=np.frombuffer(decode_frames(path),dtype=np.uint8).reshape(-1,64,64)
    values=np.stack([features(f) for f in frames])
    return np.concatenate([values.mean(axis=0),values.std(axis=0)])

def benchmark(paths,max_fpr):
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
    arrays=[np.stack([clip_features(p) for _,p in s]) for s in splits]
    y=[int(r["label"]=="manipulated") for r,_ in splits[0]]
    model=make_pipeline(StandardScaler(),LogisticRegression(max_iter=1000,random_state=42))
    model.fit(arrays[0],y)
    def rows(i,kind):
        scores=model.predict_proba(arrays[i])[:,1] if kind=="spectral" else [score_clip(p) for _,p in splits[i]]
        return [{**r,"score":float(v)} for (r,_),v in zip(splits[i],scores)]
    report=compare(rows(1,"baseline"),rows(1,"spectral"),rows(2,"baseline"),rows(2,"spectral"),max_fpr)
    report["protocol"]={"features":28,"training_clips":len(y),"seed":42,"compression":"reported by manifest stratum; not a model input","source_audit":True}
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
    except (ValueError,OSError) as e:
        p.error(str(e))

if __name__=="__main__":
    main()
