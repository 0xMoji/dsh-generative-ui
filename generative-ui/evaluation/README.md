# Phase 3 evaluation fixtures

These files are evaluation inputs, not runtime page recipes. The Agent still
chooses whether to call `ui_catalog`, which components to use, and how to
compose the final Surface. The fixtures only define representative data and
task intent so we can compare accounting, wealth, and assistant journeys
without relying on a human-authored page template.

The first vertical-slice checkpoint covers:

- accounting: review risk, inspect evidence, and approve a close;
- wealth: compare allocation, trend, and a rebalance decision;
- assistant: collect missing details and confirm a plan.

Each accepted Surface must still pass Host validation, use the trusted
`office` Component Pack, provide a text fallback, and send interactions via
the durable `ui/interaction` path.
