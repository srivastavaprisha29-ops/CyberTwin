"""Prepare authorized local dataset inventories; never infer missing source lineage."""
import argparse
import csv
import hashlib
import json
import random
from collections import Counter, defaultdict
from pathlib import Path

DATASETS = {"FaceForensics++", "Celeb-DF v2", "DFDC"}
FIELDS = ("dataset","compression","clip_id","label","path","source_id","sha256")
REQUIRED = ("dataset","compression","clip_id","label","path","source_ids","release","metadata_ref")

def prepare(inventory, seed=42):
    parent = {}
    def find(x):
        parent.setdefault(x,x)
        while parent[x]!=x:
            parent[x]=parent[parent[x]]
            x=parent[x]
        return x
    def union(a,b):
        a,b=find(a),find(b)
        if a!=b:
            parent[max(a,b)]=min(a,b)
    rows=[]
    seen=set()
    digest_labels={}
    with inventory.open(encoding="utf-8-sig",newline="") as f:
        reader=csv.DictReader(f)
        if not set(REQUIRED)<=set(reader.fieldnames or []):
            raise ValueError("Missing required inventory columns")
        for raw in reader:
            row={k:(raw.get(k) or "").strip() for k in REQUIRED}
            if not all(row.values()) or row["dataset"] not in DATASETS or row["label"] not in ("genuine","manipulated"):
                raise ValueError("Invalid inventory row")
            key=tuple(row[k] for k in ("dataset","compression","clip_id"))
            if key in seen:
                raise ValueError("Duplicate clip stratum")
            seen.add(key)
            path=(inventory.parent/row["path"]).resolve()
            with path.open("rb") as media:
                digest=hashlib.file_digest(media,"sha256").hexdigest()
            if digest in digest_labels and digest_labels[digest]!=row["label"]:
                raise ValueError("Conflicting labels for identical media bytes")
            digest_labels[digest]=row["label"]
            sources=sorted(set(s.strip() for s in row["source_ids"].split(";") if s.strip()))
            if not sources:
                raise ValueError("Missing source lineage")
            tokens=["source:"+s for s in sources]+["hash:"+digest,"clip:"+json.dumps([row["dataset"],row["clip_id"]])]
            for token in tokens:
                union(tokens[0],token)
            rows.append((tokens[0],{**row,"path":str(path),"sha256":digest}))
    groups=defaultdict(list)
    for token,row in rows:
        groups[find(token)].append(row)
    if len(groups)<3:
        raise ValueError("Need at least three independent source groups")
    keys=sorted(groups)
    random.Random(seed).shuffle(keys)
    # Greedy balance across dataset/label strata and total size, without breaking groups.
    keys.sort(key=lambda k:-len(groups[k]))
    names=("train","calibration","test")
    ratios=dict(zip(names,(.6,.2,.2)))
    totals=Counter((r["dataset"],r["label"]) for _,r in rows)
    counts={n:Counter() for n in names}
    splits={n:[] for n in names}
    for i,key in enumerate(keys):
        group=groups[key]
        delta=Counter((r["dataset"],r["label"]) for r in group)
        def cost(n):
            return sum(((counts[n][k]+v-ratios[n]*totals[k])**2-(counts[n][k]-ratios[n]*totals[k])**2)/totals[k] for k,v in delta.items())
        choices=names if i<len(keys)-3 or all(splits.values()) else tuple(n for n in names if not splits[n])
        name=min(choices,key=cost)
        counts[name].update(delta)
        gid=hashlib.sha256(key.encode()).hexdigest()
        splits[name].extend({**r,"source_id":gid} for r in group)
    for name,subset in splits.items():
        if {r["label"] for r in subset}!={"genuine","manipulated"}:
            raise ValueError(f"{name} lacks both classes; more independent sources needed")
    return splits

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("inventory",type=Path)
    p.add_argument("output",type=Path)
    p.add_argument("--seed",type=int,default=42)
    a=p.parse_args()
    try:
        splits=prepare(a.inventory,a.seed)
        a.output.mkdir(parents=True,exist_ok=False)
        report={"seed":a.seed,"target_ratios":[.6,.2,.2],"splits":{}}
        for name,rows in splits.items():
            with (a.output/(name+".csv")).open("w",newline="") as f:
                writer=csv.DictWriter(f,fieldnames=FIELDS+("source_ids","release","metadata_ref"),extrasaction="ignore")
                writer.writeheader()
                writer.writerows(rows)
            report["splits"][name]={"clips":len(rows),"groups":len({r["source_id"] for r in rows}),
                "strata":[{"dataset":d,"label":l,"count":c} for (d,l),c in sorted(Counter((r["dataset"],r["label"]) for r in rows).items())]}
        (a.output/"provenance.json").write_text(json.dumps(report,indent=2))
    except (OSError,ValueError,csv.Error) as e:
        p.error(str(e))

if __name__=="__main__":
    main()
