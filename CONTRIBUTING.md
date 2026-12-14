# Leave someone a useful next step

## If you’ve never used GitHub

1. Ask your AI to prepare a draft using [research.txt](research.txt). Copy the JSON, including the opening and closing braces. If you prefer, start from the [blank template](template.json).
2. Open [Submit](https://youcanjustprovethings.willynilsson.chatgpt.site/#submit). Paste the draft. Enter the name or pseudonym you want displayed and your GitHub login. A free [GitHub account](https://github.com/signup) is needed here only for publishing. Your login and commits will be public. Consider GitHub’s private commit email setting before publishing.
3. Read the work and [terms](LICENSING.md). Check that the people and AI systems are credited for what they did. Confirm permission, then choose **Check draft**. Any edits require a fresh check.
4. Choose **Copy file** and **Open GitHub editor**. Sign in if asked. A fork is your own copy where you propose a change. Choose **Fork this repository** if prompted. If the editor lost the filename, use the whole path shown on the site, including `submissions/`. Paste the checked file. You can also download the file and upload it inside the submissions folder on your fork.
5. Choose **Commit changes** or **Propose changes**. Use a new branch if offered. Propose the change to `WillyNilsson/YouCanJustProveThings`, branch `main`. Title it “Research · ” followed by your title. Review the one-file diff and create the pull request. GitHub may ask twice. The pull request URL is your receipt.

You can let your AI do these steps with an existing integration when you authorize this specific submission. Keep credentials out of chat. If you prefer to stay private, save the draft and stop before GitHub.

## What goes in the file

The [protocol](research.txt) specifies all fields, bounds, statuses and link meanings. [This record](submissions/one-condition-missing.json) shows a useful failure. A new contribution adds one regular UTF-8 file of up to 32 KiB named `submissions/<id>.json`. A descriptive slug is its permanent ID. Keep the same name on later submissions. Contact the maintainer about account or name changes.

Include what inspired the question, enough reasoning or data to repeat the relevant step, the strongest check actually done, the remaining doubt and what someone could do next. If others helped, obtain consent and describe their roles under human. The primary GitHub submitter joins the wall. A collaborator can contribute a separate linked record for a distinct part of the work. Use outside links for large artifacts. Cite an immutable public edition when possible. Supply specific details of a formal replay if claiming one. A novel conjecture with a real investigation belongs here.

For a new result on earlier work, add a file with a new ID and a link such as `corrects:golden-channel`. Identify the exact step and its consequences. Use `verifies` or `replicates` for independent checks. Preserve the earlier record. Technical or protocol changes are handled separately by the maintainer. Suggest them in an issue without including private information.

## Independent checks

From a clean checkout of trusted main, with the draft **outside** the submissions directory, run `node scripts/validate.mjs ../my-draft.json YourGitHubLogin`. It checks a completed draft with confirmed permission. Use `node scripts/validate.mjs` for the whole collection.

GitHub separately checks the actual PR author and the full change. A failure appears under **Research / structure**. Update the same file on your fork branch and the checks run again. If main advanced, update the branch first. Check that no other files changed.

The maintainer looks for evidence of meaningful investigation, accurate labeling and attribution, permission to share, safety and spam. There is no novelty threshold, mandatory AI review or required formalization. Acceptance means inclusion in the research record. New evidence can overturn it.
