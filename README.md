# Contribution Backlog

An Agent Skill that turns a repository review into a backlog of useful changes. Each item comes with evidence, an intended outcome, and a check a reviewer can run.

## Install

With Node.js 22.20 or later, run this from the project you want to work on:

```sh
npx skills add EinsLayupan19/contibution-backlog --skill contribution-backlog
```

Choose your agent when prompted. The skill uses the tools already available to that agent, including the project’s existing test commands.

## Use it

Plan a backlog:

> Use the Contribution Backlog skill to review this repository. Find up to ten changes worth making and give me a concrete acceptance check for each.

Work through a batch:

> Use the Contribution Backlog skill to find and implement up to five independent improvements. Review the diffs and run the project’s tests. Make a focused commit for each verified improvement.

If you want the agent to push, name the repository and destination branch in your request. Set a per-run or daily limit when the number of changes matters.

## Example backlog item

| Field | Example |
| --- | --- |
| Change | Preserve a selected sort order after reloading the page |
| Evidence | Reloading the list resets a previously saved choice |
| Acceptance check | Choose a sort order, reload, and confirm the choice and displayed order are restored |
| Commit scope | Restore the saved setting and add the regression test |

Open [the skill instructions](skills/contribution-backlog/SKILL.md) to see how candidates are identified, ranked, and verified. The package follows the [Agent Skills specification](https://agentskills.io/specification).
