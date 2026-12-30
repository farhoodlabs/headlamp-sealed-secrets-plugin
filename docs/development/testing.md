# Testing

## Unit and component tests

```bash
pnpm test
```

They use the real Headlamp SDK. Only the network is replaced, by `fakeCluster()` in `src/testing/headlamp.tsx`. It behaves like Headlamp's server: requests below `/clusters/<cluster>/` are answered by the test, everything else gets `index.html` with status 200. Do not mock `ApiProxy` or `fetch` directly. That would hide requests that never reach a cluster, which is what happened up to version 1.0.2.

`src/lib/crypto.test.ts` decrypts with a port of the controller's algorithm. If you change the encryption, change it only together with a reference to the [upstream implementation](https://github.com/bitnami-labs/sealed-secrets/blob/main/pkg/crypto/crypto.go).

## Smoke tests

These run the main workflows in a real Headlamp with a real controller. You need docker, [kind](https://kind.sigs.k8s.io/), kubectl and Google Chrome.

```bash
pnpm run build
(
  set -e
  e2e/up.sh  # Use HEADLAMP_VERSION=v0.42.0 to try the minimum version
  trap 'e2e/down.sh' EXIT
  pnpm run e2e
)
```

For an interactive session, run only the build and startup commands. Headlamp stays available on <http://localhost:4466> until `down.sh`, which is also a way to try out a change. It has the clusters `admin` and `restricted`, the same cluster with different permissions.

Use disposable sample data only. CI removes the fixture even on failure. Browser traces, screenshots, videos and cluster logs can include credentials or values, so CI does not upload them. For public examples use synthetic names, identities, values, URLs and certificates. Review the full frame, filenames and metadata before publication. Never attach a capture from a live deployment.

CI runs them with the oldest supported and a recent version of Headlamp. If you raise the oldest version, change it in `.github/workflows/ci.yaml`, in `artifacthub-pkg.yml` (`version-compat`) and in the README.
