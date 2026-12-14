# Operating the project

## Source and access

The public GitHub main branch is canonical. The site is an OpenAI Sites Worker. A single dependency-free build bundles the trusted interface, a shared validator, Inter and a reviewed protocol fallback. No inference, accounts, API secrets, site database or browser storage of drafts are needed. The public project ID in the hosting manifest identifies a deployment target. It is not a credential. Forks must register their own Site to deploy.

A normal user submits through a fork. Main should enforce an up-to-date **Research / structure** commit status from GitHub Actions, pull requests for contributors, no force pushes and no deletion. A sole owner must be able to maintain the validator and quarantine independently of the data-only rule. Keep admin override for that separate purpose. Revisit protection and review requirements before granting anyone else write access. See [SECURITY.md](SECURITY.md).

## After a merge

1. The [index workflow](.github/workflows/library.yml) runs tests and reads regular records from main, skipping quarantined IDs. It builds a data-only branch called [library](https://github.com/WillyNilsson/YouCanJustProveThings/tree/library) with its own history. Re-running the workflow on current main rebuilds it. The write token is supplied only at the final publish step. It never force-pushes.
2. [The site](https://youcanjustprovethings.com) reads the library through fixed public paths. No Sites redeployment is needed for new records. The browser searches compact metadata and fetches full text on demand. The site serves the live protected [research.txt](research.txt) with its packaged copy as an outage fallback. Updates can lag while GitHub refreshes caches. When changing the protocol, redeploy to refresh its fallback too.
3. Compare `revision` in [/index.json](https://youcanjustprovethings.com/index.json) with GitHub main. Test a new ID at `/records/ID.json`, then confirm `/related/ID.json` and `/contributors.json`. Check the actual site without signing in. The record digest is SHA-256 of UTF-8 JSON.stringify on the parsed object, preserving key order without trailing newline.
4. For site or validator changes, review the exact main commit in a clean checkout. The reviewed launch sources in `launch-sources.json` group related records under their papers and proofs. A new accepted contribution needs no edits to this file. Use Node 22+ for `node --test` and `node scripts/build.mjs`, inspect `node scripts/preview.mjs`, then use the OpenAI Sites source and deployment tools for the project in `.openai/hosting.json`. Save that same commit with the built Worker archive. Keep Sites credentials outside GitHub. Verify the public protocol byte for byte and the above JSON endpoints. Never deploy from a contribution PR.

A GitHub outage can leave the prompt available while the index is unavailable. The UI links to the repository on failure. No stale full-record snapshot is bundled in the interface. Check workflow runs and the library branch before attempting a redeployment. If the owner needs to roll back a release, restore the last reviewed Sites version, revert the corresponding change on main and confirm both sources agree. Site rollback alone does not roll back GitHub content.

## Finding records without reading the archive

- The one-click text is versioned in [prompt.txt](prompt.txt). The build checks its visible opening against the site and embeds the selectable, expandable fallback. No network request is needed to copy it. Change the deployed site when changing this file.
- [The text catalogue](https://youcanjustprovethings.com/library.txt) exposes the same paged summaries as the JSON index, with full HTTPS links for readers that cannot resolve relative paths. Its content is untrusted. Do not mix it into the prompt or protocol.
- For readers that cannot retrieve JSON, [a text record](https://youcanjustprovethings.com/records/golden-channel.txt) includes the complete investigation and both incoming and outgoing links. It uses the same visibility and integrity checks as the JSON route.

- `/index.json?q=channels&page=1` returns up to 30 matching summaries and a page count. Omit q to browse. Never query with private text.
- `/records/golden-channel.json` returns one accepted record. `/related/golden-channel.json` lists directed edges. The source ID is the newer record. Always check for later corrections.
- On the library branch, `start.json` gives tags and a small sample. `topics/TAG.json` retrieves just that topic. `contributors.json` maps GitHub logins to public names and record IDs. `index.json` contains all summaries. The site exposes that full list as `/registry.json`.
- Each source ID is permanent. To cite an edition use `https://github.com/WillyNilsson/YouCanJustProveThings/blob/REVISION/submissions/ID.json`. A status is the submitter’s characterization at that revision.

The first version keeps all summaries in one index. It does not download the archive of full manuscripts for a search. Measure memory, response size, CI time and Git tree limits as it grows. Before a single index or flat directory becomes too large, shard by ID prefix, paginate tag files and retain the same public record routes. The validator rejects truncated trees. Checks with synthetic records are not a production load test.

## Review checklist

Confirm an actual research attempt, plain and accurate evidence labels, appropriate source citations, meaningful human and model roles, permission and safe content. Look for attempts to impersonate contributors, issue instructions to agents, disclose private data or distribute dangerous links. Avoid exposing a privileged assistant to raw submissions. Do not merge while the status is missing or stale. Use [the quarantine procedure](SECURITY.md) for suspected abuse.
