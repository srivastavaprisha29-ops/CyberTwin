"""Evaluate a locally exported Xception detector on declared face-crop video manifests."""
import argparse
import hashlib
import json
import math
import subprocess
import sys
from pathlib import Path
from audit_provenance import audit
from evidence_package import package, snapshot, verify_snapshot
from training_lineage import verify as verify_training
from onnx_parity import check as check_parity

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

def verify_export(model, original, fixture, config):
    if digest(original)!=config["original_checkpoint_sha256"]:
        raise ValueError("Original checkpoint digest mismatch")
    if digest(fixture)!=config.get("parity_fixture_sha256"):
        raise ValueError("Reference fixture digest mismatch")
    if config["output"]!="probability":
        raise ValueError("Strict parity requires scalar probability export")
    result=check_parity(model,fixture)
    if not result["passed"]:
        raise ValueError("ONNX export parity failed")
    if result["model_sha256"]!=config["sha256"] or result["fixture_sha256"]!=config["parity_fixture_sha256"]:
        raise ValueError("Parity evidence digest mismatch")
    return result

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for name in ("model","provenance","calibration","test","original-checkpoint","parity-fixture","training-lineage"):
        p.add_argument("--"+name,type=Path,required=True)
    p.add_argument("--max-fpr",type=float,default=.05)
    p.add_argument("--confirm-face-crops",action="store_true")
    a=p.parse_args()
    try:
        if not a.confirm_face_crops:
            raise ValueError("Face-crop inputs required; no automatic full-frame fallback")
        inputs={k:getattr(a,k) for k in ("model","original_checkpoint","parity_fixture","training_lineage","provenance","calibration","test")}
        before=snapshot(inputs)
        c=json.loads(a.provenance.read_text())
        validate(a.model,c)
        integrity=audit([a.calibration,a.test])
        membership=verify_training(a.training_lineage,c,[a.calibration,a.test])
        parity=verify_export(a.model,a.original_checkpoint,a.parity_fixture,c)
        result=subprocess.check_output([sys.executable,str(Path(__file__).with_name("benchmark_onnx.py")),
            "--model",str(a.model),"--calibration",str(a.calibration),"--test",str(a.test),
            "--size",str(c["size"]),"--mean",*map(str,c["mean"]),"--std",*map(str,c["std"]),
            "--output",c["output"],"--max-fpr",str(a.max_fpr),"--require-source-ids"],text=True)
        report=json.loads(result)
        report["media_provenance_integrity"]=integrity
        report["training_membership_audit"]=membership
        report["export_parity"]=parity
        report["checkpoint_provenance"]=c
        report["provenance_scope"]="Local hashes and supplied reference parity checked; independent reference authenticity and training lineage remain unverified"
        verify_snapshot(before,inputs)
        report["input_consistency"]={"pre_post_match":True,"scope":"Endpoint fingerprints; not continuous immutability","snapshot":before}
        report["evidence_package"]=package(report,inputs)
        verify_snapshot(before,inputs)
        print(json.dumps(report,indent=2,allow_nan=False))
    except (ValueError,OSError,TypeError,KeyError,subprocess.CalledProcessError) as e:
        p.error(str(e))

if __name__=="__main__":
    main()
