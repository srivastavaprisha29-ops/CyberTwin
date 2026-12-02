"""Verify saved evidence against local inputs; does not rerun inference or authenticate claims."""
import argparse
import json
from pathlib import Path
from evidence_package import package, verify_snapshot, digest

def verify(report, inputs):
    body=dict(report)
    saved=body.pop("evidence_package")
    consistency=body["input_consistency"]
    if consistency.get("pre_post_match") is not True:
        raise ValueError("Missing endpoint consistency evidence")
    verify_snapshot(consistency["snapshot"],inputs)
    if package(body,inputs)!=saved:
        raise ValueError("Evidence package mismatch")
    return {"verified":True,"scope":"Local evidence consistency only","scientific_acceptance":False}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("report",type=Path)
    p.add_argument("--expected-sha256",required=True)
    keys=("model","original_checkpoint","parity_fixture","training_lineage","provenance","calibration","test")
    for key in keys:
        p.add_argument("--"+key.replace("_","-"),type=Path,required=True)
    a=p.parse_args()
    try:
        if digest(a.report)!=a.expected_sha256.lower():
            raise ValueError("Saved report digest mismatch")
        report=json.loads(a.report.read_text())
        print(json.dumps(verify(report,{k:getattr(a,k) for k in keys})))
    except (ValueError,KeyError,TypeError,OSError) as e:
        p.error(str(e))

if __name__=="__main__":
    main()
