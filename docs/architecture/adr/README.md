# Architecture Decision Records (ADRs)

This directory contains Architecture Decision Records for the Headlamp Sealed Secrets plugin.

## What is an ADR?

An Architecture Decision Record captures an important architectural decision made along with its context and consequences.

## Format

Each ADR follows this structure:

- **Title**: Short descriptive name
- **Status**: Accepted | Superseded | Deprecated
- **Context**: What is the issue we're seeing that is motivating this decision?
- **Decision**: What is the change we're actually proposing/doing?
- **Consequences**: What becomes easier or harder as a result?
- **Alternatives Considered**: What other options did we evaluate?

## Index

| ADR | Title | Status | Date |
|-----|-------|--------|------|
| [001](001-result-types.md) | Result Types for Error Handling | Accepted | 2026-02-11 |
| [002](002-branded-types.md) | Branded Types for Type Safety | Superseded by 008 | 2026-02-11 |
| [003](003-client-side-crypto.md) | Client-Side Encryption | Accepted, examples obsolete | 2026-02-11 |
| [004](004-rbac-integration.md) | RBAC-Aware UI | Superseded by 008 | 2026-02-11 |
| [005](005-react-hooks-extraction.md) | Custom React Hooks | Superseded by 008 | 2026-02-12 |
| [006](006-dual-error-boundaries.md) | Error Boundary with Dual Variants | Superseded by 008 | 2026-03-05 |
| [007](007-hooks-vs-context.md) | Custom Hooks Architecture vs Data Context | Accepted, examples obsolete | 2026-03-05 |
| [008](008-headlamp-building-blocks.md) | Build on Headlamp's Own Components | Accepted | 2026-12-30 |

## Creating New ADRs

When making significant architectural decisions:

1. Add a file with the next number and the sections above
2. Update this index

## References

- [ADR GitHub Organization](https://adr.github.io/)
- [Michael Nygard's ADR Template](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)
