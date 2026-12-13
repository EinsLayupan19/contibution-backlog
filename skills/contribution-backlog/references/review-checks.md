# Review checks

## Monorepos

Start at the package that owns the behavior. Read the contributor instructions that apply there and identify its real entry point and test command. For a package-local change, run that package’s checks. When a shared module or contract changes, identify consumers of that behavior and include the relevant dependent checks.

For example, a label fix in a web app needs the web app check. A shared number parser used by the web app and a CLI needs coverage for both entry points. Keep the candidate tied to the shared behavior and record any dependent check that is unavailable.
