/**
 * Access to the Sealed Secrets controller and its sealing keys
 *
 * Everything goes through Headlamp's ApiProxy, which adds the cluster prefix and the
 * user's credentials. A plain fetch() of an API path never reaches the cluster:
 * Headlamp answers it with its own index.html and status 200.
 */

import { ApiProxy, K8s } from '@kinvolk/headlamp-plugin/lib';
import {
  AsyncResult,
  ControllerCertificate,
  ControllerConfig,
  Err,
  Ok,
  SealedSecretInterface,
} from '../types';
import { parseCertificateInfo } from './crypto';
import { errorMessage } from './errors';
import { SEALED_SECRET_API_VERSION } from './SealedSecretCRD';

export type ControllerHealth =
  | { healthy: true; latencyMs: number }
  | { healthy: false; error: string };

export interface SealingKey {
  name: string;
  created: string;
  /** The newest active key, which the controller seals with */
  isCurrent: boolean;
  compromised: boolean;
}

const SEALING_KEY_LABEL = 'sealedsecrets.bitnami.com/sealed-secrets-key';
const CONTROLLER_TIMEOUT_MS = 5000;

/**
 * Send a request to the controller through the API server's service proxy.
 *
 * Like kubeseal, addresses the port by its name. The Role that ships with Sealed
 * Secrets lets every authenticated user proxy to `http:<service>:<port name>`, but not
 * to a port number.
 */
async function controllerRequest(
  cluster: string,
  config: ControllerConfig,
  path: string,
  params: { method?: string; body?: string; headers?: Record<string, string> } = {}
): Promise<Response> {
  const services = `/api/v1/namespaces/${encodeURIComponent(config.controllerNamespace)}/services`;
  const name = encodeURIComponent(config.controllerName);
  const service = await ApiProxy.clusterRequest(`${services}/${name}`, {
    cluster,
    timeout: CONTROLLER_TIMEOUT_MS,
  });
  const port = encodeURIComponent(service?.spec?.ports?.[0]?.name ?? '');
  return ApiProxy.clusterRequest(`${services}/http:${name}:${port}/proxy${path}`, {
    cluster,
    isJSON: false,
    timeout: CONTROLLER_TIMEOUT_MS,
    ...params,
  });
}

/** Fetch the public certificate the controller currently seals with. */
export async function fetchCertificate(
  cluster: string,
  config: ControllerConfig
): AsyncResult<ControllerCertificate> {
  try {
    const response = await controllerRequest(cluster, config, '/v1/cert.pem');
    const pem = await response.text();
    const info = parseCertificateInfo(pem);
    return info.ok ? Ok({ pem, info: info.value }) : info;
  } catch (error) {
    return Err(errorMessage(error));
  }
}

export async function checkControllerHealth(
  cluster: string,
  config: ControllerConfig
): Promise<ControllerHealth> {
  const start = Date.now();
  try {
    const response = await controllerRequest(cluster, config, '/healthz');
    const body = (await response.text()).trim();
    return body === 'ok'
      ? { healthy: true, latencyMs: Date.now() - start }
      : { healthy: false, error: 'The service did not answer like a Sealed Secrets controller' };
  } catch (error) {
    return { healthy: false, error: errorMessage(error) };
  }
}

/**
 * Let the controller re-encrypt a SealedSecret with its current key.
 *
 * @returns the new `encryptedData`. The resource in the cluster is not changed.
 */
export async function reencrypt(
  cluster: string,
  config: ControllerConfig,
  sealedSecret: SealedSecretInterface
): AsyncResult<Record<string, string>> {
  const { name, namespace, annotations } = sealedSecret.metadata;
  try {
    const response = await controllerRequest(cluster, config, '/v1/rotate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apiVersion: SEALED_SECRET_API_VERSION,
        kind: 'SealedSecret',
        metadata: { name, namespace, annotations },
        spec: sealedSecret.spec,
      }),
    });
    const rotated: Partial<SealedSecretInterface> = await response.json();
    const encryptedData = rotated.spec?.encryptedData;
    if (
      // /v1/rotate marshals a newly built object and may omit TypeMeta.
      (rotated.kind !== undefined && rotated.kind !== 'SealedSecret') ||
      (rotated.apiVersion !== undefined && rotated.apiVersion !== SEALED_SECRET_API_VERSION) ||
      rotated.metadata?.name !== name ||
      rotated.metadata?.namespace !== namespace
    ) {
      return Err('The controller returned a different resource. Nothing was updated.');
    }
    const keys = Object.keys(sealedSecret.spec.encryptedData ?? {});
    if (
      !keys.length ||
      !encryptedData ||
      typeof encryptedData !== 'object' ||
      Array.isArray(encryptedData) ||
      Object.keys(encryptedData).length !== keys.length ||
      keys.some(
        key =>
          !Object.prototype.hasOwnProperty.call(encryptedData, key) ||
          typeof encryptedData[key] !== 'string' ||
          !encryptedData[key].trim()
      )
    ) {
      return Err('The controller returned incomplete encrypted data. Nothing was updated.');
    }
    return Ok(encryptedData);
  } catch (error) {
    return Err(errorMessage(error));
  }
}

/**
 * List the controller's sealing keys, newest first.
 *
 * Sealing keys are Secrets that contain the private key for every SealedSecret in the
 * cluster. Only their metadata is requested, so that the private keys never reach the
 * browser.
 */
export async function listSealingKeys(
  cluster: string,
  namespace: string
): AsyncResult<SealingKey[]> {
  try {
    const list: { items?: { metadata: K8s.cluster.KubeMetadata }[] } =
      await ApiProxy.clusterRequest(
        `/api/v1/namespaces/${encodeURIComponent(namespace)}/secrets`,
        {
          cluster,
          headers: { Accept: 'application/json;as=PartialObjectMetadataList;g=meta.k8s.io;v=v1' },
        },
        { labelSelector: SEALING_KEY_LABEL }
      );
    const keys = (list.items ?? [])
      .map(({ metadata }) => ({
        name: metadata.name,
        created: metadata.creationTimestamp,
        compromised: metadata.labels?.[SEALING_KEY_LABEL] === 'compromised',
      }))
      .sort((a, b) => Date.parse(b.created) - Date.parse(a.created));
    const current = keys.find(key => !key.compromised);
    return Ok(keys.map(key => ({ ...key, isCurrent: key === current })));
  } catch (error) {
    return Err(errorMessage(error));
  }
}
