"""Compare declared training source membership; completeness requires independent evidence."""
import csv
import hashlib
import io
import json

def sources(path):
    with path.open(encoding="utf-8-sig",newline="") as f:
        reader=csv.DictReader(f)
        if "source_ids" not in (reader.fieldnames or []):
            raise ValueError("Missing evaluation lineage")
        result=set()
        for row in reader:
            ids={s.strip() for s in (row.get("source_ids") or "").split(";") if s.strip()}
            if not ids:
                raise ValueError("Empty evaluation lineage")
            result.update(ids)
        if not result:
            raise ValueError("Empty evaluation manifest")
        return result

def verify(path, config, manifests):
    raw=path.read_bytes()
    digest=hashlib.sha256(raw).hexdigest()
    if digest!=config.get("training_lineage_sha256"):
        raise ValueError("Training lineage digest mismatch")
    data=json.loads(raw)
    if not isinstance(data,dict):
        raise ValueError("Invalid training membership object")
    for key in ("original_checkpoint_sha256","training_dataset","training_split","source_revision"):
        if not config.get(key) or data.get(key)!=config[key]:
            raise ValueError("Training membership metadata mismatch: "+key)
    ids=data.get("source_ids")
    if not isinstance(ids,list) or not ids or any(not isinstance(s,str) or not s.strip() for s in ids):
        raise ValueError("Missing training source membership")
    training={s.strip() for s in ids}
    for manifest in manifests:
        if training & sources(manifest):
            raise ValueError("Training/evaluation source overlap")
    return {"declared_membership_disjoint":True,"training_sources":len(training),"membership_sha256":digest,"scope":"Declared source identifiers only; completeness and identity equivalence not independently verified"}
