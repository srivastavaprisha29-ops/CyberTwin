"""Freeze experiment inputs; verify before reproducing a benchmark."""
import argparse
import hashlib
import json
from pathlib import Path
from audit_provenance import audit
from benchmark_onnx import read_split, read_source_ids, split_fingerprints
from evaluate_media import clip_keys

def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f,"sha256").hexdigest()

def snapshot(config, root):
    files = {}
    for key in ("checkpoint","calibration","test","report"):
        files[key] = digest(root / config[key])
    cal, test = (root/config[k] for k in ("calibration","test"))
    integrity=audit([cal,test])
    a,b = read_split(cal),read_split(test)
    if not a or not b:
        raise ValueError("Empty split")
    if clip_keys(row for row,_ in a) & clip_keys(row for row,_ in b):
        raise ValueError("Overlapping clip IDs")
    if read_source_ids(cal) & read_source_ids(test):
        raise ValueError("Overlapping source IDs")
    ah,bh = split_fingerprints(a),split_fingerprints(b)
    if ah & bh:
        raise ValueError("Overlapping media bytes")
    media = {}
    for name,rows in (("calibration",a),("test",b)):
        media[name] = sorted(({"dataset":row["dataset"],"compression":row["compression"],
            "clip_id":row["clip_id"],"sha256":digest(path)} for row,path in rows),
            key=lambda x:(x["dataset"],x["compression"],x["clip_id"]))
    code = {p.name:digest(p) for p in sorted(Path(__file__).parent.glob("*.py"))}
    return {"schema":2,"media_provenance_integrity":integrity,"config":config,"files":files,"media":media,"research_code":code}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("mode",choices=("freeze","verify"))
    p.add_argument("config",type=Path)
    p.add_argument("lock",type=Path)
    a=p.parse_args()
    try:
        config=json.loads(a.config.read_text())
        for key in ("preprocessing","aggregation","max_fpr","thresholds"):
            if key not in config:
                raise ValueError("Missing configuration: "+key)
        current=snapshot(config,a.config.resolve().parent)
        if a.mode=="freeze":
            with a.lock.open("x") as f:
                json.dump(current,f,indent=2,sort_keys=True,allow_nan=False)
        elif json.loads(a.lock.read_text())!=current:
            raise ValueError("Baseline changed; verification failed")
        print("Baseline "+("frozen" if a.mode=="freeze" else "verified"))
    except (OSError,ValueError,KeyError,TypeError) as e:
        p.error(str(e))

if __name__=="__main__":
    main()
