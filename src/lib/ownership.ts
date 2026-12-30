import { K8s } from '@kinvolk/headlamp-plugin/lib';
import { SealedSecret } from './SealedSecretCRD';

export type Association = 'owned' | 'independent' | 'foreign' | 'unverified';

export function association(item: SealedSecret, metadata: K8s.cluster.KubeMetadata): Association {
  const controller = metadata.ownerReferences?.find(ref => ref.controller);
  if (
    controller &&
    item.metadata.uid &&
    controller.uid === item.metadata.uid &&
    controller.kind === 'SealedSecret' &&
    controller.name === item.getName() &&
    controller.apiVersion.split('/')[0] === 'bitnami.com'
  )
    return 'owned';
  if (
    metadata.annotations?.['sealedsecrets.bitnami.com/patch'] === 'true' ||
    item.spec.template?.metadata?.annotations?.[
      'sealedsecrets.bitnami.com/skip-set-owner-references'
    ] === 'true'
  )
    return 'independent';
  return controller ? 'foreign' : 'unverified';
}
