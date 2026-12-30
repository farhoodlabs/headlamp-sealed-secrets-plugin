#!/usr/bin/env bash
set -euo pipefail
# Exercise the real verifier without credentials, a network or any cluster data.
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export GITHUB_REPOSITORY=example/plugin HEAD_REPO=example/plugin GITHUB_HEAD_REF=release/v1.2.3
export HEAD_SHA=1111111111111111111111111111111111111111
export FIXTURES="$work"
mkdir "$work/headlamp-sealed-secrets-plugin"
printf '%s\n' '{"name":"sealed-secrets","version":"1.2.3"}' > "$work/headlamp-sealed-secrets-plugin/package.json"
tar -czf "$work/sample.tar.gz" -C "$work" headlamp-sealed-secrets-plugin
export HASH=$(shasum -a 256 "$work/sample.tar.gz" | cut -d' ' -f1)
export URL=https://github.com/example/plugin/releases/download/v1.2.3/sealed-secrets-1.2.3.tar.gz
cat > "$work/gh" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
case "$*" in
  *actions/workflows/*)
    result=success
    sha=$HEAD_SHA
    [[ "$CASE" == stale ]] && sha=old
    [[ "$CASE" == ci && "$*" == *ci.yaml* ]] && result=failure
    [[ "$CASE" == topology && "$*" == *topology-hygiene.yaml* ]] && result=failure
    [[ "$CASE" == missing ]] && { echo '{"workflow_runs":[]}'; exit 0; }
    echo '{"workflow_runs":[{"head_sha":"'"$sha"'","head_branch":"release/v1.2.3","event":"workflow_dispatch","status":"completed","conclusion":"'"$result"'"}]}'
    ;;
  *git/ref/tags/*)
    sha=$HEAD_SHA
    [[ "$CASE" == tag ]] && sha=other
    echo '{"object":{"type":"commit","sha":"'"$sha"'"}}'
    ;;
  *contents/package.json*)
    cat "$FIXTURES/headlamp-sealed-secrets-plugin/package.json"
    [[ "$CASE" != manifest ]] || echo
    ;;
  *contents/artifacthub-pkg.yml*)
    [[ "$CASE" != url ]] || URL=https://example.invalid/other
    [[ "$CASE" != digest ]] || HASH=$(printf '%064d' 0)
    echo '{"version":"1.2.3","name":"headlamp-sealed-secrets","annotations":{"headlamp/plugin/archive-url":"'"$URL"'","headlamp/plugin/archive-checksum":"sha256:'"$HASH"'"}}'
    ;;
  *releases/tags/*)
    draft=false
    [[ "$CASE" == draft ]] && draft=true
    echo '{"tag_name":"v1.2.3","draft":'"$draft"',"prerelease":false,"assets":[{"state":"uploaded","browser_download_url":"'"$URL"'"}]}'
    ;;
  "release download "*) cp "$FIXTURES/sample.tar.gz" "${!#}/sealed-secrets-1.2.3.tar.gz" ;;
  *) exit 2 ;;
esac
STUB
chmod +x "$work/gh"
export PATH="$work:$PATH"
CASE=valid bash scripts/check-promotion.sh
for scenario in ci topology stale missing tag manifest url digest draft; do
  if CASE="$scenario" bash scripts/check-promotion.sh >"$work/log" 2>&1; then
    echo "Incorrectly accepted $scenario" >&2
    exit 1
  fi
  grep -q '::error::' "$work/log"
done
echo "Rejected all invalid promotion fixtures"
