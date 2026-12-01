# Xception baseline protocol

Reference: Rossler et al., FaceForensics++ (ICCV 2019), https://arxiv.org/abs/1901.08971 ; official project https://github.com/ondyari/FaceForensics . The paper uses a two-class Xception classifier fine-tuned for forgery detection, with a face crop. DeepfakeBench https://github.com/SCLBD/DeepfakeBench is an alternative implementation; do not conflate ImageNet initialization with detector weights.

Acquire authorized detector weights from the original project, record exact revision, license, training membership and original SHA-256. Export in the matching upstream architecture using trusted code; avoid untrusted pickle deserialization. Wrap two logits with softmax and select the documented manipulated class, producing one scalar probability per RGB FP32 NCHW input. Check numerical parity against the upstream model on representative crops before acceptance. Use checkpoint-specific resolution and normalization, not guessed defaults. The current adapter accepts an already exported local ONNX model; it does not perform export or face tracking.

Provenance JSON keys: architecture (Xception), source_url, source_revision, license, training_dataset, training_split, original_checkpoint_sha256, sha256 (ONNX digest), export_method, size, mean, std, output (probability or logit), input_region (face_crop).

Run python research/xception_baseline.py --model detector.onnx --provenance provenance.json --calibration calibration.csv --test test.csv --confirm-face-crops

Use derived face-crop video manifests with preserved source IDs. Audit training membership separately; a pretrained FF++ checkpoint must not be evaluated as unseen on arbitrary FF++ splits. Prefer verified unseen Celeb-DF/DFDC splits, after checking cross-dataset overlap. Report AUROC, macro-F1, FPR, recall and score calibration; compare on identical crop inputs. Full-frame comparison is a separate experiment. Hash matching establishes integrity, not publisher authenticity. No real checkpoint or measured accuracy is supplied by this PR.
