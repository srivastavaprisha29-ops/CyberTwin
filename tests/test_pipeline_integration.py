import csv
import sys
import tempfile
import subprocess
import unittest
from pathlib import Path
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"research"))
from prepare_datasets import prepare, REQUIRED
from frequency_media import benchmark as spectral
from temporal_media import benchmark as temporal
from fusion_media import benchmark as fusion
from calibrate_media import benchmark as calibration
from cross_dataset import benchmark as cross
from selective_media import benchmark as selective

def write(path,rows):
    with path.open("w",newline="") as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]))
        w.writeheader(); w.writerows(rows)
    return path

class PipelineIntegration(unittest.TestCase):
    def test_pipeline(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); inventory=[]
            for i in range(12):
                for label in (0,1):
                    rng=np.random.default_rng(i*2+label)
                    a=rng.integers(30,180,(64,64),dtype=np.uint8)
                    frames=np.stack([a,a,a if not label else 255-a])
                    path=root/f"{i}-{label}.mkv"
                    subprocess.run(["ffmpeg","-v","error","-f","rawvideo","-pixel_format","gray","-video_size","64x64","-framerate","5","-i","pipe:0","-c:v","ffv1",str(path)],input=frames.tobytes(),check=True,timeout=30)
                    inventory.append(dict(dataset="FaceForensics++",compression="fixture",clip_id=f"{i}-{label}",label="manipulated" if label else "genuine",path=str(path),source_ids=str(i),release="synthetic",metadata_ref="generated"))
            splits=prepare(write(root/"inventory.csv",inventory))
            paths=[write(root/(n+".csv"),splits[n]) for n in ("train","calibration","test")]
            self.assertIn("pooled_metrics",spectral(paths,.05))
            self.assertIn("combined_vs_spectral",temporal(paths,.05))
            # Score-interface fixtures deliberately independent of fitted video classifiers.
            scores=[]
            for i,n in enumerate(("train","calibration","test")):
                rows=splits[n]
                scores.append([write(root/f"s{i}-{j}.csv",[{**{k:r[k] for k in ("dataset","compression","clip_id","label")},"score":.8+j*.03 if r["label"]=="manipulated" else .1+j*.03} for r in rows]) for j in range(3)])
            self.assertIn("ablation",fusion(paths,scores,[1,1,1],.05))
            self.assertIn("methods",calibration(paths,[s[0] for s in scores],.05))
            self.assertIn("risk_coverage",selective(paths,scores,.5,.1,.5))
            ext=[{**r,"dataset":"DFDC"} for r in splits["test"]]
            ep=write(root/"external.csv",ext)
            es=write(root/"external-scores.csv",[{**{k:r[k] for k in ("dataset","compression","clip_id","label")},"score":.8 if r["label"]=="manipulated" else .1} for r in ext])
            self.assertIn("DFDC",cross([paths[0],paths[1],ep],[scores[0][0],scores[1][0],es],"FaceForensics++",.05,20)["external"])
            with self.assertRaises(ValueError): fusion([paths[0],paths[0],paths[2]],scores,[1,1,1],.05)
