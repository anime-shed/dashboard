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

import { getK8sResourceList, type SelectedResourceType } from '@devtron-labs/devtron-fe-common-lib'

import { AppDetails } from '../../appDetails.type'
import { getManifestResource, updateManifestResourceHelmApps } from './nodeDetail.api'

export interface DeploymentSecretUsage {
    name: string
    namespace: string
    resource: SelectedResourceType
}

export interface DeploymentInspectionError {
    name: string
    namespace: string
    message: string
}

export interface DeploymentSecretScanResult {
    deployments: DeploymentSecretUsage[]
    inspectionErrors: DeploymentInspectionError[]
}

const RESTARTABLE_DEPLOYMENT_GVK = {
    Group: 'apps',
    Version: 'v1',
    Kind: 'Deployment',
}

export const getRolloutRestartPatch = ({
    name,
    namespace,
}: Pick<SelectedResourceType, 'name' | 'namespace'>): string => {
    const restartedAt = new Date().toISOString()

    return JSON.stringify({
        metadata: {
            name,
            namespace,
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
        getRolloutRestartPatch(resource),
        true,
        resource,
    )

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

export const podSpecUsesSecret = (value: unknown, secretName: string): boolean => {
    if (Array.isArray(value)) {
        return value.some((item) => podSpecUsesSecret(item, secretName))
    }

    if (!isRecord(value)) {
        return false
    }

    return Object.entries(value).some(([key, nestedValue]) => {
        if (
            (key === 'secretKeyRef' || key === 'secretRef' || key === 'nodePublishSecretRef') &&
            isRecord(nestedValue) &&
            nestedValue.name === secretName
        ) {
            return true
        }

        if (key === 'secret' && isRecord(nestedValue) && nestedValue.name === secretName) {
            return true
        }

        if (key === 'secretName' && nestedValue === secretName) {
            return true
        }

        if (
            key === 'imagePullSecrets' &&
            Array.isArray(nestedValue) &&
            nestedValue.some((secret) => isRecord(secret) && secret.name === secretName)
        ) {
            return true
        }

        return podSpecUsesSecret(nestedValue, secretName)
    })
}

const getErrorMessage = (error: unknown): string => {
    if (isRecord(error)) {
        const { errors } = error
        if (Array.isArray(errors) && isRecord(errors[0]) && typeof errors[0].userMessage === 'string') {
            return errors[0].userMessage
        }

        if (typeof error.message === 'string') {
            return error.message
        }
    }

    return 'Unable to inspect this deployment'
}

const scanDeploymentForSecret = async ({
    deploymentRow,
    clusterId,
    clusterName,
    namespace,
    secretName,
}: {
    deploymentRow: Record<string, unknown>
    clusterId: number
    clusterName: string
    namespace: string
    secretName: string
}): Promise<DeploymentSecretUsage | null> => {
    const { name, namespace: deploymentRowNamespace } = deploymentRow
    const deploymentName = name as string
    const deploymentNamespace = (deploymentRowNamespace as string) || namespace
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

    if (!podSpecUsesSecret(manifest?.spec?.template?.spec, secretName)) {
        return null
    }

    return {
        name: deploymentName,
        namespace: deploymentNamespace,
        resource,
    }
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
}): Promise<DeploymentSecretScanResult> => {
    const deploymentListPayload = {
        clusterId,
        k8sRequest: {
            resourceIdentifier: {
                groupVersionKind: RESTARTABLE_DEPLOYMENT_GVK,
                namespace,
            },
        },
    } as Parameters<typeof getK8sResourceList>[0]

    const deploymentListResponse = await getK8sResourceList(deploymentListPayload)
    const deploymentRows = deploymentListResponse?.result?.data ?? []
    const scanResults = await Promise.allSettled(
        deploymentRows.map((deploymentRow) =>
            scanDeploymentForSecret({ deploymentRow, clusterId, clusterName, namespace, secretName }),
        ),
    )

    return scanResults.reduce<DeploymentSecretScanResult>(
        (result, scanResult, index) => {
            if (scanResult.status === 'fulfilled') {
                if (scanResult.value) {
                    result.deployments.push(scanResult.value)
                }
            } else {
                const deploymentRow = deploymentRows[index]
                result.inspectionErrors.push({
                    name: (deploymentRow?.name as string) || 'unknown',
                    namespace: (deploymentRow?.namespace as string) || namespace,
                    message: getErrorMessage(scanResult.reason),
                })
            }

            return result
        },
        {
            deployments: [],
            inspectionErrors: [],
        },
    )
}
