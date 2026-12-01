"""Evaluate a locally exported Xception detector on declared face-crop video manifests."""
import argparse
import hashlib
import json
import math
import subprocess
import sys
from pathlib import Path
from audit_provenance import audit

def digest(p):
    with p.open("rb") as f:
        return hashlib.file_digest(f,"sha256").hexdigest()

def validate(model, config):
    for key in ("architecture","source_url","source_revision","license","training_dataset","training_split","sha256","size","mean","std","output","input_region","export_method","original_checkpoint_sha256"):
        if not config.get(key):
            raise ValueError("Missing provenance: "+key)
    if config["architecture"]!="Xception" or config["input_region"]!="face_crop":
        raise ValueError("Expected face-crop Xception")
    if config["sha256"]!=digest(model):
        raise ValueError("Checkpoint digest mismatch")
    if not config["source_url"].startswith("https://"):
        raise ValueError("Expected HTTPS provenance URL")
    for key in ("sha256","original_checkpoint_sha256"):
        if len(config[key])!=64 or any(c not in "0123456789abcdef" for c in config[key]):
            raise ValueError("Invalid digest")
    if config["output"] not in ("logit","probability") or not isinstance(config["size"],int) or not 1<=config["size"]<=512:
        raise ValueError("Invalid output contract")
    if any(len(config[k])!=3 or not all(math.isfinite(x) for x in config[k]) for k in ("mean","std")) or min(config["std"])<=0:
        raise ValueError("Invalid normalization")

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ("model","provenance","calibration","test"):
        p.add_argument("--"+name,type=Path,required=True)
    p.add_argument("--max-fpr",type=float,default=.05)
    p.add_argument("--confirm-face-crops",action="store_true")
    a=p.parse_args()
    try:
        if not a.confirm_face_crops:
            raise ValueError("Face-crop inputs required; no automatic full-frame fallback")
        c=json.loads(a.provenance.read_text())
        validate(a.model,c)
        integrity=audit([a.calibration,a.test])
        result=subprocess.check_output([sys.executable,str(Path(__file__).with_name("benchmark_onnx.py")),
            "--model",str(a.model),"--calibration",str(a.calibration),"--test",str(a.test),
            "--size",str(c["size"]),"--mean",*map(str,c["mean"]),"--std",*map(str,c["std"]),
            "--output",c["output"],"--max-fpr",str(a.max_fpr),"--require-source-ids"],text=True)
        report=json.loads(result)
        report["media_provenance_integrity"]=integrity
        report["checkpoint_provenance"]=c
        report["provenance_scope"]="Local hash verified; source, training lineage and export parity require independent evidence"
        print(json.dumps(report,indent=2))
    except (ValueError,OSError,TypeError,KeyError,subprocess.CalledProcessError) as e:
        p.error(str(e))

if __name__=="__main__":
    main()
