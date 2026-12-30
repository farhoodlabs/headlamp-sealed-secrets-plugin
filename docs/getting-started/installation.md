# Installation

## Requirements

- Headlamp v0.42 or later
- The Sealed Secrets controller in your cluster, see its [installation instructions](https://github.com/bitnami-labs/sealed-secrets#installation)

## Headlamp desktop

1. Open the **Plugin Catalog** in Headlamp.
2. Search for **Sealed Secrets** and install it.
3. Reload Headlamp when asked to.

## Headlamp in a cluster

Let the plugin manager of the [Headlamp Helm chart](https://headlamp.dev/docs/latest/installation/in-cluster/) install the plugin from ArtifactHub.

Keep all existing plugins in the list. On newer charts such as v0.47, `pluginsManager.config` takes precedence over `configContent`. If you use structured configuration, append the entry to `pluginsManager.config.plugins` there. The example below also works on v0.42. Enable watching as shown or restart Headlamp after installation. Reload the browser and verify the loaded `sealed-secrets` version under **Settings → Plugins**.

```yaml
config:
  watchPlugins: true
pluginsManager:
  enabled: true
  configContent: |
    plugins:
      - name: headlamp-sealed-secrets
        source: https://artifacthub.io/packages/headlamp/headlamp-sealed-secrets/headlamp-sealed-secrets
```

## Check the installation

**Sealed Secrets** appears in the sidebar of a cluster. If it does not, look under **Settings → Plugins** whether `sealed-secrets` is listed as loaded.

## Tell the plugin where the controller is

The plugin expects the controller's Service to be `sealed-secrets-controller` in the namespace `kube-system`, like the manifests of the Sealed Secrets project. The Helm chart uses the name of the release instead. To find it:

```bash
kubectl get service --all-namespaces | grep sealed-secrets
```

Enter name and namespace under **Settings → Plugins → sealed-secrets**. The page shows whether the controller answers there. Press **Save** at the bottom of the page.

The setting is stored in your browser, separately for every cluster.
