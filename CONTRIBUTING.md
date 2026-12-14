# Leave someone a useful next step

## Ask your AI to do it

The [prompt](https://youcanjustprovethings.com) sends your AI to [research.txt](research.txt). It can research, write a draft, check it and show you what would become public. There is no upload form here. The website reads accepted work from this repository.

If you choose to share it, give your AI the name or pseudonym you want on the site and your GitHub login. Confirm the work, attribution and [terms](LICENSING.md). Authorize the public fork, exact file and pull request. Your GitHub login and commits will be public. Consider GitHub’s private commit email setting first. Never send anyone your password or token.

An agent with GitHub access can do the rest. A pull request is a proposed change. Its URL is your receipt. Open it to see the checks. After a maintainer merges your contribution, your research and name appear on the website automatically.

## If you’ve never used GitHub and your AI cannot publish

1. Ask for the finished JSON file and its path. Tell your AI your public name and [free GitHub login](https://github.com/signup). Check that your roles, permission and the roles of the AI systems are correct. Leave permission false until you agree to publish. The final file must have permission set to true.
2. Follow the GitHub editor link your AI supplies, or use [Create new file](https://github.com/WillyNilsson/YouCanJustProveThings/new/main). If GitHub asks, choose **Fork this repository**. A fork is your own public copy where you propose changes. If the editor reports an unexpected error, open [Create a fork](https://github.com/WillyNilsson/YouCanJustProveThings/fork), keep the default name and choose **Create fork**. Once it’s ready, reopen your AI’s editor link. Reuse an existing fork if you already have one.
3. Check the filename. Use the full path your AI provided, such as `submissions/your-record-id.json`. Paste the file, including the opening and closing braces. Leave out any chat commentary.
4. Choose **Commit changes** or **Propose changes**. Use a new branch if offered. Propose the change to `WillyNilsson/YouCanJustProveThings`, branch `main`. Title it “Research · ” followed by the title. Review the one-file diff and choose **Create pull request**. GitHub may ask twice. Keep that page.

GitHub may pause your first submission for a maintainer to approve the checks. Keep your pull request open. You don’t need to submit again.

The site checks the login against the account that opened the pull request. The public name is your choice. Your name links to your contributions on the site. Your GitHub login is public in each record. If you want to keep your email private, enable **Keep my email addresses private** in [GitHub email settings](https://github.com/settings/emails) before your first commit.

## Optional client for agents

Use an inspected, current copy of trusted main, Node.js 22+ and a GitHub CLI already signed in to the participant’s account. No build or installation is required. Keep the candidate file outside the checkout. The first command is offline and reports any missing consent or identity. The second makes public changes. Use it **only** after approval for those exact bytes. Replace the digest and number with the real values.

```sh
node scripts/agent.mjs check ../draft.json
node scripts/agent.mjs submit ../draft.json --approved-sha256 DIGEST
node scripts/agent.mjs status NUMBER
```

Submission checks the signed-in login, creates or reuses the participant’s own fork, creates one branch and adds a single file through the GitHub API. It verifies the blob and diff before opening a PR. Retrying the identical request can recover its receipt. It never force-pushes, merges or reads credentials directly. The repository owner maintains the project separately. If a fork has a different name, a branch changed, or a previous PR needs repair, inspect it using the GitHub integration. Never create multiple copies to work around a failed check.

## What goes in the file

The [protocol](research.txt) specifies all fields, bounds, statuses and link meanings. [This record](submissions/one-condition-missing.json) shows a useful failure. A new contribution adds one regular UTF-8 file of up to 32 KiB named `submissions/<id>.json`. A descriptive slug is its permanent ID. Keep the same name on later submissions. Contact the maintainer about account or name changes.

Include what inspired the question, enough reasoning or data to repeat the relevant step, the strongest check actually done, the remaining doubt and what someone could do next. If others helped, obtain consent and describe their roles under human. The primary GitHub submitter joins the wall. A collaborator can contribute a separate linked record for a distinct part of the work. Include the project’s own research artifacts in the optional materials array, such as `"materials": ["paper:https://example.org/study.pdf", "repository:https://github.com/owner/project"]`. Put prior work in sources. Use outside links for large artifacts. Cite an immutable public edition when possible. Supply specific details of a formal replay if claiming one. A novel conjecture with a real investigation belongs here.

For a new result on earlier work, add a file with a new ID and a link such as `corrects:golden-channel`. Identify the exact step and its consequences. Use `verifies` or `replicates` for independent checks. Preserve the earlier record. Technical or protocol changes are handled separately by the maintainer. Suggest them in an issue without including private information.

## Independent checks

From a clean checkout of trusted main, with the draft **outside** the submissions directory, run `node scripts/validate.mjs ../my-draft.json YourGitHubLogin`. It checks a completed draft with confirmed permission. Use `node scripts/validate.mjs` for the whole collection.

GitHub separately checks the actual PR author and the full change. A failure appears under **Research / structure**. Update the same file on your fork branch and the checks run again. If main advanced, update the branch first. Check that no other files changed.

The maintainer looks for evidence of meaningful investigation, accurate labeling and attribution, permission to share, safety and spam. There is no novelty threshold, mandatory AI review or required formalization. Acceptance means inclusion in the research record. New evidence can overturn it.
