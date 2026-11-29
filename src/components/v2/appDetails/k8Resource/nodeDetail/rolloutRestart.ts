/*
 * Copyright (c) 2024. Devtron Inc.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { getK8sResourceList, SelectedResourceType } from '@devtron-labs/devtron-fe-common-lib'

import { AppDetails } from '../../appDetails.type'
import { getManifestResource, updateManifestResourceHelmApps } from './nodeDetail.api'

export interface DeploymentSecretUsage {
    name: string
    namespace: string
    resource: SelectedResourceType
}

const RESTARTABLE_DEPLOYMENT_GVK = {
    Group: 'apps',
    Version: 'v1',
    Kind: 'Deployment',
}

export const getRolloutRestartPatch = (): string => {
    const restartedAt = new Date().toISOString()

    return JSON.stringify({
        metadata: {
            annotations: {
                'devtron.ai/restartedAt': restartedAt,
            },
        },
        spec: {
            template: {
                metadata: {
                    annotations: {
                        'devtron.ai/activity': restartedAt,
                    },
                },
            },
        },
    })
}

export const restartResourceBrowserWorkload = async (resource: SelectedResourceType) =>
    updateManifestResourceHelmApps(
        {} as AppDetails,
        resource.name,
        resource.kind.toLowerCase(),
        getRolloutRestartPatch(),
        true,
        resource,
    )

const secretReferenceMatches = (podSpec: Record<string, any>, secretName: string): boolean => {
    const containers = [...(podSpec?.containers ?? []), ...(podSpec?.initContainers ?? [])]

    const usesSecretInEnv = containers.some((container) =>
        (container?.env ?? []).some((env) => env?.valueFrom?.secretKeyRef?.name === secretName),
    )
    const usesSecretInEnvFrom = containers.some((container) =>
        (container?.envFrom ?? []).some((envFrom) => envFrom?.secretRef?.name === secretName),
    )
    const usesSecretVolume = (podSpec?.volumes ?? []).some((volume) => volume?.secret?.secretName === secretName)
    const usesImagePullSecret = (podSpec?.imagePullSecrets ?? []).some((secret) => secret?.name === secretName)

    return usesSecretInEnv || usesSecretInEnvFrom || usesSecretVolume || usesImagePullSecret
}

export const getDeploymentsUsingSecret = async ({
    clusterId,
    namespace,
    secretName,
    clusterName = '',
}: {
    clusterId: number
    namespace: string
    secretName: string
    clusterName?: string
}): Promise<DeploymentSecretUsage[]> => {
    const deploymentListPayload = {
        clusterId,
        k8sRequest: {
            resourceIdentifier: {
                groupVersionKind: RESTARTABLE_DEPLOYMENT_GVK,
                namespace,
                name: '',
            },
        },
    } as Parameters<typeof getK8sResourceList>[0]

    const deploymentListResponse = await getK8sResourceList(deploymentListPayload)
    const deploymentRows = deploymentListResponse?.result?.data ?? []

    const manifests = await Promise.allSettled(
        deploymentRows.map(async (deploymentRow) => {
            const deploymentName = deploymentRow.name as string
            const deploymentNamespace = (deploymentRow.namespace as string) || namespace
            const resource = {
                clusterId,
                clusterName,
                kind: RESTARTABLE_DEPLOYMENT_GVK.Kind,
                version: RESTARTABLE_DEPLOYMENT_GVK.Version,
                group: RESTARTABLE_DEPLOYMENT_GVK.Group,
                namespace: deploymentNamespace,
                name: deploymentName,
                containers: [],
            } as SelectedResourceType

            const manifestResponse = await getManifestResource(
                {} as AppDetails,
                deploymentName,
                RESTARTABLE_DEPLOYMENT_GVK.Kind.toLowerCase(),
                true,
                resource,
            )
            const manifest = (manifestResponse as any)?.result?.manifestResponse?.manifest

            if (!secretReferenceMatches(manifest?.spec?.template?.spec, secretName)) {
                return null
            }

            return {
                name: deploymentName,
                namespace: deploymentNamespace,
                resource,
            }
        }),
    )

    return manifests.flatMap((manifestResult) =>
        manifestResult.status === 'fulfilled' && manifestResult.value ? [manifestResult.value] : [],
    )
}
