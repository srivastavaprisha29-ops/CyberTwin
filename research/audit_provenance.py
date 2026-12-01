"""Audit declared provenance and media integrity; not proof of dataset authenticity."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
from itertools import combinations
from prepare_datasets import REQUIRED, DATASETS

def audit(paths):
    if len(paths)<2:
        raise ValueError("At least two independent splits required")
    splits=[]
    for path in paths:
        tokens=set()
        clips=set()
        labels=set()
        count=0
        with path.open(encoding="utf-8-sig",newline="") as stream:
            reader=csv.DictReader(stream)
            required=set(REQUIRED)|{"source_id","sha256"}
            if not required<=set(reader.fieldnames or []):
                raise ValueError("Missing provenance columns")
            for raw in reader:
                row={k:(raw.get(k) or "").strip() for k in required}
                if not all(row.values()) or row["dataset"] not in DATASETS or row["label"] not in {"genuine","manipulated"}:
                    raise ValueError("Invalid provenance row")
                lineage={s.strip() for s in row["source_ids"].split(";") if s.strip()}
                if not lineage:
                    raise ValueError("Empty source lineage")
                key=(row["dataset"],row["compression"],row["clip_id"])
                if key in clips:
                    raise ValueError("Duplicate clip stratum")
                clips.add(key)
                with (path.parent/row["path"]).open("rb") as media:
                    digest=hashlib.file_digest(media,"sha256").hexdigest()
                if digest!=row["sha256"].lower():
                    raise ValueError("Media digest mismatch")
                tokens.update(("source",s) for s in lineage)
                tokens.update({("group",row["source_id"]),("hash",digest),("clip",row["dataset"],row["clip_id"])})
                labels.add(row["label"])
                count+=1
        if labels!={"genuine","manipulated"}:
            raise ValueError("Both classes required per split")
        splits.append((tokens,count))
    if any(a[0]&b[0] for a,b in combinations(splits,2)):
        raise ValueError("Cross-split provenance overlap")
    return {"integrity_passed":True,"scope":"declared metadata and local byte integrity only","split_counts":[n for _,n in splits]}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("manifests",type=Path,nargs="+")
    a=p.parse_args()
    try:
        print(json.dumps(audit(a.manifests)))
    except (ValueError,OSError,csv.Error) as e:
        p.error(str(e))

if __name__=="__main__":
    main()
