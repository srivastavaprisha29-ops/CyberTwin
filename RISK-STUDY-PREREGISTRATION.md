# Independent recovery-risk study: proposed preregistration

Status: draft for supervisor and ethics review; not approved or registered. No participant recruitment or data collection is authorized by this document.

## Research question
Does transitive recovery dependency information improve held-out urgent-remediation classification compared with direct dependencies? This is a reviewer-defined remediation target, not actual compromise prediction.

## Primary endpoint
Paired difference in Brier loss (transitive logistic minus direct logistic) on the same held-out accounts. Negative favors transitive. Prespecify a practically meaningful difference of 0.005 as a provisional proposal; confirm before collecting confirmatory data. Use participant/source connected components as bootstrap units, with 4,000 replicates and seed 42. Report a two-sided 95% interval. Claim improvement only if its upper bound is below -0.005. Report row-weighted estimand and group sizes.

## Recruitment and governance
Obtain supervisor and applicable institutional ethics approval before recruitment. Adults only, voluntary consent, no coercion. Use only authorized account relationships. Never collect account names, credentials, email addresses, tokens, screenshots or recovery codes. Store pseudonymous exports in access-controlled institutional storage, not this public repository. Approve retention, withdrawal cutoff and deletion procedures before recruitment. Do not publish participant-level graphs without explicit approval.

## Pilot and sample size
Use a separate approved pilot to estimate group-level variability, class prevalence, group sizes and unresolved-label rates. Exclude pilot participants and linked sources from confirmatory data. Determine sample size by simulation of the planned clustered analysis under the prespecified effect, targeting at least 80% power. Thirty independent test components is a provisional minimum, not evidence of adequate power. Freeze the recruitment target and stopping rule before confirmatory collection; no outcome-dependent stopping.

## Review and analysis
Freeze a supervisor-approved rubric before collection. Two independent reviewers blinded to model outputs and each other's labels classify urgent, routine or uncertain; a third adjudicates disagreement. Record rubric version and rationale separately in restricted storage. Report pre-adjudication agreement, kappa and quarantined cases. Keep whole connected participant/source groups in one split; freeze test manifest before fitting. Use training-only grouped regularization selection, calibration-only probability calibration and ablation. Primary comparison uses raw logistic predictions; calibrated comparisons and subgroup analyses are secondary and exploratory unless separately prespecified. Report prevalence baseline, direct and graph policy coverage, macro F1, recall, false-positive rate, Brier and calibration. Do not tune on test results.

## Execution gates
- [ ] Supervisor and ethics approval, consent materials, retention and withdrawal policy.
- [ ] Frozen rubric and reviewer training.
- [ ] Separate pilot and documented sample-size justification.
- [ ] Frozen confirmatory protocol, code revision and split manifest.
- [ ] Independent collection and review completed.
- [ ] Locked analysis executed once; deviations documented.
- [ ] Aggregate results and limitations reviewed before publication.

The existing benchmark is engineering infrastructure. Its synthetic fixtures, consent attestations and hashes do not establish participant authenticity, reviewer independence or empirical accuracy. Verify that the implementation matches this protocol before locking the analysis.
