# Xception baseline protocol

Reference: Rossler et al., FaceForensics++ (ICCV 2019), https://arxiv.org/abs/1901.08971 ; official project https://github.com/ondyari/FaceForensics . The paper uses a two-class Xception classifier fine-tuned for forgery detection, with a face crop. DeepfakeBench https://github.com/SCLBD/DeepfakeBench is an alternative implementation; do not conflate ImageNet initialization with detector weights.

Acquire authorized detector weights from the original project, record exact revision, license, training membership and original SHA-256. Export in the matching upstream architecture using trusted code; avoid untrusted pickle deserialization. Wrap two logits with softmax and select the documented manipulated class, producing one scalar probability per RGB FP32 NCHW input. Check numerical parity against the upstream model on representative crops before acceptance. Use checkpoint-specific resolution and normalization, not guessed defaults. The current adapter accepts an already exported local ONNX model; it does not perform export or face tracking.

Provenance JSON keys: architecture (Xception), source_url, source_revision, license, training_dataset, training_split, original_checkpoint_sha256, sha256 (ONNX digest), export_method, size, mean, std, output (probability), parity_fixture_sha256, training_lineage_sha256, input_region (face_crop).

## Authorized acquisition and execution

1. Request access through the official FaceForensics++ and Celeb-DF projects (https://github.com/yuezunli/celeb-deepfakeforensics). Record applicable terms, release, approval and source revision privately. Do not commit restricted media, credentials or weights.
2. Obtain an authorized detector checkpoint and its documented training membership. If membership cannot be established, do not claim a source-disjoint evaluation.
3. Export using the matching upstream architecture and documented class ordering. Produce an NPZ parity fixture containing FP32 NCHW inputs and upstream probabilities; record its SHA-256.
4. Create training-lineage JSON containing original_checkpoint_sha256, training_dataset, training_split, source_revision and source_ids (list of original source identifiers). Hash it and bind it in provenance.
5. Prepare source-disjoint manifests using research/prepare_datasets.py. Preserve dataset, compression, clip_id, label, path, source_id, source_ids, release, metadata_ref and sha256. Audit derived crop bytes and retain source mapping.

```sh
python research/xception_baseline.py --model detector.onnx --original-checkpoint original.bin --parity-fixture parity.npz --training-lineage training.json --provenance provenance.json --calibration calibration.csv --test test.csv --confirm-face-crops --max-fpr 0.05 > frozen.json
sha256sum frozen.json
python research/reproduce_benchmark.py frozen.json --expected-sha256 REPORT_SHA256 --model detector.onnx --original-checkpoint original.bin --parity-fixture parity.npz --training-lineage training.json --provenance provenance.json --calibration calibration.csv --test test.csv
```

Replace REPORT_SHA256 with the independently recorded digest. Retain the original report, environment versions, source revision and input hashes. A matching replay establishes local reproducibility, not dataset authenticity or scientific acceptance.

Predeclare thresholds using calibration only. Evaluate held-out and external datasets without retuning; report uncertainty and class-specific errors. Proposed targets are AUROC >= 0.90, macro F1 >= 0.85, FPR <= 0.05, ECE <= 0.05 and external AUROC >= 0.80. These are targets, not measured results.

Use derived face-crop video manifests with preserved source IDs. Audit training membership separately; a pretrained FF++ checkpoint must not be evaluated as unseen on arbitrary FF++ splits. Prefer verified unseen Celeb-DF/DFDC splits, after checking cross-dataset overlap. Report AUROC, macro-F1, FPR, recall and score calibration; compare on identical crop inputs. Full-frame comparison is a separate experiment. Hash matching establishes integrity, not publisher authenticity. No real checkpoint or measured accuracy is supplied by this PR.
