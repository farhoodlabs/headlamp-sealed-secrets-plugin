# Seal values in CI

Use a trusted runner with Bash, kubectl and [kubeseal](https://github.com/bitnami-labs/sealed-secrets/releases) installed at reviewed versions. The build needs a verified public certificate and the input from a protected secret store. It needs no cluster credentials. Deployment is a separate step.

## Choose the controller certificate

Download it from **Sealing Keys** in the intended cluster or run the following in a trusted administrative context. Adjust the controller Service name and namespace for your installation.

```bash
kubeseal --fetch-cert --controller-name sealed-secrets-controller \
  --controller-namespace kube-system > sealed-secrets-cert.pem
openssl x509 -in sealed-secrets-cert.pem -noout -fingerprint -sha256 -dates
```

Compare the fingerprint against a trusted source before using it. Several keys can be active. Listing the controller's Secrets would require access to private key material and cannot reliably select the current certificate. Refresh the verified certificate after rotation and before expiry. Use a separate certificate and namespace for each target environment.

## Shared script

Save this as `ci/seal.sh`. The examples all create the same strict-scoped resource in the synthetic namespace `demo`. Choose the destination before sealing. The script streams the exact input bytes, including quotes and newlines, to kubectl and pipes the unsealed manifest directly to kubeseal. Only a successful, nonempty output is moved into place. Run in a clean workspace and keep shell tracing off.

```bash
#!/usr/bin/env bash
set +x
set -euo pipefail
umask 077
: "${CERT_FILE:?certificate path required}"
: "${DEMO_VALUE:?input required}"
out=$(mktemp ./sealed.XXXXXX)
trap 'rm -f "$out"' EXIT
printf '%s' "$DEMO_VALUE" |
  kubectl create secret generic demo-app --namespace demo \
    --from-file=token=/dev/stdin --dry-run=client -o yaml |
  kubeseal --cert "$CERT_FILE" --scope strict -o yaml > "$out"
test -s "$out"
mv "$out" demo-app.sealed.yaml
```

## GitHub Actions

After checkout in a trusted job, point the step at the verified public certificate. Use a protected environment secret for the value. Keep privileged steps out of untrusted pull requests.

```yaml
- name: Seal demo input
  env:
    CERT_FILE: ci/sealed-secrets-cert.pem
    DEMO_VALUE: ${{ secrets.DEMO_VALUE }}
  run: bash ci/seal.sh
```

## GitLab CI

Create a protected **File** variable named `CERT_FILE` containing the certificate and a protected variable named `DEMO_VALUE`. GitLab passes the path of the temporary certificate file directly to the script.

```yaml
seal:
  rules:
    - if: '$CI_COMMIT_REF_PROTECTED == "true"'
  script:
    - bash ci/seal.sh
```

## Jenkins

Bind the public certificate as a file and the input as secret text. Use a trusted workspace and a single-quoted Groovy command to keep values out of the command line.

```groovy
withCredentials([
  file(credentialsId: 'demo-certificate', variable: 'CERT_FILE'),
  string(credentialsId: 'demo-input', variable: 'DEMO_VALUE')
]) {
  sh 'bash ci/seal.sh'
}
```

## Verify and deploy

Pass only `demo-app.sealed.yaml` to your private deployment process. Review the target name, namespace, annotations and key names, which remain visible. Keep all real manifests and captures out of public samples. For updates, retain the other required keys and template settings in the candidate. Validate in the target cluster context before updating the GitOps source.

```bash
kubeseal --validate < demo-app.sealed.yaml
```

Once reconciled, check the observed generation and sync condition without reading Secret data.

```bash
kubectl get sealedsecret demo-app --namespace demo -o json |
  jq -e '.status.observedGeneration == .metadata.generation and
    any(.status.conditions[]?; .type == "Synced" and .status == "True")'
```

If validation fails, check the certificate fingerprint, [scope](../user-guide/scopes-explained.md), name and namespace. Regenerate from the original input. Never troubleshoot by logging a plaintext manifest.
