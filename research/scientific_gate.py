"""Check measured real-data release criteria; synthetic reports never qualify."""
import argparse
import json
import math
import hashlib
from pathlib import Path

def failures(report):
    errors=[]
    if report.get("scope")!="real_held_out": errors.append("Real held-out evaluation required")
    for flag in ("checkpoint_verified","source_audit_verified","training_independence_verified","required_regressions_passed"):
        if report.get(flag) is not True: errors.append(flag)
    for key,limit,minimum in (("auroc",.90,True),("macro_f1",.85,True),("fpr",.05,False),("score_ece",.05,False),("cross_dataset_min_auroc",.80,True)):
        v=report.get(key)
        if isinstance(v,bool) or not isinstance(v,(float,int)) or not math.isfinite(v) or not 0<=v<=1 or (v<limit if minimum else v>limit):
            errors.append(key)
    return errors

def verify_evidence(path, expected_sha256):
    raw=path.read_bytes()
    if hashlib.sha256(raw).hexdigest()!=expected_sha256.lower():
        raise ValueError("Evidence digest mismatch")
    report=json.loads(raw)
    if not isinstance(report,dict):
        raise ValueError("Expected evidence object")
    return report

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("report",type=Path)
    p.add_argument("--expected-sha256",required=True,help="Digest obtained independently from trusted benchmark publisher")
    a=p.parse_args()
    try:
        errors=failures(verify_evidence(a.report,a.expected_sha256))
    except (ValueError,OSError) as e:
        errors=[str(e)]
    print(json.dumps({"passed":not errors,"failures":errors}))
    return int(bool(errors))

if __name__=="__main__": raise SystemExit(main())
