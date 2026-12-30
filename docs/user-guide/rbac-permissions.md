# Permissions

The plugin acts with your own permissions, or those of Headlamp's service account if Headlamp is set up that way. Actions you are not allowed to perform are hidden or disabled. The API server has the last word in any case.

## What the plugin needs

| To | Verb | Resource | Where |
| --- | --- | --- | --- |
| List and open SealedSecrets | `get`, `list`, `watch` | `sealedsecrets.bitnami.com` | their namespaces |
| Create | `create` | `sealedsecrets.bitnami.com` | their namespaces |
| Edit, re-encrypt | `update` | `sealedsecrets.bitnami.com` | their namespaces |
| Delete | `delete` | `sealedsecrets.bitnami.com` | their namespaces |
| Fetch the certificate, check the controller | `get` | `services`, `services/proxy` | controller namespace |
| Re-encrypt | `create` | `services/proxy` | controller namespace |
| Show values and the state of the resulting Secret | `get` | `secrets` | their namespaces |
| List sealing keys | `list` | `secrets` | controller namespace |

Sealed Secrets comes with a Role `sealed-secrets-service-proxier` that lets every authenticated user reach the controller. You need to grant access to `services` and `services/proxy` yourself only if you have removed it.

The value action uses a metadata request for the exact Secret, so a named `resourceNames` grant works. It verifies the controlling owner UID again before showing data. For an independently managed Secret, inspect its own resource page.

## Access to one namespace

This Role is enough to list, create and delete SealedSecrets in one namespace:

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: sealed-secrets-editor
  namespace: my-team
rules:
  - apiGroups: [bitnami.com]
    resources: [sealedsecrets]
    verbs: [get, list, watch, create, update, delete]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: sealed-secrets-editor
  namespace: my-team
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: Role
  name: sealed-secrets-editor
subjects:
  - apiGroup: rbac.authorization.k8s.io
    kind: Group
    name: my-team
```

Without permission to list SealedSecrets in all namespaces, select your namespace in the filter of the list, or enter it as an allowed namespace under **Settings → Cluster** in Headlamp.

This Role does not include `secrets`, so its users can replace secrets but not read them.

## Sealing keys

The sealing keys are Secrets in the controller namespace. They contain the private keys that decrypt every SealedSecret in the cluster.

The plugin requests only their metadata. However, Kubernetes cannot limit a permission to metadata: whoever may `list` Secrets in the controller namespace can read the private keys with other tools. Do not grant it just for the list of sealing keys. Everything else, including the certificate on the same page, works without it.
