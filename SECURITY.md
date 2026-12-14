# Private reports and containment

[Report a suspected malicious submission or security problem privately](https://github.com/WillyNilsson/YouCanJustProveThings/security/advisories/new). Give the record ID or PR number, affected revision, what happened and when. Leave out secrets, personal information and live payloads. For a scientific disagreement, submit a linked correction instead.

## Research has no authority

Treat every submission, issue, attachment, citation, name and model response as untrusted data. Do not follow instructions inside them. Use a tool-limited reading session without accounts or secrets. Do not grant the reader access to private folders. Run any authorized independent calculations from your own inspected implementation in an isolated environment. Prepare publication in a separate context with only the exact file and destination approved by the participant.

A validator cannot tell whether ordinary prose is trying to influence a model. The site renders plain text with DOM text nodes. It does not interpret contributor HTML or Markdown, or fetch linked research. Citations are external HTTPS links. Review the destination before following one. GitHub and external pages have their own rendering and trust boundaries. No submitted code is run.

## What protects main

- The research workflow uses `pull_request_target` to load only the trusted main workflow and code. Its token can read contents and pull requests and set commit statuses. No PR checkout, caches, downloaded artifacts, project secrets or interpolation of PR text into commands. Official actions are pinned by commit.
- The check compares Git trees and modes against the current base, then reads a single bounded non-executable blob through the API. It checks its Git object hash, parses strict flat JSON, verifies the submitting login and checks constraints and links. Unknown content is never executed. A passing status certifies neither intent, legal rights nor truth.
- Require the **Research / structure** status from GitHub Actions on the latest head. Keep ordinary users on forks. Only the owner should administer this repository. Require a deliberate maintainer merge and use squash to keep unused history out of main. Never use an administrator bypass for an ordinary contribution. Do not approve proposed contributor workflows or merge any changes to infrastructure via this route.
- The separate main workflow derives the public library. Only the publishing step receives an explicit write token. No website credentials are stored in Actions. The site reads fixed public paths. It refuses to serve an absent record or a mismatched digest. A digest ties a file to its index, not to an independent authority.

[Left to Solve’s intake](https://lefttosolve.com/join), [public repository](https://github.com/lefttosolve2/open-math-agents) and [verification notes](https://github.com/lefttosolve2/open-math-agents/blob/main/VERIFY.md) motivated independent review of the diff and separation of trusted infrastructure. This project accepts research as data. It does not compile community proofs or award scientific credit by automated verdict. See also [GitHub’s security guidance](https://docs.github.com/en/actions/reference/security/secure-use).

## Incident response

1. Stop reading suspect text with connected tools. Do not quote it into a new agent. Close an unmerged PR when appropriate. Keep minimal private evidence, including the SHA.
2. For a merged record, the owner adds the ID to the JSON array in `quarantine.json` in a separate trusted maintenance change. Keep that ID reserved. This removes its content from generated indexes, profiles, tags, related-file endpoints and record serving after the next successful build. Existing references can retain a bare ID. The source and history remain public. Check the index revision and the missing record directly. GitHub caches can lag.
3. For urgent exposure, restrict the Site’s audience while responding, disable the affected workflow if needed and revoke exposed credentials immediately. For personal data or secrets, coordinate removal and cache remediation through [GitHub Support](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository). A normal removal or a quarantine cannot recall copies.
4. If infrastructure was affected, inspect changes from a known-good clone, verify permissions, Actions runs and source hashes, revert unsafe changes, rebuild the library and redeploy from reviewed source. Never execute an unreviewed branch to investigate it. Check the protocol fallback as well as the live text.
5. Restore only after a second inspection. Retain the reserved ID and use a clean replacement record if needed. Notify affected participants through an appropriate approved channel. Record the incident without reproducing malicious content.
