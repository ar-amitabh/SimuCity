# Security policy

The current main branch is the supported development version of SimuCity. The public site is a research preview.

Report suspected vulnerabilities via [GitHub private vulnerability reporting](https://github.com/ohi07/SimuCity/security/advisories/new) if available. If private reporting is unavailable, request a private reporting channel via an issue without disclosing the vulnerability. Please do not post exploit details, credentials, or private locations publicly.

Include affected versions, minimal reproduction steps, potential impact and a suggested mitigation if available. Avoid accessing unrelated user data or testing against public infrastructure beyond what is necessary to demonstrate the issue. No bounty or response SLA is promised.

Keep the writable SUMO development server on localhost. The public map API only handles bounded requests to named providers; report anything that bypasses those limits.
