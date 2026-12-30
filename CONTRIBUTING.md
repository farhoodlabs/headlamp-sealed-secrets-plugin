# Contributing to Headlamp Sealed Secrets Plugin

Thank you for your interest in contributing! This document provides guidelines for contributing to the project.

## Development Setup

### Prerequisites

- Node.js 22.13+ or 24 and later (CI runs 22 and 26; `.nvmrc` selects 22)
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
3. Open the version PR linked in the workflow summary after publication. Promotion Gate runs only for `release/vX.Y.Z` branches targeting `main`. It verifies successful CI and topology dispatches for the head commit, the release tag, package identity, public archive URL, downloaded checksum and packaged manifest. The required `topology-hygiene` check blocks merging a release PR if verification fails, is cancelled or is skipped. Candidate dispatches and ordinary PRs still run the topology scan independently. Wait for all checks before merging. Artifact Hub indexes the metadata from `main`.

## Translations

Use `useMessages()` in components and add each English source key to `locales/es/translation.json`. The type checker verifies the keys. Use named placeholders such as `{{name}}` for resource names and external diagnostics. Keep Kubernetes identifiers and data intact. The SDK test checks the Spanish catalogue, interpolation and fallback. The browser tests exercise Spanish navigation and form errors in Headlamp.

## Development tools

Run `pnpm storybook` for a local component preview or `pnpm storybook-build` for a static build. The SDK provides a legacy Webpack preset. This project uses the Vite builder to avoid the unpatched minifier in that Webpack dependency tree. The package overrides also update the SDK's archive, parser, test and translation tools. Reassess them with each SDK upgrade. CI checks the frozen lockfile, audits shipped and development packages separately and builds the preview.

## Dependency maintenance

Renovate uses the default branch, groups compatible npm and GitHub Actions updates, pins action digests and refreshes the pnpm lockfile on Saturday. The regular schedule is weekends in UTC. GitHub vulnerability alerts can run outside that schedule. The oldest Headlamp smoke test is a compatibility floor. Update it deliberately alongside the plugin compatibility declaration. Renovate tracks the newer smoke version, controller, audit and validator CLI versions.

Run `npm exec --yes --package=renovate@45.60.2 -- renovate-config-validator --strict --no-global renovate.json` with a current Node 26 release to check the configuration. Use `renovate --platform=local --dry-run=extract` to inspect dependency discovery without opening PRs.

## License

By contributing, you agree that your contributions will be licensed under the Apache-2.0 License.
