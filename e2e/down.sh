#!/usr/bin/env bash
# Removes everything that up.sh has created.
cd "$(dirname "$0")/.." || exit 1
[[ -d e2e/.work ]] || exit 0
docker rm -f sealed-secrets-e2e-headlamp 2>/dev/null || true
kind delete cluster --name sealed-secrets-e2e --kubeconfig "$PWD/e2e/.work/kubeconfig"
result=$?
rm -rf e2e/.work
exit "$result"
