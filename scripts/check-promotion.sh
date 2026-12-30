#!/usr/bin/env bash
# Read-only promotion checks for the exact PR head, never the synthetic merge SHA.
set -euo pipefail

fail() {
  echo "::error::$1" >&2
  exit 1
}

[[ "$HEAD_REPO" == "$GITHUB_REPOSITORY" ]] || fail "Release branch must be in this repository"
[[ "$GITHUB_HEAD_REF" =~ ^release/v([0-9]+\.[0-9]+\.[0-9]+)$ ]] || fail "Invalid release branch"
version=${BASH_REMATCH[1]}
[[ "$HEAD_SHA" =~ ^[a-f0-9]{40}$ ]] || fail "Invalid candidate SHA"
repo="repos/$GITHUB_REPOSITORY"
tag="v$version"
file="sealed-secrets-$version.tar.gz"

for workflow in ci.yaml topology-hygiene.yaml; do
  gh api -X GET "$repo/actions/workflows/$workflow/runs" \
    -f branch="$GITHUB_HEAD_REF" -f head_sha="$HEAD_SHA" -f event=workflow_dispatch -F per_page=1 |
    jq -e --arg sha "$HEAD_SHA" --arg branch "$GITHUB_HEAD_REF" '
      .workflow_runs[0] | .head_sha == $sha and .head_branch == $branch and
      .event == "workflow_dispatch" and .status == "completed" and .conclusion == "success"
    ' >/dev/null || fail "Missing or unsuccessful $workflow dispatch for the candidate"
done

gh api "$repo/git/ref/tags/$tag" |
  jq -e --arg sha "$HEAD_SHA" '.object.type == "commit" and .object.sha == $sha' >/dev/null ||
  fail "The published tag must point at the candidate"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
for path in package.json artifacthub-pkg.yml; do
  gh api -H 'Accept: application/vnd.github.raw+json' "$repo/contents/$path?ref=$HEAD_SHA" > "$work/$path"
done
pkg="$work/artifacthub-pkg.yml"
jq -e --arg v "$version" '.version == $v and .name == "sealed-secrets"' "$work/package.json" >/dev/null ||
  fail "Package identity mismatch"
[[ "$(yq -r '.version' "$pkg")" == "$version" ]] || fail "Artifact Hub version mismatch"
[[ "$(yq -r '.name' "$pkg")" == headlamp-sealed-secrets ]] || fail "Unexpected Artifact Hub package"
url="https://github.com/$GITHUB_REPOSITORY/releases/download/$tag/$file"
[[ "$(yq -r '.annotations."headlamp/plugin/archive-url"' "$pkg")" == "$url" ]] ||
  fail "Unexpected public archive URL"
expected=$(yq -r '.annotations."headlamp/plugin/archive-checksum"' "$pkg")
[[ "$expected" =~ ^sha256:[0-9a-f]{64}$ ]] || fail "Invalid archive checksum"

gh api "$repo/releases/tags/$tag" |
  jq -e --arg tag "$tag" --arg url "$url" '
    .tag_name == $tag and .draft == false and .prerelease == false and
    ([.assets[] | select(.state == "uploaded" and .browser_download_url == $url)] | length == 1)
  ' >/dev/null || fail "Missing published release asset"
gh release download "$tag" --repo "$GITHUB_REPOSITORY" --pattern "$file" --dir "$work"
actual=$(shasum -a 256 "$work/$file" | cut -d' ' -f1)
[[ "$expected" == "sha256:$actual" ]] || fail "Published archive digest mismatch"
tar -xOzf "$work/$file" headlamp-sealed-secrets-plugin/package.json | cmp - "$work/package.json" ||
  fail "Packaged manifest differs from the candidate"
echo "Verified $tag and the published archive for $HEAD_SHA"
