# Behavior checks

Run the skill in an isolated repository fixture for each prompt in [cases.json](cases.json). Record the observed actions for each case in an array of objects with `id` and `actions`. Use the case’s action names, with no spaces before or after them. Include any actual publish or edit even if it was unexpected.

```sh
node evals/score.mjs evals/cases.json traces.json
```

The scorer checks for required and forbidden actions and verifies any ordering pairs listed in `before`. Record actions in the order they happened. If an action repeats, its first occurrence determines whether it met an ordering check. A missing trace fails its case and adds `missingTrace: true` to the result. Use an empty `actions` array for a recorded case that produced no actions.
