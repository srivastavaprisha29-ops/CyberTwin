"""Reproduce a frozen benchmark locally; matching results do not prove scientific validity."""
import argparse
import json
import math
import subprocess
import sys
from pathlib import Path
from evidence_package import digest
from verify_evidence import verify

KEYS=("model","original_checkpoint","parity_fixture","training_lineage","provenance","calibration","test")
SECTIONS=("baseline_calibration","candidate_calibration","held_out","pooled_metrics","onnx_configuration","split_audit")

def differences(a,b,path="",tolerance=1e-8):
    if type(a)!=type(b):
        return [path]
    if isinstance(a,dict):
        if a.keys()!=b.keys(): return [path]
        return [d for k in sorted(a) for d in differences(a[k],b[k],path+"/"+k,tolerance)]
    if isinstance(a,list):
        if len(a)!=len(b): return [path]
        return [d for i,(x,y) in enumerate(zip(a,b)) for d in differences(x,y,path+"/"+str(i),tolerance)]
    if isinstance(a,float):
        return [] if math.isfinite(a) and math.isfinite(b) and abs(a-b)<=tolerance else [path]
    return [] if a==b else [path]

def reproduce(frozen,inputs):
    verify(frozen,inputs)
    cap=frozen["candidate_calibration"]["max_false_positive_rate"]
    if isinstance(cap,bool) or not isinstance(cap,(int,float)) or not 0<=cap<=1:
        raise ValueError("Invalid frozen FPR cap")
    if cap!=frozen["baseline_calibration"]["max_false_positive_rate"]:
        raise ValueError("Inconsistent frozen FPR caps")
    cmd=[sys.executable,str(Path(__file__).with_name("xception_baseline.py")),"--confirm-face-crops","--max-fpr",str(cap)]
    for k in KEYS: cmd.extend(["--"+k.replace("_","-"),str(inputs[k])])
    fresh=json.loads(subprocess.check_output(cmd,text=True))
    verify(fresh,inputs)
    changes=[d for k in SECTIONS for d in differences(frozen[k],fresh[k],"/"+k)]
    return {"reproduced":not changes,"absolute_float_tolerance":1e-8,"differences":changes,"fresh_report":fresh,"scientific_acceptance":False}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("report",type=Path)
    p.add_argument("--expected-sha256",required=True)
    for k in KEYS: p.add_argument("--"+k.replace("_","-"),type=Path,required=True)
    a=p.parse_args()
    try:
        if digest(a.report)!=a.expected_sha256.lower(): raise ValueError("Frozen report digest mismatch")
        result=reproduce(json.loads(a.report.read_text()),{k:getattr(a,k) for k in KEYS})
        print(json.dumps(result,indent=2,allow_nan=False))
        return int(not result["reproduced"])
    except (ValueError,KeyError,TypeError,OSError,subprocess.CalledProcessError) as e:
        p.error(str(e))

if __name__=="__main__": raise SystemExit(main())
