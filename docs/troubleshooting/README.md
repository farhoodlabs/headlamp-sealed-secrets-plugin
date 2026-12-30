# Troubleshooting

## Sealed Secrets is not in the sidebar

Look under **Settings → Plugins** whether `sealed-secrets` is listed and loaded. The plugin needs Headlamp v0.42 or later. In a cluster, check the log of the plugin manager container of the Headlamp pod.

## "Sealed Secrets is not installed in this cluster"

The cluster does not know the API `bitnami.com/v1alpha1`. [Install Sealed Secrets](https://github.com/bitnami-labs/sealed-secrets#installation), then reload the page.

## "Failed to fetch the certificate"

The plugin does not reach the controller. Name and namespace of its Service are under **Settings → Plugins → sealed-secrets**, and the page shows whether the controller answers there.

```bash
kubectl get service --all-namespaces | grep sealed-secrets
```

- **Not Found:** the Service has another name or namespace. Correct the settings.
- **Forbidden:** you may not reach the Service through the API server, see [Permissions](../user-guide/rbac-permissions.md).
- **Service Unavailable:** the Service has no running pod.

## The list is empty or shows "Forbidden"

You may not list SealedSecrets in all namespaces. Select a namespace in the filter, or configure allowed namespaces under **Settings → Cluster**.

## A SealedSecret is "Not Synced"

Its details page shows the message of the controller.

- **no key could decrypt secret:** it was encrypted for another cluster, with a key that no longer exists, or it was renamed or moved although its scope does not allow that. SealedSecrets that were created with version 1.0.2 or earlier of this plugin always have this error, because these versions used a wrong format. Create them again.
- **Resource already exists and is not managed by SealedSecret:** there is a Secret with the same name. Delete it, or annotate it with `sealedsecrets.bitnami.com/managed: "true"` to let the controller take it over.

## A SealedSecret stays "Pending"

The controller has not processed it. Check that it is running, and its log:

```bash
kubectl logs -n kube-system deployment/sealed-secrets-controller
```

## A change is undone after a while

The SealedSecret is managed from a Git repository, for example by Flux or Argo CD. Make the change there.

## Reporting a bug

Open an [issue](https://github.com/farhoodlabs/headlamp-sealed-secrets-plugin/issues) with the versions of the plugin (**Settings → Plugins**), Headlamp and the controller, and the messages in the browser console. Do not include secret values.
