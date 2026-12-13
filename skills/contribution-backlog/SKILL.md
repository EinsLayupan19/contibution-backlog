---
name: contribution-backlog
description: Build a ranked backlog of useful, independently reviewable changes for a repository. Use when asked what to contribute next, how to turn repository findings into commit-sized work, or how to plan a daily contribution run.
---

# Contribution Backlog

Start with the requested repository and its current base revision. Read its contributor instructions and find the normal way to run and test it. Use the user's target and scope. A request for a backlog authorizes investigation and planning. Implement, commit, or push when the request authorizes that step.

## Find useful work

- Check open issues, recent commits, relevant code, and existing tests. Look for reproducible defects, missing coverage for real behavior, failing project checks, and documentation that disagrees with the project. Use the sources available and disclose material gaps.
- Confirm the signal with the cheapest useful check. Reproduce a bug through the ordinary entry point when practical. For a coverage or documentation gap, identify the existing behavior and show where the check or explanation is missing.
- Compare candidates with recent work and each other. Group a fix, its regression test, and directly affected documentation together. Keep changes separate when each can be reviewed, verified, and reverted independently.
- Rank by user impact, strength of evidence, effort, and dependencies. Keep uncertain leads as investigations with a next check. Put blocked work behind candidates that can be completed now.

For a monorepo, [match the review and checks to the affected packages](references/review-checks.md#monorepos).

## Prepare the backlog

For each ready change, give a short title, the evidence and location, the intended behavior, and a concrete acceptance check. Name any dependency or permission needed before work starts. A good item gives a reviewer enough information to reproduce or verify the result.

When a daily target is given, treat it as a ceiling for this run. Check what has already landed in the requested repository or set of repositories using the requested time zone and author when those details are available. Deduct verified work from the target and continue planning if it is already met. Keep the number of changes landed separate from any external profile or dashboard total that you cannot confirm.

For a backlog that will be resumed in a later session or scheduled run, use the [handoff guide](references/backlog-handoff.md) to preserve the candidate evidence and decide which checks to repeat.

In a checkout with Node.js and Git available, you can use [the optional tally script](scripts/count-landed.mjs) when the author email, base ref, and time zone are known. It reads the local ref, so check that it matches the intended destination first. Use the returned commit IDs as evidence for the count. A partial history can establish a lower bound for landed work.

## Deliver when authorized

Use a [direct smoke check](references/review-checks.md#repositories-without-a-test-suite) when the project has no runnable suite. When a required check is already failing, [compare the baseline and proposed change](references/review-checks.md#failing-or-inconsistent-checks).

Take the highest-ranked ready item. Review the diff and run its acceptance check plus the repository's relevant checks. Record the result against the revision that was tested. Recheck the destination before publishing and confirm the resulting revision afterward. Follow the project's branch and review rules. If an item fails or becomes blocked, resolve it within scope or record the blocker and move to another ready item.

Stop when the day's target has been met, the ready work is exhausted, or the remaining work needs a decision. Report the actual count and the next useful candidates. Keep the work grouped by the changes that make sense to ship together.
