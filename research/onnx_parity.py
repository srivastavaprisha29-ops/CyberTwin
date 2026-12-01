"""Compare ONNX probabilities to independently exported upstream reference vectors."""
import argparse
import hashlib
import json
from pathlib import Path

def check(model, fixture, tolerance=1e-5):
    import numpy as np
    import onnxruntime as ort
    if not 0<tolerance<=.001:
        raise ValueError("Invalid tolerance")
    with np.load(fixture,allow_pickle=False) as data:
        inputs=data["inputs"]
        expected=data["probabilities"]
    if inputs.dtype!=np.float32 or inputs.ndim!=4 or inputs.shape[1]!=3 or len(inputs)<2 or expected.shape!=(len(inputs),) or not np.isfinite(inputs).all() or not np.isfinite(expected).all() or not ((expected>=0)&(expected<=1)).all():
        raise ValueError("Invalid upstream reference fixture")
    session=ort.InferenceSession(str(model),providers=["CPUExecutionProvider"])
    actual=[]
    for frame in inputs:
        output=session.run(None,{session.get_inputs()[0].name:frame[None]})
        if len(output)!=1 or output[0].size!=1:
            raise ValueError("Expected one scalar probability")
        actual.append(float(output[0].item()))
    actual=np.asarray(actual)
    if not np.isfinite(actual).all() or not ((actual>=0)&(actual<=1)).all():
        raise ValueError("Invalid ONNX probabilities")
    error=float(np.max(np.abs(actual-expected)))
    return dict(passed=error<=tolerance,max_absolute_error=error,tolerance=tolerance,samples=len(actual),model_sha256=hashlib.sha256(model.read_bytes()).hexdigest(),fixture_sha256=hashlib.sha256(fixture.read_bytes()).hexdigest())

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("model",type=Path)
    p.add_argument("fixture",type=Path)
    a=p.parse_args()
    result=check(a.model,a.fixture)
    print(json.dumps(result,indent=2))
    if not result["passed"]: raise SystemExit(1)

if __name__=="__main__":
    main()
