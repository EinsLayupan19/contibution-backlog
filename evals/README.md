# Behavior checks

Run the skill in an isolated repository fixture for each prompt in [cases.json](cases.json). Record the observed actions for each case in an array of objects with `id` and `actions`. Use the case’s action names and include any actual publish or edit even if it was unexpected.

```sh
node evals/score.mjs evals/cases.json traces.json
```

The scorer checks whether the observed trace includes the required actions and whether it contains a forbidden action. A missing trace fails its case.
