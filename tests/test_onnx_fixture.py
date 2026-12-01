import csv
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
                    writer.writerow(["dataset","compression","clip_id","label","path","source_id"])
                    for i, level in enumerate(levels):
                        clip = root / f"{split}-{i}.avi"
                        raw = np.full((5,16,16,3), level, dtype=np.uint8).tobytes()
                        subprocess.run(["ffmpeg","-nostdin","-v","error","-f","rawvideo","-pix_fmt","rgb24","-s","16x16","-r","5","-i","pipe:0","-c:v","ffv1",str(clip)], input=raw, check=True, timeout=30)
                        writer.writerow(["fixture","lossless",clip.stem,("genuine","manipulated")[i],clip.name,clip.stem])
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
            report.write_text("{}")
            self.assertNotEqual(subprocess.run(command+["verify",str(config),str(lock)],capture_output=True,timeout=30).returncode,0)
            manifests[1].write_text(manifests[1].read_text().replace("test-0\n","cal-0\n"))
            rejected = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
            self.assertNotEqual(rejected.returncode, 0)
            self.assertIn("share source IDs", rejected.stderr)

if __name__ == "__main__":
    unittest.main()
