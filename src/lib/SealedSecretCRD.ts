/**
 * SealedSecret custom resource
 */

import { K8s } from '@kinvolk/headlamp-plugin/lib';
import {
  SealedSecretInterface,
  SealedSecretScope,
  SealedSecretSpec,
  SealedSecretStatus,
} from '../types';
import { Message } from './messages';

const { KubeObject } = K8s.cluster;

/** The only version the SealedSecret CRD has ever served. */
export const SEALED_SECRET_API_VERSION = 'bitnami.com/v1alpha1';

export const CLUSTER_WIDE_ANNOTATION = 'sealedsecrets.bitnami.com/cluster-wide';
export const NAMESPACE_WIDE_ANNOTATION = 'sealedsecrets.bitnami.com/namespace-wide';

/** Names of the plugin's routes, used by Headlamp to build links to SealedSecrets. */
export const LIST_ROUTE = 'sealedsecrets';
export const DETAILS_ROUTE = 'sealedsecret';

export type SyncStatus = 'Synced' | 'Not Synced' | 'Pending';

export class SealedSecret extends KubeObject<SealedSecretInterface> {
  static kind = 'SealedSecret';
  static apiName = 'sealedsecrets';
  static apiVersion = SEALED_SECRET_API_VERSION;
  static isNamespaced = true;

  static get listRoute(): string {
    return LIST_ROUTE;
  }

  static get detailsRoute(): string {
    return DETAILS_ROUTE;
  }

  get spec(): SealedSecretSpec {
    return this.jsonData.spec;
  }

  get status(): SealedSecretStatus | undefined {
    return this.jsonData.status;
  }

  get scope(): SealedSecretScope {
    const annotations = this.metadata.annotations ?? {};
    // Same precedence as the controller: cluster-wide wins over namespace-wide.
    if (annotations[CLUSTER_WIDE_ANNOTATION] === 'true') return 'cluster-wide';
    if (annotations[NAMESPACE_WIDE_ANNOTATION] === 'true') return 'namespace-wide';
    return 'strict';
  }

  get encryptedKeys(): string[] {
    return Object.keys(this.spec?.encryptedData ?? {});
  }

  get syncCondition() {
    const observed = this.status?.observedGeneration;
    const generation = this.metadata.generation;
    if (observed !== undefined && generation !== undefined && observed < generation)
      return undefined;
    return this.status?.conditions?.find(condition => condition.type === 'Synced');
  }

  /** 'Pending' while waiting for the controller to observe this generation. */
  get syncStatus(): SyncStatus {
    switch (this.syncCondition?.status) {
      case 'True':
        return 'Synced';
      case 'False':
        return 'Not Synced';
      default:
        return 'Pending';
    }
  }
}

const SCOPE_LABELS: Record<SealedSecretScope, Message> = {
  strict: 'Strict',
  'namespace-wide': 'Namespace-wide',
  'cluster-wide': 'Cluster-wide',
};

export function formatScope(scope: SealedSecretScope): Message {
  return SCOPE_LABELS[scope];
}
