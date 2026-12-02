import csv
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "research"))
from media_metrics import metrics
from evaluate_media import evaluate, calibrate
from score_onnx import aggregate_scores
from benchmark_onnx import read_source_ids, split_fingerprints

def row(clip, label, score):
    return dict(dataset="fixture", compression="high", clip_id=clip, label=label, score=str(score))

class MediaRegression(unittest.TestCase):
    def test_threshold_and_counts(self):
        rows = [row("a", "genuine", .1), row("b", "manipulated", .5),
                row("c", "genuine", .8), row("d", "manipulated", .2)]
        result = evaluate(rows, .5)["strata"][0]
        self.assertEqual([result[k] for k in ("tp", "fp", "tn", "fn")], [1, 1, 1, 1])

    def test_calibration(self):
        result = calibrate([row("a", "genuine", .2), row("b", "manipulated", .8)], 0)
        self.assertEqual(result["threshold"], .8)
        self.assertEqual(result["recall"], 1)

    def test_invalid_scores_and_duplicates(self):
        for rows in ([row("a", "genuine", float("nan"))],
                     [row("a", "genuine", .2)] * 2):
            with self.assertRaises(ValueError):
                evaluate(rows, .5)

    def test_metrics(self):
        perfect = metrics([row("a","genuine",0),row("b","manipulated",1)], .5)
        for key in ("auroc","macro_f1","balanced_accuracy"):
            self.assertEqual(perfect[key],1)
        self.assertEqual(perfect["score_ece"],0)
        self.assertEqual(perfect["score_brier"],0)
        tied = metrics([row("a","genuine",.5),row("b","manipulated",.5)], .5)
        self.assertEqual(tied["auroc"],.5)
        self.assertAlmostEqual(tied["macro_f1"],1/3)
        self.assertEqual(tied["score_brier"],.25)
        self.assertIsNone(metrics([row("a","genuine",.1)], .5)["auroc"])

    def test_pooling(self):
        scores = [0., 1., 1., 0., 0., 0., 0., 0.]
        self.assertAlmostEqual(aggregate_scores(scores, "mean"), .25)
        self.assertAlmostEqual(aggregate_scores(scores, "top-quarter"), 1.)
        self.assertAlmostEqual(aggregate_scores(scores, "three-frame-window"), 2/3)

    def test_source_and_byte_fingerprints(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            a, b = root / "a", root / "b"
            a.write_bytes(b"same")
            b.write_bytes(b"same")
            self.assertEqual(split_fingerprints([({}, a)]), split_fingerprints([({}, b)]))
            manifest = root / "manifest.csv"
            manifest.write_text("source_id\nsource-a\n", encoding="utf-8")
            self.assertEqual(read_source_ids(manifest), {"source-a"})
            manifest.write_text("source_id,clip_id\n,a\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                read_source_ids(manifest)

if __name__ == "__main__":
    unittest.main()


class DatasetSplitTests(unittest.TestCase):
    def test_connected_sources(self):
        import csv
        import tempfile
        from pathlib import Path
        from prepare_datasets import prepare, REQUIRED
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            inventory=root/"inventory.csv"
            with inventory.open("w",newline="") as f:
                writer=csv.DictWriter(f,fieldnames=REQUIRED)
                writer.writeheader()
                for i in range(12):
                    for label in ("genuine","manipulated"):
                        clip=f"{i}-{label}"
                        (root/clip).write_bytes(clip.encode())
                        writer.writerow(dict(dataset="DFDC",compression="native",clip_id=clip,
                            label=label,path=clip,source_ids=f"source-{i}",release="fixture",metadata_ref="fixture"))
            a=prepare(inventory)
            self.assertEqual(a,prepare(inventory))
            self.assertEqual(sum(map(len,a.values())),24)
            groups=[{r["source_id"] for r in rows} for rows in a.values()]
            for i,g in enumerate(groups):
                for h in groups[i+1:]:
                    self.assertFalse(g & h)
            for rows in a.values():
                self.assertEqual({r["label"] for r in rows},{"genuine","manipulated"})


class XceptionProvenanceTests(unittest.TestCase):
    def test_checkpoint_integrity(self):
        from xception_baseline import validate, digest
        with tempfile.TemporaryDirectory() as tmp:
            model=Path(tmp)/"fixture.onnx"
            model.write_bytes(b"fixture")
            config=dict(architecture="Xception",source_url="https://example.org/model",
                source_revision="fixture",license="fixture",training_dataset="fixture",
                training_split="fixture",sha256=digest(model),original_checkpoint_sha256="a"*64,
                size=299,mean=[.5]*3,std=[.5]*3,output="probability",
                input_region="face_crop",export_method="fixture")
            validate(model,config)
            with self.assertRaises(ValueError):
                validate(model,{**config,"input_region":"full_frame"})
            model.write_bytes(b"changed")
            with self.assertRaises(ValueError):
                validate(model,config)


class FaceTrackingTests(unittest.TestCase):
    def test_association(self):
        from face_tracking import select, bounds, iou
        a=(10,10,40,40)
        b=(12,12,40,40)
        self.assertEqual(select([a]),a)
        self.assertIsNone(select([a,b]))
        self.assertEqual(select([b,(100,100,40,40)],a),b)
        self.assertIsNone(select([a,b],a))
        self.assertIsNone(select([],a))
        self.assertEqual(iou(a,a),1)
        self.assertEqual(bounds((0,0,40,40),100,100),(0,0,60,60))


class FrequencyTests(unittest.TestCase):
    def test_spectral_features(self):
        import numpy as np
        from frequency_media import features
        flat=features(np.full((64,64),128,dtype=np.uint8))
        checker=features((np.indices((64,64)).sum(axis=0)%2*255).astype(np.uint8))
        self.assertEqual(flat.shape,(14,))
        self.assertTrue(np.isfinite(flat).all())
        self.assertTrue(np.isfinite(checker).all())
        self.assertAlmostEqual(flat[9],0)
        self.assertGreater(checker[9],flat[9])
        np.testing.assert_array_equal(checker,features((np.indices((64,64)).sum(axis=0)%2*255).astype(np.uint8)))
        with self.assertRaises(ValueError):
            features(np.zeros((8,8)))


class TemporalTests(unittest.TestCase):
    def test_translation_and_sequence(self):
        import numpy as np
        from temporal_media import align, sequence
        a=np.random.default_rng(42).integers(0,256,(64,64),dtype=np.uint8)
        b=np.roll(a,2,axis=1)
        shift,residual=align(a.astype(float),b.astype(float))
        self.assertEqual(shift,(0,2))
        self.assertEqual(np.max(np.abs(residual)),0)
        static=sequence(np.stack([a,a,a]))
        changed=sequence(np.stack([a,a,255-a]))
        self.assertEqual(static.shape,(41,))
        self.assertTrue(np.isfinite(changed).all())
        self.assertGreater(changed[0],static[0])
        with self.assertRaises(ValueError):
            sequence(a[None])


class FusionTests(unittest.TestCase):
    def test_weighted(self):
        import numpy as np
        from fusion_media import weighted
        x=np.array([[0.,.5,1.],[1.,0.,0.]])
        np.testing.assert_allclose(weighted(x,[1,1,1]),[.5,1/3])
        np.testing.assert_allclose(weighted(x,[0,0,2]),[1,0])
        for w in ([0,0,0],[-1,1,1],[1,float("nan"),1]):
            with self.assertRaises(ValueError):
                weighted(x,w)


class CrossDatasetTests(unittest.TestCase):
    def test_bootstrap(self):
        from cross_dataset import bootstrap
        rows=[dict(dataset="DFDC",compression="raw",clip_id=str(i),source_id=str(i//2),label="genuine" if i%2==0 else "manipulated",score=.1 if i%2==0 else .9) for i in range(8)]
        a=bootstrap(rows,.5,20)
        self.assertEqual(a,bootstrap(rows,.5,20))
        self.assertEqual(a["groups"],4)
        self.assertEqual(a["valid_replicates"],20)
        self.assertEqual(a["intervals"]["auroc"],[1.,1.])
        self.assertEqual(bootstrap(rows[:2],.5,20)["intervals"],{})


class ScientificGateTests(unittest.TestCase):
    def test_zero_numeric_score(self):
        from evaluate_media import evaluate, calibrate
        rows=[dict(dataset="fixture",compression="raw",clip_id="a",label="genuine",score=0.0),dict(dataset="fixture",compression="raw",clip_id="b",label="manipulated",score=1.0)]
        evaluate(rows,.5)
        calibrate(rows,0.)
        rows[0]["score"]=None
        with self.assertRaises(ValueError): evaluate(rows,.5)
    def test_release_gate(self):
        from scientific_gate import failures
        r=dict(scope="real_held_out",checkpoint_verified=True,source_audit_verified=True,training_independence_verified=True,required_regressions_passed=True,auroc=.9,macro_f1=.85,fpr=.05,score_ece=.05,cross_dataset_min_auroc=.8)
        self.assertEqual(failures(r),[])
        self.assertIn("fpr",failures(dict(r,fpr=.051)))
        self.assertTrue(failures(dict(r,scope="synthetic")))
        self.assertTrue(failures({}))


class AuditDefectTests(unittest.TestCase):
    def test_invalid_pooling(self):
        for mode in ("mean","top-quarter","three-frame-window"):
            with self.assertRaises(ValueError): aggregate_scores([],mode)
        with self.assertRaises(ValueError): aggregate_scores([.5],"unknown")

    def test_duplicate_bytes(self):
        from learn_media import run_experiment
        with tempfile.TemporaryDirectory() as d:
            paths=[Path(d)/str(i) for i in range(3)]
            for p in paths: p.write_bytes(b"identical")
            splits=[[(row(str(i),"genuine",0),p)] for i,p in enumerate(paths)]
            with self.assertRaisesRegex(ValueError,"duplicate media bytes"):
                run_experiment(*splits,.05)

    def test_conflicting_labels(self):
        from prepare_datasets import prepare,REQUIRED
        with tempfile.TemporaryDirectory() as d:
            root=Path(d); media=root/"clip"; media.write_bytes(b"same")
            inventory=root/"inventory.csv"
            with inventory.open("w",newline="") as f:
                w=csv.DictWriter(f,fieldnames=REQUIRED); w.writeheader()
                for i,label in enumerate(("genuine","manipulated")):
                    w.writerow(dict(dataset="DFDC",compression="raw",clip_id=str(i),label=label,path=str(media),source_ids=str(i),release="fixture",metadata_ref="fixture"))
            with self.assertRaisesRegex(ValueError,"Conflicting labels"): prepare(inventory)

    def test_invalid_selective_arrays(self):
        from selective_media import evaluate
        for pred,y in (([],[]),([1],[0,1]),([2],[1]),([0],[3])):
            with self.assertRaises(ValueError): evaluate(pred,y)

    def test_invalid_cross_domain_protocol(self):
        from cross_dataset import benchmark
        with self.assertRaises(ValueError): benchmark([],[],"DFDC",.05,20)
        with self.assertRaises(ValueError): benchmark([None]*3,[None]*3,"DFDC",.05,0)


class RawLineageAuditTests(unittest.TestCase):
    def test_independent_group_ids_share_original_source(self):
        with tempfile.TemporaryDirectory() as d:
            a,b=Path(d)/"a.csv",Path(d)/"b.csv"
            a.write_text("source_id,source_ids\ngroup-a,original-1;original-2\n")
            b.write_text("source_id,source_ids\ngroup-b,original-2;original-3\n")
            self.assertEqual(read_source_ids(a)&read_source_ids(b),{"raw-lineage:original-2"})
            b.write_text("source_id,source_ids\ngroup-b,original-3\n")
            self.assertFalse(read_source_ids(a)&read_source_ids(b))
            b.write_text("source_id,source_ids\ngroup-b,;\n")
            with self.assertRaises(ValueError): read_source_ids(b)


class StrictProvenanceTests(unittest.TestCase):
    def test_integrity(self):
        import hashlib
        from audit_provenance import audit
        from prepare_datasets import REQUIRED
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            paths=[]
            rows=[]
            for i in range(2):
                path=root/f"{i}.csv"
                paths.append(path)
                subset=[]
                for j,label in enumerate(("genuine","manipulated")):
                    media=root/f"{i}-{j}.bin"
                    media.write_bytes(f"{i}-{j}".encode())
                    subset.append(dict(dataset="DFDC",compression="raw",clip_id=media.stem,label=label,path=str(media),source_ids=f"s{i}",source_id=f"g{i}",release="fixture",metadata_ref="fixture",sha256=hashlib.sha256(media.read_bytes()).hexdigest()))
                rows.append(subset)
            def write():
                for path,subset in zip(paths,rows):
                    with path.open("w",newline="") as f:
                        w=csv.DictWriter(f,fieldnames=REQUIRED+("source_id","sha256"))
                        w.writeheader()
                        w.writerows(subset)
            write()
            self.assertTrue(audit(paths)["integrity_passed"])
            rows[1][0]["source_ids"]="s0"
            write()
            with self.assertRaisesRegex(ValueError,"overlap"): audit(paths)
            rows[1][0]["source_ids"]="s1"
            rows[1][0]["sha256"]="0"*64
            write()
            with self.assertRaisesRegex(ValueError,"digest"): audit(paths)


class ProvenanceIntegrationTests(unittest.TestCase):
    def test_preflight_blocks_inference_and_lock(self):
        import json
        from unittest.mock import patch
        import xception_baseline
        import baseline_lock
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            for name in ("checkpoint","calibration","test","report"):
                (root/name).write_text("source_id\nlegacy\n")
            config={name:name for name in ("checkpoint","calibration","test","report")}
            with self.assertRaisesRegex(ValueError,"Missing provenance"):
                baseline_lock.snapshot(config,root)
            (root/"provenance").write_text(json.dumps({}))
            args=["xception","--model",str(root/"checkpoint"),"--provenance",str(root/"provenance"),"--calibration",str(root/"calibration"),"--test",str(root/"test"),"--confirm-face-crops","--original-checkpoint",str(root/"checkpoint"),"--parity-fixture",str(root/"checkpoint"),"--training-lineage",str(root/"checkpoint")]
            with patch.object(sys,"argv",args), patch.object(xception_baseline,"validate"), patch.object(xception_baseline.subprocess,"check_output") as infer:
                with self.assertRaises(SystemExit):
                    xception_baseline.main()
                infer.assert_not_called()


class ExportEnforcementTests(unittest.TestCase):
    def test_parity_gate(self):
        from unittest.mock import patch
        from xception_baseline import verify_export, digest
        with tempfile.TemporaryDirectory() as d:
            model,original,fixture=[Path(d)/n for n in ("model","original","fixture")]
            for p in (model,original,fixture): p.write_bytes(p.name.encode())
            config=dict(sha256=digest(model),original_checkpoint_sha256=digest(original),parity_fixture_sha256=digest(fixture),output="probability")
            result=dict(passed=True,model_sha256=digest(model),fixture_sha256=digest(fixture))
            with patch("xception_baseline.check_parity",return_value=result):
                self.assertTrue(verify_export(model,original,fixture,config)["passed"])
            with patch("xception_baseline.check_parity",return_value=dict(result,passed=False)):
                with self.assertRaisesRegex(ValueError,"parity failed"): verify_export(model,original,fixture,config)
            original.write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError,"Original checkpoint"): verify_export(model,original,fixture,config)


class TrainingMembershipTests(unittest.TestCase):
    def test_membership(self):
        import hashlib,json
        from training_lineage import verify
        with tempfile.TemporaryDirectory() as d:
            p,m=Path(d)/"membership.json",Path(d)/"test.csv"
            config=dict(original_checkpoint_sha256="a"*64,training_dataset="DFDC",training_split="train",source_revision="fixture")
            p.write_text(json.dumps(dict(config,source_ids=["train-a"])))
            config["training_lineage_sha256"]=hashlib.sha256(p.read_bytes()).hexdigest()
            m.write_text("source_ids\ntest-a\n")
            self.assertTrue(verify(p,config,[m])["declared_membership_disjoint"])
            m.write_text("source_ids\ntest-a;train-a\n")
            with self.assertRaisesRegex(ValueError,"overlap"): verify(p,config,[m])
            p.write_text("{}")
            with self.assertRaisesRegex(ValueError,"digest"): verify(p,config,[m])


class EvidencePackageTests(unittest.TestCase):
    def test_package(self):
        from evidence_package import package,digest
        with tempfile.TemporaryDirectory() as d:
            inputs={k:Path(d)/k for k in ("model","original_checkpoint","parity_fixture","training_lineage","provenance","calibration","test")}
            for k,p in inputs.items(): p.write_text(k)
            h={k:digest(p) for k,p in inputs.items()}
            report=dict(export_parity=dict(passed=True,model_sha256=h["model"],fixture_sha256=h["parity_fixture"]),training_membership_audit=dict(declared_membership_disjoint=True,membership_sha256=h["training_lineage"]),media_provenance_integrity=dict(integrity_passed=True),checkpoint_provenance=dict(sha256=h["model"],original_checkpoint_sha256=h["original_checkpoint"]),pooled_metrics=dict(candidate=dict(auroc=.9,macro_f1=.85,score_ece=.04,specificity=.96)))
            evidence=package(report,inputs)
            self.assertFalse(evidence["scientific_acceptance"])
            self.assertAlmostEqual(evidence["measured"]["fpr"],.04)
            inputs["model"].write_text("changed")
            with self.assertRaisesRegex(ValueError,"digest mismatch"): package(report,inputs)


class InputConsistencyTests(unittest.TestCase):
    def test_changed_inputs(self):
        from evidence_package import snapshot,verify_snapshot
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            media=root/"media.bin"
            media.write_bytes(b"original")
            inputs={k:root/k for k in ("model","calibration","test")}
            inputs["model"].write_bytes(b"model")
            for k in ("calibration","test"):
                inputs[k].write_text("path\nmedia.bin\n")
            before=snapshot(inputs)
            self.assertTrue(verify_snapshot(before,inputs))
            media.write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError,"inputs changed"): verify_snapshot(before,inputs)
            media.write_bytes(b"original")
            inputs["model"].write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError,"inputs changed"): verify_snapshot(before,inputs)


class EvidenceReplayTests(unittest.TestCase):
    def test_saved_report(self):
        import json
        from evidence_package import package,digest,snapshot
        from verify_evidence import verify
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            inputs={k:root/k for k in ("model","original_checkpoint","parity_fixture","training_lineage","provenance","calibration","test")}
            for k,p in inputs.items(): p.write_text(k)
            (root/"media").write_bytes(b"fixture")
            for k in ("calibration","test"): inputs[k].write_text("path\nmedia\n")
            h={k:digest(p) for k,p in inputs.items()}
            report=dict(export_parity=dict(passed=True,model_sha256=h["model"],fixture_sha256=h["parity_fixture"]),training_membership_audit=dict(declared_membership_disjoint=True,membership_sha256=h["training_lineage"]),media_provenance_integrity=dict(integrity_passed=True),checkpoint_provenance=dict(sha256=h["model"],original_checkpoint_sha256=h["original_checkpoint"]),pooled_metrics=dict(candidate=dict(auroc=.9,macro_f1=.85,score_ece=.04,specificity=.96)),input_consistency=dict(pre_post_match=True,snapshot=snapshot(inputs)))
            report["evidence_package"]=package(report,inputs)
            report=json.loads(json.dumps(report))
            self.assertTrue(verify(report,inputs)["verified"])
            report["pooled_metrics"]["candidate"]["auroc"]=.99
            with self.assertRaisesRegex(ValueError,"package mismatch"): verify(report,inputs)


class BenchmarkReproductionTests(unittest.TestCase):
    def test_rerun(self):
        import json
        from unittest.mock import patch
        from reproduce_benchmark import reproduce,KEYS,SECTIONS
        frozen={k:{} for k in SECTIONS}
        for k in ("baseline_calibration","candidate_calibration"):
            frozen[k]={"max_false_positive_rate":.05}
        frozen["pooled_metrics"]={"candidate":{"auroc":.9,"n":10}}
        inputs={k:Path(k) for k in KEYS}
        with patch("reproduce_benchmark.verify") as verify, patch("reproduce_benchmark.subprocess.check_output",return_value=json.dumps(frozen)) as run:
            self.assertTrue(reproduce(frozen,inputs)["reproduced"])
            self.assertEqual(verify.call_count,2)
            self.assertIn("--max-fpr",run.call_args.args[0])
        fresh=json.loads(json.dumps(frozen))
        fresh["pooled_metrics"]["candidate"]["auroc"]=.8
        with patch("reproduce_benchmark.verify"), patch("reproduce_benchmark.subprocess.check_output",return_value=json.dumps(fresh)):
            result=reproduce(frozen,inputs)
            self.assertFalse(result["reproduced"])
            self.assertIn("/pooled_metrics/candidate/auroc",result["differences"])
