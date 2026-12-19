# Contribution Backlog

An Agent Skill that turns a repository review into a backlog of useful changes. Each item comes with evidence, an intended outcome, and a check a reviewer can run.

## Install

With Node.js 22.20 or later, run this from the project you want to work on:

```sh
npx skills add EinsLayupan19/contibution-backlog --skill contribution-backlog
```

### Supported agents

Use the command for your agent, or run the interactive install above to choose from the [full list of supported agents](https://github.com/vercel-labs/skills/blob/main/docs/agents.md).

| Agent | Install command |
| --- | --- |
| **Codex** | `npx skills add EinsLayupan19/contibution-backlog --skill contribution-backlog --agent codex` |
| **Gemini CLI** | `npx skills add EinsLayupan19/contibution-backlog --skill contribution-backlog --agent gemini-cli` |
| **Claude Code** | `npx skills add EinsLayupan19/contibution-backlog --skill contribution-backlog --agent claude-code` |
| **Cursor** | `npx skills add EinsLayupan19/contibution-backlog --skill contribution-backlog --agent cursor` |
| **GitHub Copilot** | `npx skills add EinsLayupan19/contibution-backlog --skill contribution-backlog --agent github-copilot` |

Open your agent from the project where you installed the skill. The examples below work across these agents.

### Pin an installation

For a shared workflow or a repeatable run, use the full commit SHA of the skill version you reviewed. This example pins an earlier published revision.

```sh
npx skills add EinsLayupan19/contibution-backlog@129a2a46cd398a2e4e9e46fa3ff4c03304247ec9 --skill contribution-backlog --agent codex
```

Check the recorded source commit in `skills-lock.json`. Update the pin after reviewing a newer revision. [Skills CLI install reference](https://github.com/vercel-labs/skills/blob/main/docs/commands.md)

### Manual installation

Download or clone this repository. Copy the entire [`skills/contribution-backlog` folder](skills/contribution-backlog) into the project directory your agent reads.

| Agent | Copy the folder into |
| --- | --- |
| Codex, Gemini CLI, Cursor, GitHub Copilot | `.agents/skills/` |
| Claude Code | `.claude/skills/` |

For example, Codex should find the entry point at `.agents/skills/contribution-backlog/SKILL.md`. Open a new session from that project to use the skill.

### Check that your agent found the skill

Open the agent from the project where it was installed.

| Agent | Discovery check |
| --- | --- |
| Codex | Start a new session and select `$contribution-backlog` in the prompt. [Codex Skills](https://developers.openai.com/codex/skills) |
| Gemini CLI | Run `/skills list` in the session. [Gemini CLI skills](https://geminicli.com/docs/cli/skills/) |
| Claude Code | Use `/contribution-backlog` from the project. [Claude Code skills](https://code.claude.com/docs/en/skills) |
| Cursor | Look for the skill in the Agent slash-command menu. [Cursor Agent Skills](https://cursor.com/changelog/2-4) |
| GitHub Copilot CLI | Run `copilot skill list` from the project. [Copilot CLI skills](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills) |

## Use it

Plan a backlog:

> Use the Contribution Backlog skill to review this repository. Find up to ten changes worth making and give me a concrete acceptance check for each.

Work through a batch:

> Use the Contribution Backlog skill to find and implement up to five independent improvements. Review the diffs and run the project’s tests. Make a focused commit for each verified improvement.

If you want the agent to push, name the repository and destination branch in your request. Set a per-run or daily limit when the number of changes matters.

## Count work already landed

From a Git checkout, run the optional helper with Node.js and Git. Use a ref you have confirmed is current and pass each email address used to author the work.

```sh
node /path/to/contribution-backlog/scripts/count-landed.mjs --ref origin/main --author-email dev@example.com --time-zone America/New_York --target 10
```

Use `--date YYYY-MM-DD` to inspect a past day. The output includes the resolved revision, matching non-merge commit IDs, and the work remaining against the target. This is a local Git tally. GitHub applies its own [profile contribution rules](https://docs.github.com/en/account-and-profile/reference/profile-contributions-reference).

A shallow checkout returns `complete: false` and a partial count. Use a complete history before calculating how much work remains.

Pass `--repo PATH` to read another checkout from the current directory.

Pass `--expect-sha SHA` to compare the local ref with an independently verified destination commit before counting.

Use `--include-merges` when your work target explicitly includes merge commits authored by the selected person.

Use `--mailmap` to match canonical author emails from the checkout’s Git mailmap when making a local tally.

Pass `--details` to include each matching commit’s author timestamp and calculated local day.

For a shared target, save each complete tally as JSON and pass the files to [the tally combiner](skills/contribution-backlog/scripts/combine-tallies.mjs). It reports each file’s count and the total unique commits. Inputs must use the same date, time zone, and merge policy. Save the combined JSON to use it as an input to a later tally for the same day.

```sh
node /path/to/contribution-backlog/scripts/combine-tallies.mjs repo-a.json repo-b.json --target 30
```

Pass `-` once in place of a filename to pipe a complete tally into the combiner.

## Save a backlog as JSON

For a machine-readable handoff, use a version-1 object with `repository`, `branch`, the full `base` commit SHA and an `items` array. Give items an `id`, `title`, and `status`. Ready items require `evidence`, `scope`, and `acceptance`. Investigations carry `nextCheck` and blocked items carry `blocker`. Use `dependsOn` for a list of prerequisite item IDs.

Start from the [example backlog](skills/contribution-backlog/references/example-backlog.json) and replace its repository and revision with the ones you reviewed. Validate the file with [the backlog helper](skills/contribution-backlog/scripts/backlog.mjs).

```sh
node /path/to/contribution-backlog/scripts/backlog.mjs backlog.json
```

Print Markdown issue drafts locally by adding `--issues` and optional ready item IDs. Drafts list prerequisite IDs even when you export only one item. The helper reports any explicitly selected items that are still blocked or under investigation on standard error, leaving standard output ready to save as Markdown. Review the draft before posting it.

## Example backlog item

| Field | Example |
| --- | --- |
| Change | Preserve a selected sort order after reloading the page |
| Evidence | Reloading the list resets a previously saved choice |
| Acceptance check | Choose a sort order, reload, and confirm the choice and displayed order are restored |
| Commit scope | Restore the saved setting and add the regression test |

Open [the skill instructions](skills/contribution-backlog/SKILL.md) to see how candidates are identified, ranked, and verified. The package follows the [Agent Skills specification](https://agentskills.io/specification).
