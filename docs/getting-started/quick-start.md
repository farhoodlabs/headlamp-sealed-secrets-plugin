# Quick Start

Create a Secret from Headlamp without its values ever leaving your browser unencrypted. You need the [plugin](installation.md) and the Sealed Secrets controller.

## Create a SealedSecret

1. Select one cluster, open **Sealed Secrets** in the sidebar and press the **+** next to the title.
2. Enter a name and a namespace.
3. Choose a scope. **Strict** is the right one unless you plan to rename or move the secret, see [Scopes explained](../user-guide/scopes-explained.md).
4. Choose a type. **Opaque** accepts any keys. The other types fill in the keys that Kubernetes expects, for example `.dockerconfigjson` for an image pull secret.
5. Enter keys and values. The upload button next to a value uses the content of a file, which can be binary.
6. Press **Create**.

At the bottom, the dialog shows the certificate that the values are encrypted with. You can compare its fingerprint with the one on the controller's side.

## See what became of it

The new SealedSecret appears in the list. Its sync status is **Pending** until the controller has seen it, then **Synced**, or **Not Synced** if the controller could not decrypt it. In that case, its details page shows the reason.

The controller creates a regular Secret with the same name:

```bash
kubectl get secret my-secret -n my-namespace
```

On the details page, **Show value** displays a value of that Secret, if its controlling owner matches this SealedSecret by UID and you have permission to read it.

## Change or delete it

- **Change a value:** seal the replacement with the same controller certificate, name, namespace and scope. Replace just that ciphertext using **Edit** or update the complete manifest in place. Validate before applying.
- **Delete:** deleting a SealedSecret can also delete its owned Secret. Check ownership first. Independent or patched Secrets can remain.
- **Re-encrypt:** encrypts the values again with the newest sealing key. The values stay the same.

If the SealedSecret comes from a Git repository, make the change there. Tools like Flux and Argo CD overwrite changes in the cluster.

## Use the certificate with kubeseal

**Sealing Keys** in the sidebar shows the current certificate. Download it to encrypt without access to the cluster:

```bash
kubectl create secret generic my-secret -n my-namespace \
  --from-literal=password=example --dry-run=client -o yaml |
  kubeseal --cert sealed-secrets-cert.pem -o yaml > my-sealed-secret.yaml
```
