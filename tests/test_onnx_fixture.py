import csv
import hashlib
import os
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np
import onnx
from onnx import helper, TensorProto

ROOT = Path(__file__).resolve().parents[1]

class OnnxFixture(unittest.TestCase):
    def test_benchmark_and_leakage(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            model = root / "fixture.onnx"
            graph = helper.make_graph(
                [helper.make_node("ReduceMean", ["input"], ["score"], axes=[1,2,3], keepdims=0)],
                "fixture", [helper.make_tensor_value_info("input", TensorProto.FLOAT, [1,3,16,16])],
                [helper.make_tensor_value_info("score", TensorProto.FLOAT, [1])])
            onnx.save(helper.make_model(graph, opset_imports=[helper.make_opsetid("", 13)], ir_version=9), model)
            latency = json.loads(subprocess.check_output([sys.executable,
                str(ROOT/"research/benchmark_latency.py"),"--model",str(model),
                "--size","16","--warmup","2","--runs","10"],text=True,timeout=60))
            stats = latency["metrics"]
            self.assertEqual(stats["runs"],10)
            self.assertEqual(len(latency["samples_ms"]),10)
            self.assertGreater(stats["p50_ms"],0)
            self.assertLessEqual(stats["p50_ms"],stats["p95_ms"])
            self.assertLessEqual(stats["p95_ms"],stats["p99_ms"])
            self.assertGreater(stats["frames_per_second"],0)
            manifests = []
            for split, levels in (("cal", (30, 220)), ("test", (40, 210))):
                manifest = root / (split + ".csv")
                manifests.append(manifest)
                with manifest.open("w", newline="") as stream:
                    writer = csv.writer(stream)
                    writer.writerow(["dataset","compression","clip_id","label","path","source_id","source_ids","release","metadata_ref","sha256"])
                    for i, level in enumerate(levels):
                        clip = root / f"{split}-{i}.avi"
                        raw = np.full((5,16,16,3), level, dtype=np.uint8).tobytes()
                        subprocess.run(["ffmpeg","-nostdin","-v","error","-f","rawvideo","-pix_fmt","rgb24","-s","16x16","-r","5","-i","pipe:0","-c:v","ffv1",str(clip)], input=raw, check=True, timeout=30)
                        writer.writerow(["DFDC","lossless",clip.stem,("genuine","manipulated")[i],clip.name,clip.stem,clip.stem,"synthetic","generated",hashlib.sha256(clip.read_bytes()).hexdigest()])
            inspect_cmd = [sys.executable,str(ROOT/"research/inspect_clip.py"),str(root/"test-0.avi"),"--model",str(model),"--sha256",hashlib.sha256(model.read_bytes()).hexdigest(),"--size","16","--mean","0","0","0","--std","1","1","1","--output","probability"]
            inspected=json.loads(subprocess.check_output(inspect_cmd,text=True,timeout=60))
            self.assertEqual(inspected["verdict"],"inconclusive")
            self.assertAlmostEqual(inspected["modelScore"],40/255,places=5)
            bad=inspect_cmd.copy()
            bad[bad.index("--sha256")+1]="0"*64
            self.assertNotEqual(subprocess.run(bad,capture_output=True,timeout=30).returncode,0)
            cmd = [sys.executable,str(ROOT/"research/benchmark_onnx.py"),"--calibration",str(manifests[0]),"--test",str(manifests[1]),"--max-fpr","0","--model",str(model),"--size","16","--mean","0","0","0","--std","1","1","1","--output","probability","--require-source-ids","--compare-aggregation"]
            result = json.loads(subprocess.check_output(cmd, text=True, timeout=180))
            self.assertTrue(result["split_audit"]["source_ids_checked"])
            self.assertIn("three_frame_window_vs_top_quarter", result)
            report = root/"report.json"
            report.write_text(json.dumps(result))
            config = root/"config.json"
            config.write_text(json.dumps(dict(checkpoint=model.name,calibration=manifests[0].name,
                test=manifests[1].name,report=report.name,preprocessing={"size":16,"mean":[0,0,0],"std":[1,1,1]},
                aggregation="mean",max_fpr=0,thresholds={"baseline":result["baseline_calibration"]["threshold"],
                "candidate":result["candidate_calibration"]["threshold"]})))
            lock = root/"baseline.json"
            command = [sys.executable,str(ROOT/"research/baseline_lock.py")]
            subprocess.run(command+["freeze",str(config),str(lock)],check=True,timeout=30)
            subprocess.run(command+["verify",str(config),str(lock)],check=True,timeout=30)
            # Exercise the strict wrapper and reproduction with a synthetic scalar model.
            def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
            original=root/"original.bin"
            original.write_bytes(b"synthetic fixture; not Xception weights")
            parity=root/"parity.npz"
            inputs=np.stack([np.full((3,16,16),v,dtype=np.float32) for v in (.25,.75)])
            np.savez(parity,inputs=inputs,probabilities=np.array([.25,.75]))
            lineage=root/"lineage.json"
            metadata=dict(original_checkpoint_sha256=digest(original),training_dataset="synthetic",training_split="fixture",source_revision="fixture")
            lineage.write_text(json.dumps(dict(metadata,source_ids=["unused-training-source"])))
            provenance=root/"provenance.json"
            provenance.write_text(json.dumps(dict(metadata,architecture="Xception",source_url="https://example.invalid/synthetic",license="fixture",sha256=digest(model),size=16,mean=[0,0,0],std=[1,1,1],output="probability",input_region="face_crop",export_method="synthetic ReduceMean fixture",parity_fixture_sha256=digest(parity),training_lineage_sha256=digest(lineage))))
            args=["--model",str(model),"--original-checkpoint",str(original),"--parity-fixture",str(parity),"--training-lineage",str(lineage),"--provenance",str(provenance),"--calibration",str(manifests[0]),"--test",str(manifests[1])]
            frozen=root/"frozen.json"
            frozen.write_text(subprocess.check_output([sys.executable,str(ROOT/"research/xception_baseline.py"),*args,"--confirm-face-crops","--max-fpr","0"],text=True,timeout=180))
            replay=json.loads(subprocess.check_output([sys.executable,str(ROOT/"research/reproduce_benchmark.py"),str(frozen),"--expected-sha256",digest(frozen),*args],text=True,timeout=180))
            self.assertTrue(replay["reproduced"])
            self.assertFalse(replay["scientific_acceptance"])
            if os.environ.get("STRICT_FIXTURE_REPORT"):
                Path(os.environ["STRICT_FIXTURE_REPORT"]).write_text(json.dumps({"scope":"synthetic ReduceMean; not Xception accuracy","reproduction":replay},allow_nan=False))
            report.write_text("{}")
            self.assertNotEqual(subprocess.run(command+["verify",str(config),str(lock)],capture_output=True,timeout=30).returncode,0)
            with manifests[1].open(newline="") as stream:
                reader=csv.DictReader(stream)
                fields=reader.fieldnames
                rows=list(reader)
            rows[0]["source_id"]="cal-0"
            with manifests[1].open("w",newline="") as stream:
                writer=csv.DictWriter(stream,fieldnames=fields)
                writer.writeheader()
                writer.writerows(rows)
            rejected = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
            self.assertNotEqual(rejected.returncode, 0)
            self.assertIn("share source IDs", rejected.stderr)

if __name__ == "__main__":
    unittest.main()
