#!/usr/bin/env bash
# Removes everything that up.sh has created.
cd "$(dirname "$0")/.." || exit 1
docker rm -f sealed-secrets-e2e-headlamp
kind delete cluster --name sealed-secrets-e2e
rm -rf e2e/.work
