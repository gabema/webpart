# 0001. Use OpenSpec, ADRs and C4 together

- **Status:** Accepted
- **Date:** 2026-12-31

## Context

The project uses three kinds of documentation that could easily repeat each other and drift apart.

## Decision

Each one answers a different question:

| Tool | Answers | Location |
| --- | --- | --- |
| OpenSpec | What does the game do, and what is changing? | `openspec/` |
| ADRs | Why did we make a lasting decision? | `docs/adr/` |
| C4 | What is the current structure? | `docs/architecture/` |

- An OpenSpec change that makes a lasting decision adds an ADR, and its `design.md` links to it.
- A change that adds, removes or reconnects a C4 element updates the diagram in the same change.
- C4 stops at the component level. Diagrams are Mermaid flowcharts in Markdown.
- The design doc is the starting brief. Once a behavior has an OpenSpec spec, the spec wins.

## Alternatives considered

- **OpenSpec alone:** a change's `design.md` is archived with the change, so lasting reasons are hard to find.
- **Mermaid's C4 syntax:** still marked experimental, with little control over layout.
- **Structurizr:** one model for all diagrams, but another tool to run for a small system.

## Consequences

Diagrams render on GitHub with no extra tooling. Keeping the diagrams consistent with each other is manual work.
