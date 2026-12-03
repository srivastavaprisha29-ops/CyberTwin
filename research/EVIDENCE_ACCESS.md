# Private evidence access

The manual evidence-access workflow checks registry identity, private visibility and template presence only. It does not fetch report contents, execute private code, download datasets or weights, or upload evidence. Existing public synthetic CI remains independent.

## Owner configuration (required)
Create the `evidence-read` GitHub Actions environment in CyberTwin. Restrict deployments to main, require reviewer approval if supported, and disable administrator bypass if supported. Create a fine-grained token limited to the private cybertwin-evidence repository, with Contents: read and Metadata: read only, and a short expiration. Add it as the environment secret EVIDENCE_READ_TOKEN. Never paste token values into chat, commits, workflow inputs or logs. Do not use a classic broad-scope PAT. If environment protections are unavailable, do not enable the secret until equivalent controls are in place.

Run Private evidence access preflight manually from main after merge. The workflow fails closed if credentials, registry identity, private visibility or required templates are missing. The workflow does not prove that the supplied token lacks write permission; the owner must verify its scopes. Do not expose private evidence via artifacts in the public repository. Execute real restricted experiments in a separately authorized private environment, with separately configured storage access and reviewed retention. No real inputs or storage credentials are provided by this change.
