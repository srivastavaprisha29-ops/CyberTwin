# Independent account recovery risk evaluation

Status: proposed protocol; no observed dataset acquired.

## Target
Predict whether an account requires urgent remediation under a preregistered rubric, not whether it will be compromised. Actual compromise prediction requires longitudinal outcome data and a separate study.

## Collection
Recruit consenting adult participants or authorized organizational reviewers. Use pseudonymous account aliases, criticality, MFA category, password reuse category (never passwords), and authorized recovery dependency relationships. Never collect credentials, tokens, email addresses, recovery codes or raw account screenshots. Keep source and participant identifiers pseudonymous. Obtain institutional approval where applicable and record consent, retention and withdrawal procedures before collection.

## Labeling
Two independent reviewers blinded to model scores classify each case urgent, routine or uncertain using a rubric frozen before collection. Urgent means a documented weakness requiring prioritized remediation given account impact and recovery dependencies. Record rationale and rubric version. A third reviewer adjudicates disagreements; unresolved cases remain uncertain and are excluded from binary evaluation with counts and reasons reported. Report pre-adjudication agreement and Cohen's kappa. Do not derive labels from CyberTwin's own rules.

## Splits
Assign whole participants and shared source groups to train, calibration or test before model fitting. Keep linked recovery graphs together. Freeze test labels and do not tune against test results. Record exact evidence hashes and provenance. Target at least 30 independent test groups as a provisional floor, not a power calculation; determine actual sample size using pilot variance and prespecified effect size.

## Baselines
Compare prevalence-only probabilities estimated from training labels, a preregistered direct-dependency heuristic, and a train-only fitted logistic model. Evaluate all on identical held-out observations. Report Brier loss, calibration, macro F1, recall, false-positive rate, paired cluster intervals and uncertain-case coverage.

## Release
No synthetic or self-labeled dataset establishes real-world accuracy. Record source permissions, reviewer independence, split manifest, model version, and exclusions. Publish aggregate metrics only unless explicit permission allows sharing deidentified records.
