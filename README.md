# Headlamp Sealed Secrets Plugin

[![Artifact Hub](https://img.shields.io/endpoint?url=https://artifacthub.io/badge/repository/headlamp-sealed-secrets)](https://artifacthub.io/packages/headlamp/headlamp-sealed-secrets/headlamp-sealed-secrets)
[![CI](https://github.com/farhoodlabs/headlamp-sealed-secrets-plugin/actions/workflows/ci.yaml/badge.svg)](https://github.com/farhoodlabs/headlamp-sealed-secrets-plugin/actions/workflows/ci.yaml)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)

A [Headlamp](https://headlamp.dev) plugin for [Bitnami Sealed Secrets](https://github.com/bitnami-labs/sealed-secrets). Create and manage encrypted secrets from the Headlamp UI. Values are encrypted in your browser, in the same format as `kubeseal`.

## Features

- **List** SealedSecrets with scope and sync status, with search, sorting and namespace filter
- **Create** SealedSecrets in all three scopes (strict, namespace-wide, cluster-wide) and for common Secret types, from text or files
- **Re-encrypt** a SealedSecret with the current sealing key
- **Look up values** of the resulting Secret, when ownership is verified and you have permission to read it
- **Sealing keys**: see the current certificate and its expiry, and download it for `kubeseal --cert`
- Shows on the details page of a Secret which SealedSecret manages it
- Respects your Kubernetes permissions, including access to single namespaces only

## Requirements

- Headlamp v0.42 or later
- The [Sealed Secrets controller](https://github.com/bitnami-labs/sealed-secrets#installation) in your cluster

## Installation

**Headlamp desktop:** open the Plugin Catalog, search for "Sealed Secrets" and install it.

**Headlamp in a cluster** uses the plugin list in the Headlamp Helm chart values.

Keep all existing plugins in the list. On newer charts such as v0.47, `pluginsManager.config` takes precedence over `configContent`. If you use structured configuration, append the entry to `pluginsManager.config.plugins` there. The example below also works on v0.42. Enable watching as shown or restart Headlamp after installation. Reload the browser and verify the loaded `sealed-secrets` version under **Settings → Plugins**.

```yaml
config:
  watchPlugins: true
pluginsManager:
  enabled: true
  configContent: |
    plugins:
      - name: headlamp-sealed-secrets
        source: https://artifacthub.io/packages/headlamp/headlamp-sealed-secrets/headlamp-sealed-secrets
```

More in the [installation guide](docs/getting-started/installation.md).

## Configuration

By default the plugin looks for the Service `sealed-secrets-controller` in the namespace `kube-system`. If your controller is somewhere else (the Helm chart names it after the release, for example), change this under **Settings → Plugins → sealed-secrets**. The setting is stored in your browser, separately for every cluster.

## Documentation

- [Quick start](docs/getting-started/quick-start.md)
- [Scopes explained](docs/user-guide/scopes-explained.md)
- [Permissions](docs/user-guide/rbac-permissions.md)
- [Troubleshooting](docs/troubleshooting/README.md)
- [Using Sealed Secrets in CI/CD](docs/tutorials/ci-cd-integration.md)
- [Architecture decisions](docs/architecture/adr/README.md)

## Security

Values are encrypted in the browser with the controller's public certificate (RSA-OAEP and AES-256-GCM). Only the encrypted SealedSecret is sent to the cluster, and only the controller can decrypt it. The create dialog shows the fingerprint of the certificate it uses.

See [SECURITY.md](SECURITY.md) for the security model and how to report a vulnerability.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Bugs and ideas are welcome in the [issues](https://github.com/farhoodlabs/headlamp-sealed-secrets-plugin/issues).

## Support the project

[Farhood Labs sponsorship and ways to help](https://github.com/farhoodlabs/.github/blob/main/SPONSORSHIP.md)

## License

[Apache License 2.0](LICENSE)
