# Contributing to Headlamp Sealed Secrets Plugin

Thank you for your interest in contributing! This document provides guidelines for contributing to the project.

## Development Setup

### Prerequisites

- Node.js 22 or later (CI runs 22 and 26; `.nvmrc` selects 22)
- [pnpm](https://pnpm.io/) (the version is pinned in `package.json`, `corepack enable` picks it up)
- Access to a Kubernetes cluster with Headlamp and Sealed Secrets installed (for testing)
- Git

### Getting Started

1. **Fork and clone the repository:**
   ```bash
   git clone https://github.com/YOUR_USERNAME/headlamp-sealed-secrets-plugin.git
   cd headlamp-sealed-secrets-plugin
   ```

2. **Install dependencies:**
   ```bash
   pnpm install
   ```

3. **Start development mode:**
   ```bash
   pnpm start
   ```

4. **Run tests:**
   ```bash
   pnpm test
   ```

5. **Build the plugin:**
   ```bash
   pnpm run build
   ```

## Before Submitting

Before creating a pull request, run all checks locally:

```bash
pnpm run build        # Verify build succeeds
pnpm run lint         # Check for linting errors
pnpm run tsc          # Type-check TypeScript
pnpm test              # Run unit tests
pnpm run format:check # Check formatting
```

Also ensure:

- Tests are added or updated for any new or changed functionality, see [Testing](docs/development/testing.md)
- Documentation (README.md, docs/, CLAUDE.md) and CHANGELOG.md are updated if you added features or changed behavior
- Your branch is up to date with `main`

## Coding Conventions

- **TypeScript strict mode** -- no `any`, use `unknown` with type guards at API boundaries
- **Functional React components only** -- no class components
- **Headlamp first** -- use what Headlamp provides, see [ADR 008](docs/architecture/adr/008-headlamp-building-blocks.md). MUI for the rest, no other UI libraries
- **Named exports** -- prefer named exports over default exports
- **Conventional Commits** -- use `feat:`, `fix:`, `docs:`, `chore:`, etc. for commit messages
- **Import order** -- React, third-party libraries, Headlamp imports, local imports

## Releasing

1. Move the entries under "Unreleased" in `CHANGELOG.md` to the new version, and describe it under `changes` in `artifacthub-pkg.yml`. The workflow publishes that changelog section verbatim. Preview it with `node scripts/release-notes.mjs 1.1.1` using your version. Use only synthetic samples and links to reviewed public content.
2. Run the **Release** workflow with the version. It builds a candidate branch with the new version, archive URL and checksum. Only after CI, smoke tests, dependency audit and topology checks pass for that commit does it publish the tag and archive.
3. Open the PR that the summary of the workflow run links to, and merge it. ArtifactHub picks the version up from `main` within the hour.

## License

By contributing, you agree that your contributions will be licensed under the Apache-2.0 License.
