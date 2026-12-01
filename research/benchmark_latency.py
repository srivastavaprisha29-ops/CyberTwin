"""Measure warmed batch-one ONNX inference, excluding decode and preprocessing."""
import argparse
import hashlib
import json
import os
import platform
import time
from pathlib import Path

def summarize(samples):
    import numpy as np
    if not samples or any(not np.isfinite(x) or x <= 0 for x in samples):
        raise ValueError("Positive finite durations required")
    return {"runs":len(samples), **{f"p{p}_ms":float(np.percentile(samples,p)) for p in (50,95,99)},
            "mean_ms":float(np.mean(samples)), "frames_per_second":1000*len(samples)/sum(samples)}

def main():
    import numpy as np
    import onnxruntime as ort
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--model",type=Path,required=True)
    p.add_argument("--size",type=int,required=True)
    p.add_argument("--warmup",type=int,default=20)
    p.add_argument("--runs",type=int,default=200)
    p.add_argument("--threads",type=int,default=1)
    a=p.parse_args()
    if not 1<=a.size<=512 or not 1<=a.threads<=64 or not 1<=a.runs<=10000 or not 0<=a.warmup<=10000:
        p.error("Invalid benchmark configuration")
    opts=ort.SessionOptions()
    opts.intra_op_num_threads=a.threads
    opts.inter_op_num_threads=1
    opts.execution_mode=ort.ExecutionMode.ORT_SEQUENTIAL
    start=time.perf_counter_ns()
    session=ort.InferenceSession(str(a.model),sess_options=opts,providers=["CPUExecutionProvider"])
    startup=(time.perf_counter_ns()-start)/1e6
    inputs=session.get_inputs()
    shape=(1,3,a.size,a.size)
    if len(inputs)!=1 or inputs[0].type!="tensor(float)" or len(inputs[0].shape)!=4 or any(isinstance(d,int) and d!=s for d,s in zip(inputs[0].shape,shape)):
        p.error("Expected one FP32 NCHW input")
    tensor=np.random.default_rng(42).random(shape,dtype=np.float32)
    feed={inputs[0].name:tensor}
    for _ in range(a.warmup):
        session.run(None,feed)
    samples=[]
    for _ in range(a.runs):
        start=time.perf_counter_ns()
        session.run(None,feed)
        samples.append((time.perf_counter_ns()-start)/1e6)
    with a.model.open("rb") as f:
        digest=hashlib.file_digest(f,"sha256").hexdigest()
    print(json.dumps({"scope":"session.run only; synthetic tensor; batch one",
        "model_sha256":digest,"shape":shape,"warmup":a.warmup,"threads":a.threads,
        "session_startup_ms":startup,"provider":session.get_providers(),
        "environment":{"platform":platform.platform(),"machine":platform.machine(),
        "processor":platform.processor(),"logical_cpus":os.cpu_count(),"python":platform.python_version(),
        "onnxruntime":ort.__version__,"numpy":np.__version__},
        "metrics":summarize(samples),"samples_ms":samples},indent=2))

if __name__=="__main__":
    main()
