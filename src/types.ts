/**
 * Shared types for the Sealed Secrets plugin
 */

import { K8s } from '@kinvolk/headlamp-plugin/lib';

type KubeObjectInterface = K8s.cluster.KubeObjectInterface;

/**
 * Result of an operation that can fail, instead of throwing.
 */
export type Result<T, E = string> = { ok: true; value: T } | { ok: false; error: E };

export type AsyncResult<T, E = string> = Promise<Result<T, E>>;

export function Ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function Err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

/** How tightly the ciphertext is bound to the name and namespace of the SealedSecret. */
export type SealedSecretScope = 'strict' | 'namespace-wide' | 'cluster-wide';

export interface SealedSecretSpec {
  /** Key names mapped to base64-encoded ciphertext */
  encryptedData: Record<string, string>;
  /** Template for the resulting Secret */
  template?: {
    metadata?: {
      name?: string;
      namespace?: string;
      labels?: Record<string, string>;
      annotations?: Record<string, string>;
    };
    type?: string;
  };
}

export interface SealedSecretStatus {
  conditions?: {
    type: string;
    status: 'True' | 'False' | 'Unknown';
    lastTransitionTime?: string;
    lastUpdateTime?: string;
    reason?: string;
    message?: string;
  }[];
  observedGeneration?: number;
}

export interface SealedSecretInterface extends KubeObjectInterface {
  spec: SealedSecretSpec;
  status?: SealedSecretStatus;
}

/** A SealedSecret as sent to the API server on creation. */
export interface SealedSecretManifest {
  apiVersion: string;
  kind: string;
  metadata: { name: string; namespace: string; annotations?: Record<string, string> };
  spec: SealedSecretSpec;
}

/** Where to find the Sealed Secrets controller in a cluster. */
export interface ControllerConfig {
  /** Name of the controller's Service */
  controllerName: string;
  /** Namespace of the controller's Service */
  controllerNamespace: string;
}

export interface CertificateInfo {
  validFrom: Date;
  validTo: Date;
  isExpired: boolean;
  /** Days until expiry (negative if expired) */
  daysUntilExpiry: number;
  /** SHA-256 fingerprint of the certificate, as colon-separated upper-case hex */
  fingerprint: string;
}

/** The public certificate the controller currently hands out for sealing. */
export interface ControllerCertificate {
  pem: string;
  info: CertificateInfo;
}
