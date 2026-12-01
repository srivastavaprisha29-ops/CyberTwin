# Real dataset ingestion

Obtain authorized local copies under the dataset terms. No downloader or media is included.

- FaceForensics++: https://github.com/ondyari/FaceForensics — use original video IDs for both donor and target when known, and retain compression variants.
- Celeb-DF v2: https://github.com/yuezunli/celeb-deepfakeforensics — use verified original source and donor lineage, not guessed filename mappings.
- DFDC: https://www.kaggle.com/c/deepfake-detection-challenge — use supplied original references and verified additional source lineage. Missing lineage must be resolved or excluded.

Normalize official metadata into CSV columns dataset,compression,clip_id,label,path,source_ids,release,metadata_ref. Labels are genuine/manipulated. Source IDs are semicolon-separated globally consistent identifiers; include all known contributors, and use shared identity identifiers if identity-disjoint evaluation is required. Namespace unrelated identifiers; reconcile known cross-dataset matches. Record release and metadata reference per row. Paths are relative to inventory or absolute.

Run: python research/prepare_datasets.py inventory.csv local-splits --seed 42

Outputs train.csv, calibration.csv, test.csv and provenance.json. Connected components keep shared sources, clip variants and byte-identical files together. Approximate 60/20/20 stratification is not guaranteed; inspect counts before training. Both classes required in every split overall, not necessarily each dataset. No identity recognition or near-duplicate detection is performed. Do not commit private media or generated local paths. For cross-dataset evaluation reserve an entire dataset separately. Official split reproduction requires a separate protocol. This is a normalized inventory adapter, not a native metadata parser for each release.
