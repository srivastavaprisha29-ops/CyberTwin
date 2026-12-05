# Local-first release acceptance

Release only after all four PR checks pass at the exact head, the merge is clean, both production push workflows succeed, and the public HTTPS deployment passes the staged browser suite against its actual URL. Verify desktop and mobile, privacy consent and deletion, invalid imports, evidence lifecycle, simulations, inspection and report viewer. Record commit and run IDs. No known critical or high severity unresolved defect in the released scope. Review dependency advisories and document residual risks.

## Scope
Account/recovery remediation, local heuristic inspection, user-reported exposure, file integrity and experimental report viewing. No claim of verified breach discovery, compromise probability, validated deepfake detection or continuous monitoring. These remain unfinished product roadmap items, not release-ready features.

## Security limitations
Browser storage is opt-in and unencrypted, shared by the origin; cross-tab guards are best effort. Meta CSP restricts scripts and connections but permits inline styles; framing protection requires HTTP headers not supplied by this static configuration. Downloads and other origin data are not erased by personal workspace deletion. Use fictional aliases, not secrets. No independent penetration test has been completed.

## Remaining validation
Trusted licensed checkpoint and independent real-media evaluation, external provider authorization and secure server-side integration, cross-browser/manual verification. A local-first milestone does not certify the full CyberTwin vision.
