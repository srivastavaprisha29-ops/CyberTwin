# CyberTwin product roadmap

Purpose: a privacy-first personal security twin, not an academic deliverable. Research utilities remain optional internal validation tools.

## Source audit
The README and landing page describe a broader vision than the current Pages manifest. The deployed demo includes illustrative scoring, local account assessment, file hashes and JPEG distortion experiments. The recovery editor and JSON dashboard exist in source with graph reachability, cycles and contextual remediation, but were omitted from the Pages manifest. This branch stages those tools and adds a staged-site navigation test. CI and live deployment verification are required. The original assessment uses direct dependencies and a separate action schema. The media forensic research pipeline is not certified as a deployed user-facing detector by this audit. Live discovery, exposure providers, phishing analysis and continuous monitoring are not established by the inspected files.

## Target architecture
Local-first browser workspace -> versioned identity/account graph -> evidence records with source, freshness and uncertainty -> deterministic remediation engine -> prioritized actions and defensive what-if simulation -> local report and history. Optional media inference runs in a separate bounded worker or local service with model provenance. Optional external integrations use explicit authorization, scoped credentials in a server-side adapter, rate limits and deletion controls. Never embed secrets in static Pages. No arbitrary third-party identity enumeration. No aggregate compromise probability without suitable validation.

## Execution order
A. Deployment integrity: explicit public asset allowlist, staged navigation and functional tests, truthful feature labels, verify production.
B. Unified twin: canonical schema, validated import/export, migrate assessment and recovery editor without losing reuse groups or unknown states, shared action plan, graph accessibility, local persistence opt-in and deletion.
C. Defensive intelligence: dependency failure impact and remediation what-if comparisons; local URL/message warning signals without fetching suspicious links; user-supplied exposure evidence with provenance and freshness.
D. Media forensics: audit actual offline pipeline and model availability, connect verified inference to UI, resource limits, inconclusive results, independent licensed benchmark and compression robustness. Hash equality is not authenticity.
E. Workspace polish: consistent visual system, keyboard/mobile flows, actionable reports, history, threat model, security and privacy regression tests, performance budgets.
F. Optional external services: authorized breach/domain checks, secure server adapter, monitoring and notifications. Defer credentials, paid providers, infrastructure provisioning and dataset licensing/downloads until automated work is exhausted.

## Release gates
Every advertised capability works from deployed UI; no broken links or placeholder results; deterministic tests and browser checks pass; imports are bounded and validated; no secret collection; unknown evidence stays unknown; model claims match independent evaluation; external integrations are disabled until configured. Academic approval is not a product release requirement for local software, but human-subject research must not proceed without applicable clearance.

This is an initial source-based audit, not an exhaustive repository inventory or independent live-site certification. Review media and other modules in subsequent batches before assigning completion percentages.
