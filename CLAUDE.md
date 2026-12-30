# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Headlamp plugin for managing Bitnami Sealed Secrets: client-side encryption, list/detail/create/re-encrypt SealedSecrets, and an overview of the sealing keys.

- **Plugin name**: `sealed-secrets`
- **Runtime dependency**: `node-forge` for RSA-OAEP + AES-256-GCM. Not WebCrypto, because `crypto.subtle` is missing when Headlamp is served over plain HTTP
- **Target**: Headlamp >= v0.42.0
- **Reference for conventions**: the official plugins in `node_modules/@kinvolk/headlamp-plugin/official-plugins/`, above all `cert-manager`

## Commands

```bash
pnpm start          # dev server with hot reload
pnpm run build      # production build
pnpm run tsc        # TypeScript type check (no emit)
pnpm run lint       # ESLint, lint:fix to fix
pnpm run format     # Prettier write, format:check to check
pnpm test           # vitest run
pnpm run e2e        # smoke tests, see docs/development/testing.md
```

All tests, `tsc` and `lint` must pass before committing.

## Architecture

```
src/
├── index.tsx                     # Registers sidebar, routes, Secret details section, settings
├── types.ts                      # Shared types, Result
├── hooks/
│   ├── useAsyncResult.ts         # Runs an operation that returns a Result
│   ├── useCanCreate.ts           # Permission to create in a namespace
│   ├── useControllerConfig.ts    # Current cluster and its controller location
│   └── useControllerHealth.ts
├── lib/
│   ├── SealedSecretCRD.ts        # KubeObject class of the resource, scopes, route names
│   ├── config.ts                 # Settings per cluster (ConfigStore)
│   ├── controller.ts             # Requests to the controller, sealing key metadata
│   ├── crypto.ts                 # Encryption in the format of kubeseal
│   ├── seal.ts                   # Validates input and builds the manifest
│   ├── secretTypes.ts, validators.ts, base64.ts, errors.ts
├── components/
│   ├── SealedSecretList.tsx, SealedSecretDetail.tsx, SealingKeysView.tsx, SettingsPage.tsx
│   ├── CreateDialog.tsx, SecretValueDialog.tsx, ReencryptButton.tsx
│   ├── SecretDetailsSection.tsx  # Injected into the native Secret details page
│   └── RequireSealedSecrets.tsx, CertificateSummary.tsx, ControllerStatus.tsx, SyncStatusLabel.tsx
└── testing/                      # Fake Headlamp server and test certificates
e2e/                              # Smoke tests in a real Headlamp
```

## Rules that prevent past bugs

- **Never call `fetch()` for the Kubernetes API.** Use `ApiProxy.clusterRequest` with an explicit `cluster`, or a `KubeObject` class. Headlamp answers paths without the cluster prefix with `index.html` and status 200.
- **The encryption must match upstream** (`pkg/crypto/crypto.go` of sealed-secrets): zero nonce, no IV in the payload, labels `namespace/name`, `namespace` or empty.
- **Address the controller port by name**, like kubeseal. The Role that ships with Sealed Secrets does not allow port numbers.
- **Never request the data of sealing keys.** They are the private keys of the cluster. Ask for `PartialObjectMetadataList`.
- **Keep plaintext out of the DOM and out of state** unless the user is looking at it. Dialogs are unmounted when closed.

## Code conventions

- Functional React components only
- Use Headlamp's components before writing your own, see `docs/architecture/adr/008-headlamp-building-blocks.md`. MUI for the rest, no other UI libraries
- TypeScript strict mode, no `any`
- Operations with an expected failure return a `Result`

## Testing

Component tests run against the real SDK. Use `fakeCluster()` and `renderInHeadlamp()` from `src/testing/headlamp.tsx`, do not mock `ApiProxy` or `fetch`.
