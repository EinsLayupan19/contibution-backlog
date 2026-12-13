# Backlog handoff

A later run should be able to decide whether an item still applies without rediscovering it. Add the handoff to the backlog location the user or project already uses. If there is no shared location, include it in the handoff message.

## What to record

- Repository, target branch, and the exact revision reviewed.
- Each remaining item's user impact, evidence location, proposed scope, and acceptance check. Use links to issues or paths in the pinned revision where available.
- For an investigation, the missing observation and a specific next check. For a blocked item, the dependency or decision that would unblock it.
- Landed commits with their verification results. Record declined or duplicate candidates briefly when a future run would otherwise rediscover them.

For example, "Export shows the previous filter after the user changes it" is ready once there is a repeatable sequence and a check that inspects the exported file. The fix and its regression test belong in the same item. "Export might be slow" stays an investigation until a representative input and a measured baseline are available.

## Resume a run

1. Refresh the destination revision and the daily count, if a target applies.
2. Match recent work to the candidate behavior and its acceptance check. Close items the new revision already fixes, even if the commit uses different wording.
3. Repeat checks for items affected by recent changes or stale evidence. Keep still-relevant evidence and update its referenced revision.
4. Pick the highest-ranked ready item that fits the current authorization and remaining budget.

## When the branch moves during delivery

Compare the latest revision with the base that was reviewed. If the new revision already satisfies the acceptance check, record that revision and close the candidate as already landed. If the new commits change the same behavior or the test setup, review the overlap and re-run the affected checks against the new base. Preserve other contributors’ changes and use the repository’s normal integration workflow.

For example, if a teammate lands a matching export fix while a candidate is being prepared, run the candidate’s export check on the new revision. A passing check closes the candidate. An unrelated change still needs its own verification against the base that will receive it.
