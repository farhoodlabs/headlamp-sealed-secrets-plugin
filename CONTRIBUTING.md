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

- Tests are added or updated for any new or changed functionality
- Documentation (README.md, CLAUDE.md) is updated if you added features or changed behavior
- Your branch is up to date with `main`

## Coding Conventions

- **TypeScript strict mode** -- no `any`, use `unknown` with type guards at API boundaries
- **Functional React components only** -- no class components
- **Headlamp components** -- use `@kinvolk/headlamp-plugin/lib/CommonComponents`, not raw MUI
- **Named exports** -- prefer named exports over default exports
- **Conventional Commits** -- use `feat:`, `fix:`, `docs:`, `chore:`, etc. for commit messages
- **Import order** -- React, third-party libraries, Headlamp imports, local imports

## License

By contributing, you agree that your contributions will be licensed under the Apache-2.0 License.
