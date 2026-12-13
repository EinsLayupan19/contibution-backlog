# Review checks

## Monorepos

Start at the package that owns the behavior. Read the contributor instructions that apply there and identify its real entry point and test command. For a package-local change, run that package’s checks. When a shared module or contract changes, identify consumers of that behavior and include the relevant dependent checks.

For example, a label fix in a web app needs the web app check. A shared number parser used by the web app and a CLI needs coverage for both entry points. Keep the candidate tied to the shared behavior and record any dependent check that is unavailable.

## Failing or inconsistent checks

Run the same check on the reviewed base and on the proposed change in comparable environments. Record the command, exit status, and the relevant failing test or error. Treat a new failure as a problem for the candidate.

If repeated runs produce different outcomes, record the variation and look for a deterministic check of the changed behavior. A retry that passes is evidence about that run. Keep the candidate blocked when a required check remains unresolved or repository policy requires it to pass.

## Repositories without a test suite

Choose a cheap action that goes through the normal entry point and exercises the candidate. Record the command or interaction, the expected output or state, and the observed result. Run the same check before and after a bug fix when practical.

For example, run a CLI with a representative input, check its exit status and expected output, and report the remaining coverage gap. For a documentation-only change, follow the changed instructions in an isolated checkout and verify the result they promise.
