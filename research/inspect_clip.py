"""Inspect a local model-ready clip; experimental output, never an authenticity verdict."""
import argparse
import hashlib
import json
import math
from pathlib import Path
from score_onnx import score_clip

def inspect(clip, model, expected_sha256, size, mean, std, output, aggregation):
    import onnxruntime as ort
    if not 1 <= size <= 512 or len(mean)!=3 or len(std)!=3 or not all(math.isfinite(v) for v in [*mean,*std]) or min(std)<=0:
        raise ValueError("Invalid preprocessing")
    if output not in ("logit","probability") or aggregation not in ("mean","top-quarter","three-frame-window"):
        raise ValueError("Invalid output or aggregation")
    for path,limit in [(clip,250*1024**2),(model,250*1024**2)]:
        if not path.is_file() or not 0<path.stat().st_size<=limit:
            raise ValueError("Expected a local file of at most 250 MiB")
    with model.open("rb") as f:
        digest=hashlib.file_digest(f,"sha256").hexdigest()
    if digest!=expected_sha256:
        raise ValueError("Checkpoint hash mismatch")
    options=ort.SessionOptions()
    options.intra_op_num_threads=2
    options.inter_op_num_threads=1
    session=ort.InferenceSession(str(model),sess_options=options,providers=["CPUExecutionProvider"])
    inputs=session.get_inputs()
    if len(inputs)!=1 or len(session.get_outputs())!=1 or inputs[0].type!="tensor(float)" or len(inputs[0].shape)!=4 or any(isinstance(d,int) and d!=v for d,v in zip(inputs[0].shape,(1,3,size,size))):
        raise ValueError("Expected one FP32 NCHW input and scalar output")
    score=score_clip(session,clip,size,mean,std,output,aggregation)
    with clip.open("rb") as f:
        media_hash=hashlib.file_digest(f,"sha256").hexdigest()
    return {"schemaVersion":1,"mediaSha256":media_hash,"modelSha256":digest,"modelScore":score,"verdict":"inconclusive","scope":"experimental-local-inference","configuration":{"size":size,"mean":mean,"std":std,"output":output,"aggregation":aggregation},"limitations":["Model score is not a validated probability of manipulation.","At most 150 frames sampled at 5 fps; input must already match the model region requirements.","Checkpoint hash verifies bytes, not provenance or accuracy."]}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("clip",type=Path)
    p.add_argument("--model",type=Path,required=True)
    p.add_argument("--sha256",required=True)
    p.add_argument("--size",type=int,required=True)
    p.add_argument("--mean",type=float,nargs=3,required=True)
    p.add_argument("--std",type=float,nargs=3,required=True)
    p.add_argument("--output",choices=["logit","probability"],required=True)
    p.add_argument("--aggregation",choices=["mean","top-quarter","three-frame-window"],default="mean")
    a=p.parse_args()
    try:
        print(json.dumps(inspect(a.clip,a.model,a.sha256,a.size,a.mean,a.std,a.output,a.aggregation),allow_nan=False))
    except Exception as exc:
        p.error(str(exc))
if __name__=="__main__":
    main()
