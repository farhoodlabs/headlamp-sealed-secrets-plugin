# Security Policy

## Overview

The Headlamp Sealed Secrets Plugin enables users to create and manage SealedSecret resources within the Headlamp UI. Unlike read-only plugins, this plugin performs **write operations** against the Kubernetes API, creating and updating SealedSecret custom resources.

## Security Model

### Write Operations

The plugin creates and updates `SealedSecret` custom resources in the cluster. All encryption of secret values happens **client-side** using the `node-forge` library and the cluster's public sealing certificate. Plaintext secret values are never sent to the Kubernetes API -- only the encrypted SealedSecret manifests are written.

### Data Flow

```
User Browser
    ↓ (user enters secret values)
Plugin Frontend (React + node-forge)
    ↓ (encrypts values client-side using sealing certificate)
Headlamp Pod
    ↓ (in-cluster service account or user token)
Kubernetes API Server
    ↓ (creates/updates SealedSecret CR)
Sealed Secrets Controller
    ↓ (decrypts and creates Secret)
```

Plaintext secret values exist only in the browser's memory during the encryption step. They are never persisted to disk, localStorage, or transmitted unencrypted.

### Permissions

The plugin acts with the permissions of the user, and never needs more than the action at hand. See [Permissions](docs/user-guide/rbac-permissions.md) for the full list.

- Values of Secrets are requested only when the user asks to see one.
- Sealing keys are listed by their metadata. The private keys are never requested.

### Controller location

The location of the controller is a setting in the browser's local storage. Whoever can change it can make the plugin encrypt with another certificate. The settings are therefore validated, and the create dialog shows the location and the fingerprint of the certificate.

## Vulnerability Reporting

### Supported Versions

Security updates are applied to the latest release only.

| Version | Supported |
| ------- | --------- |
| latest  | Yes       |
| < latest| No        |

### Reporting a Vulnerability

If you discover a security vulnerability, please report it via:

1. **GitHub Security Advisories**: [Report a vulnerability](https://github.com/farhoodlabs/headlamp-sealed-secrets-plugin/security/advisories/new)

**Please do not** open public GitHub issues for security vulnerabilities or disclose vulnerabilities publicly before a fix is available.

**Response Timeline:**
- **Acknowledgment**: Within 48 hours
- **Initial Assessment**: Within 1 week
- **Fix Timeline**: Depends on severity

## Dependency Security

Key dependencies with security implications:

- **node-forge**: Used for client-side encryption of secret values with the cluster's sealing certificate. Keep this dependency up to date.
- **@kinvolk/headlamp-plugin**: Development dependency. The components and the API access it stands for are part of the Headlamp installation, update them by upgrading Headlamp.

CI fails if a dependency that ships with the plugin has a known vulnerability of moderate severity or higher. Renovate proposes updates.

## Contact

- **Security Issues**: [GitHub Security Advisories](https://github.com/farhoodlabs/headlamp-sealed-secrets-plugin/security/advisories)
- **Bug Reports**: [GitHub Issues](https://github.com/farhoodlabs/headlamp-sealed-secrets-plugin/issues)

## License

This plugin is provided under the Apache-2.0 License. See [LICENSE](LICENSE) for details.
