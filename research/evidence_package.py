"""Bind local benchmark inputs and results; never attest independent scientific validity."""
import hashlib
import csv
import json
import math
from pathlib import Path

def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f,"sha256").hexdigest()

def snapshot(inputs):
    files={k:digest(v) for k,v in inputs.items()}
    media={}
    for name in ("calibration","test"):
        path=inputs[name]
        with path.open(encoding="utf-8-sig",newline="") as f:
            media[name]=[(row["path"],digest(path.parent/row["path"])) for row in csv.DictReader(f)]
    return {"files":files,"media":media,"code":{p.name:digest(p) for p in sorted(Path(__file__).parent.glob("*.py"))}}

def verify_snapshot(before, inputs):
    if snapshot(inputs)!=before:
        raise ValueError("Benchmark inputs changed during execution")
    return True

def package(report, inputs):
    required={"model","original_checkpoint","parity_fixture","training_lineage","provenance","calibration","test"}
    if set(inputs)!=required:
        raise ValueError("Incomplete evidence inputs")
    hashes={k:digest(v) for k,v in inputs.items()}
    parity=report["export_parity"]
    membership=report["training_membership_audit"]
    provenance=report["checkpoint_provenance"]
    if parity.get("passed") is not True or report["media_provenance_integrity"].get("integrity_passed") is not True or membership.get("declared_membership_disjoint") is not True:
        raise ValueError("Local evidence checks failed")
    for actual,expected in ((hashes["model"],parity["model_sha256"]),(hashes["model"],provenance["sha256"]),(hashes["original_checkpoint"],provenance["original_checkpoint_sha256"]),(hashes["parity_fixture"],parity["fixture_sha256"]),(hashes["training_lineage"],membership["membership_sha256"])):
        if actual!=expected:
            raise ValueError("Evidence input digest mismatch")
    metrics=report["pooled_metrics"]["candidate"]
    measured={k:metrics[k] for k in ("auroc","macro_f1","score_ece","specificity")}
    if any(isinstance(v,bool) or not isinstance(v,(int,float)) or not math.isfinite(v) or not 0<=v<=1 for v in measured.values()):
        raise ValueError("Invalid measured metrics")
    measured["fpr"]=1-measured.pop("specificity")
    report_bytes=json.dumps(report,sort_keys=True,separators=(",",":"),allow_nan=False).encode()
    return {"schema":1,"scope":"local_benchmark_unverified","input_sha256":hashes,
            "report_sha256":hashlib.sha256(report_bytes).hexdigest(),"measured":measured,
            "research_code_sha256":{p.name:digest(p) for p in sorted(Path(__file__).parent.glob("*.py"))},
            "independent_verification_required":["dataset authenticity","training membership completeness","reference fixture authenticity","cross-dataset performance","required regression results"],
            "scientific_acceptance":False}
