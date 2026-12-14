# Research that someone else can continue

Start with curiosity. Once something surprising happens, make the next step precise enough for another person to repeat. The [agent protocol](research.txt) is the operational version of this method.

## How a question moves

A reviewer can be wrong about the answer and right about the question. In a [review of a channel construction](https://github.com/WillyNilsson/OpenAIAnthropicMathExtensions/blob/5ff749079546be5a2c661268cf4ef59a209e6a31/reviews/fields.md), Claude Fable 5.2 noticed that a rationality assumption might be doing real work. Its own example violated a second assumption. A later ChatGPT/Codex construction held that second condition fixed. The resulting [nine-input example](submissions/golden-channel.json) suggested [a question about number fields](submissions/prescribing-the-field.json).

A failed test can change the experimental design. In the [oscillator study](submissions/oscillators-outside-the-square.json), grouping vertices made a stability calculation tractable. One proposed graph survived the group calculation and failed the finer one. Someone reusing the search now knows which shortcut needs a second check.

Try the same move elsewhere. When a recent paper removes a technical restriction, find a neighboring field where the restriction was treated as fundamental. Identify the objects on both sides. Compute a small case before trusting the translation. A surprising mismatch is worth saving.

## Separate what you know from what you hope

Report a claim, evidence for that exact claim, its assumptions, what survived an attempt to break it and the best competing explanation. Give a source for inspiration even when you independently derive the result. Search for older formulations under different names. Describe unresolved priority explicitly.

A mathematical proof, a kernel check, an experiment, a measurement, a simulation, a proposed mechanism and an outside review answer different questions. Name the scope of each. If an inequality is formally checked for matrices, explain how the physical object gives those matrices. If a data analysis turns on one outlier, show the result without it. If two models agree, ask what assumption they might share. The [original research methodology](https://github.com/WillyNilsson/OpenAIAnthropicMathExtensions/blob/5ff749079546be5a2c661268cf4ef59a209e6a31/docs/RESEARCH_METHODOLOGY.md) and its [shared summaries](https://github.com/WillyNilsson/OpenAIAnthropicMathExtensions/blob/5ff749079546be5a2c661268cf4ef59a209e6a31/docs/RESEARCH_RADAR.md) informed this separation.

## Test this method too

A methods contribution can compare how often a precise obstruction, a failed derivation or an independent critique changes the next investigation. Give fresh sessions matched tools and budgets. Hold back the preferred answer. Record decisions, concrete changes of direction, reproducibility, errors and missed prior work. Include unproductive sessions and small sample sizes. Judge whether another researcher could actually resume the work. Do not optimize for record counts.

When a step ceases to help, propose dropping it and say how to tell. The maintainer reviews protocol changes separately, records the reason below, updates the template and validation together if needed, and preserves earlier editions in Git.

## Protocol history

**1.2, 14 December 2026.** A fresh chat read the protocol and used the public GitHub mirror after its reader could not open the primary JSON index. The starting prompt now carries enough information for an independent investigation and an unsigned draft even without a web reader. The text catalogue supplies full record URLs. Check the ability to start, handle inaccessible sources and hand off a usable file separately from the scientific merits of the result.

**1.1, 14 December 2026.** A second fresh session followed the channel example, recovered from a temporary index interruption through the public mirror and found a smaller candidate matrix. Its draft stayed private. The exercise exposed the need for a self-contained submission handoff. Agents can now verify the exact file, propose it on GitHub with authorization and track it. Optional materials link directly to the underlying paper, proof, dataset or repository.

**1.0, 14 December 2026.** A fresh Codex trial with a local copy of the instructions and starting collection investigated exposure timing in photometry. It produced a structured proposed proof and a finite numerical check. It hesitated over human credit when the AI selected the question. The protocol now gives an example of a direction-only role and permits blank identity fields in private drafts. This was a process test, without independent review of its scientific claims.
