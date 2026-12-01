# MAT (Meeting Action Tracker) Constitution

## Core Principles

### I. Spec-Driven Development with GitHub Spec Kit (NON-NEGOTIABLE)
All work MUST follow the official GitHub Spec Kit order: constitution, specify, (clarify),
plan, tasks, (analyze), implement. No code is written for a feature until its spec, plan, and
tasks exist and are consistent. Code that contradicts the spec MUST be fixed, or the spec
amended first. Claude Code is the only AI coding agent; GitHub Copilot MUST NOT be used.
Rationale: the assignment is graded on the SDD workflow as much as on the product.

### II. Simplicity and Minimal Implementation
Build the smallest thing that satisfies the spec. MAT is a demonstration application, not a
production system. No speculative features, abstractions, or dependencies. Only required-field
checks and essential business rules are implemented. Added complexity MUST be justified in the
plan's complexity-tracking section.

### III. Shared Backend Data
Meeting and task data MUST live in a shared backend so that different users in different
browsers and devices see the same data. Data MUST NOT exist exclusively in browser storage.
Loss of data on a backend restart is acceptable.

### IV. No Authentication, No Database
There is no login, password, registration, or user role. A person simply enters a name, which
is matched exactly as typed. No database is used; the backend holds data in memory. Anything
beyond this scope (notifications, comments, email or calendar integration, task editing or
deletion, in-app AI) is out of scope and MUST NOT be added.

### V. Functional Correctness and Acceptance Testing
Every functional requirement MUST map to at least one acceptance scenario in the spec, and
the implementation MUST be verified against it. The full demonstration scenario in the
assignment (two browsers, shared data, drag-and-drop status changes) MUST pass before
submission. Business rules (required fields, assignee must be an attendee) MUST have
automated tests; tests MUST pass before a task is marked complete.

### VI. Technology Selected at Planning
The functional specification MUST stay technology-agnostic. The technology stack is chosen in
the implementation plan, within the assignment constraints (React frontend, Python REST
backend, in-memory storage, Vercel and Render hosting), and is recorded there.

## Quality and Workflow Constraints

- The UI MUST be usable with basic responsive design; forms have labels and visible error
  messages. Pixel-perfect design is not required.
- Missing assignment reference files MUST be recorded as limitations; their contents MUST NOT
  be invented.
- The README MUST document local setup, run and test commands, the AI coding agent used, that
  Render cold starts can delay the first request, and that backend restarts reset data.
- Secrets MUST NOT be committed. Assignment reference materials live in `docs/`.

## Development Workflow & Quality Gates

- A meaningful Git commit MUST be made after each mandatory SDD stage (constitution, specify,
  plan, tasks, implement) so the history shows the workflow. History MUST NOT be fabricated
  or rewritten.
- Before implementation, spec, plan, and tasks MUST be consistent (`/speckit-analyze` or an
  equivalent manual check).
- Before a task is complete: related tests pass and the app starts without errors.

## Governance

This constitution supersedes other practices for this project. Amendments MUST be made through
`/speckit-constitution`, state the reason, and bump the version: MAJOR for removed or
redefined principles, MINOR for added principles or materially expanded guidance, PATCH for
clarifications. Each plan and review MUST check compliance with these principles, and any
deviation MUST be recorded and justified.

**Version**: 1.0.0 | **Ratified**: 2026-12-01 | **Last Amended**: 2026-12-01
