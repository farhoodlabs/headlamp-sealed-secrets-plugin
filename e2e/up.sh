#!/usr/bin/env bash
# Starts a kind cluster with Sealed Secrets, and Headlamp with the built plugin on
# http://localhost:4466. Needs docker, kind and kubectl, and `pnpm run build` before.
#
# Headlamp gets two contexts: "admin", and "restricted" with the user of fixtures.yaml.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."

HEADLAMP_VERSION=${HEADLAMP_VERSION:-v0.47.0}
SEALED_SECRETS_VERSION=${SEALED_SECRETS_VERSION:-v0.41.2}
CLUSTER=sealed-secrets-e2e
WORK=$PWD/e2e/.work

# Refuse to reuse another session. Only clean up a cluster created for this run.
clusters=$(kind get clusters)
if [[ -e "$WORK" ]] || grep -qx "$CLUSTER" <<< "$clusters" || docker inspect "$CLUSTER-headlamp" >/dev/null 2>&1; then
  echo "An existing fixture was found. Check it before running e2e/down.sh." >&2
  exit 1
fi
mkdir -m 700 "$WORK"
trap 'e2e/down.sh' ERR
mkdir -p "$WORK/plugins/sealed-secrets"
cp dist/main.js package.json "$WORK/plugins/sealed-secrets/"
cp -R dist/locales "$WORK/plugins/sealed-secrets/"

kind create cluster --name "$CLUSTER" --kubeconfig "$WORK/kubeconfig"
export KUBECONFIG=$WORK/kubeconfig
kubectl apply -f "https://github.com/bitnami-labs/sealed-secrets/releases/download/$SEALED_SECRETS_VERSION/controller.yaml"
kubectl apply -f e2e/fixtures.yaml
kubectl -n kube-system rollout status deployment/sealed-secrets-controller --timeout=180s
TOKEN=$(kubectl -n team-a create token restricted --duration=2h)

# Same cluster as seen from the Headlamp container
export KUBECONFIG=$WORK/headlamp-kubeconfig
kind get kubeconfig --internal --name "$CLUSTER" > "$KUBECONFIG"
kubectl config rename-context "kind-$CLUSTER" admin
kubectl config set-credentials restricted --token="$TOKEN"
kubectl config set-context restricted --cluster="kind-$CLUSTER" --user=restricted --namespace=team-a
chmod 600 "$KUBECONFIG"

docker run -d --name "$CLUSTER-headlamp" --network kind --user "$(id -u):$(id -g)" -e HOME=/tmp -p 127.0.0.1:4466:4466 \
  -v "$KUBECONFIG:/kubeconfig:ro" -v "$WORK/plugins:/plugins:ro" \
  "ghcr.io/headlamp-k8s/headlamp:$HEADLAMP_VERSION" -kubeconfig /kubeconfig -plugins-dir /plugins
curl -sSf --retry 30 --retry-all-errors --retry-delay 1 -o /dev/null http://localhost:4466/config
