# ADR 008: Build on Headlamp's Own Components

**Status**: Accepted

**Date**: 2026-12-30

Supersedes [002](002-branded-types.md), [004](004-rbac-integration.md), [005](005-react-hooks-extraction.md) and [006](006-dual-error-boundaries.md).

## Context

Up to version 1.0.2 the plugin had its own layers for requests, permission checks, retries, error boundaries, loading states, tables and settings. An audit found that most of them did not work in a real Headlamp:

- Requests were sent with `fetch()` without the cluster prefix. Headlamp answers those with its own page and status 200, so permission checks always failed and health checks always succeeded.
- The error boundaries caught a crash of the details page, and reported it as a network problem.
- The settings page had a second Save button next to Headlamp's.

The unit tests mocked exactly these layers and passed.

## Decision

Use what Headlamp provides, in the way its official plugins for custom resources do:

| For | Use |
| --- | --- |
| The resource | a `KubeObject` class with `kind`, `apiName`, `apiVersion` and `isNamespaced` |
| Lists | `ResourceListView` |
| Details | `DetailsGrid`, which includes editing, deleting and events |
| Permissions | `AuthVisible`, or `getAuthorization` of the resource class |
| Other requests | `ApiProxy.clusterRequest` with an explicit cluster |
| Settings | `ConfigStore` and the Save button of the settings page |
| Errors while rendering | the error boundaries that Headlamp puts around routes and sections |

Write our own code only for what is specific to Sealed Secrets: the encryption, the controller's API and the create dialog.

`Result` types ([001](001-result-types.md)) stay for operations with an expected failure. Branded types are dropped: plaintext is a `Uint8Array` and ciphertext a `string`, which the compiler tells apart already.

## Consequences

- Filtering, sorting, keyboard access and new Headlamp features come for free, and the plugin looks like the rest of Headlamp.
- The plugin depends more on the behaviour of Headlamp's components. Component tests therefore run against the real SDK, and smoke tests against real versions of Headlamp.
- Details are a page of their own instead of a drawer on top of the list. URLs are unchanged.
