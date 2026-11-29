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

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getK8sResourceList, type SelectedResourceType } from '@devtron-labs/devtron-fe-common-lib'

import { getManifestResource, updateManifestResourceHelmApps } from './nodeDetail.api'
import {
    getDeploymentsUsingSecret,
    podSpecUsesSecret,
    RESOURCE_OPERATION_ROLLOUT_RESTART,
    restartResourceBrowserWorkload,
} from './rolloutRestart'

vi.mock('@devtron-labs/devtron-fe-common-lib', () => ({
    getK8sResourceList: vi.fn(),
}))

vi.mock('./nodeDetail.api', () => ({
    getManifestResource: vi.fn(),
    updateManifestResourceHelmApps: vi.fn(),
}))

const createDeploymentResource = (): SelectedResourceType =>
    ({
        clusterId: 2,
        clusterName: 'default_cluster',
        kind: 'Deployment',
        version: 'v1',
        group: 'apps',
        namespace: 'az-cost',
        name: 'fa-azure-cost',
        containers: [],
    }) as SelectedResourceType

describe('restartResourceBrowserWorkload', () => {
    const createLiveDeploymentManifest = () => ({
        apiVersion: 'apps/v1',
        kind: 'Deployment',
        metadata: {
            name: 'fa-azure-cost',
            namespace: 'az-cost',
            resourceVersion: '12345',
            annotations: {
                'existing.annotation': 'preserved',
            },
        },
        spec: {
            selector: {
                matchLabels: {
                    app: 'fa-azure-cost',
                },
            },
            template: {
                metadata: {
                    labels: {
                        app: 'fa-azure-cost',
                    },
                    annotations: {
                        'existing.template.annotation': 'preserved',
                    },
                },
                spec: {
                    containers: [
                        {
                            name: 'fa-azure-cost',
                            image: 'example.com/fa-azure-cost:latest',
                        },
                    ],
                },
            },
        },
        status: {
            replicas: 1,
        },
    })

    const mockLiveManifest = (manifest: unknown) => {
        vi.mocked(getManifestResource).mockResolvedValue({
            result: {
                manifestResponse: {
                    manifest,
                },
            },
        } as never)
    }

    it('submits the complete live deployment with restart annotations merged into it', async () => {
        mockLiveManifest(createLiveDeploymentManifest())
        vi.mocked(updateManifestResourceHelmApps).mockResolvedValue({} as never)

        await restartResourceBrowserWorkload(createDeploymentResource())

        expect(getManifestResource).toHaveBeenCalledOnce()
        expect(updateManifestResourceHelmApps).toHaveBeenCalledOnce()
        expect(vi.mocked(updateManifestResourceHelmApps).mock.calls[0][7]).toBe(RESOURCE_OPERATION_ROLLOUT_RESTART)
        const updatedManifest = JSON.parse(vi.mocked(updateManifestResourceHelmApps).mock.calls[0][3])

        expect(updatedManifest.metadata.name).toBe('fa-azure-cost')
        expect(updatedManifest.metadata.namespace).toBe('az-cost')
        expect(updatedManifest.metadata.resourceVersion).toBe('12345')
        expect(updatedManifest.metadata.annotations['existing.annotation']).toBe('preserved')
        expect(updatedManifest.spec.selector).toEqual({
            matchLabels: {
                app: 'fa-azure-cost',
            },
        })
        expect(updatedManifest.spec.template.spec.containers).toEqual([
            {
                name: 'fa-azure-cost',
                image: 'example.com/fa-azure-cost:latest',
            },
        ])
        expect(updatedManifest.spec.template.metadata.annotations['existing.template.annotation']).toBe('preserved')
        expect(updatedManifest.status).toEqual({
            replicas: 1,
        })

        const workloadTimestamp = updatedManifest.metadata.annotations['devtron.ai/restartedAt']
        const templateTimestamp = updatedManifest.spec.template.metadata.annotations['devtron.ai/activity']
        expect(workloadTimestamp).toBe(templateTimestamp)
        expect(Number.isNaN(Date.parse(workloadTimestamp))).toBe(false)
    })

    it('does not submit an update when the live manifest is unavailable', async () => {
        mockLiveManifest(undefined)

        await expect(restartResourceBrowserWorkload(createDeploymentResource())).rejects.toThrow(
            'Unable to fetch the live deployment manifest',
        )
        expect(updateManifestResourceHelmApps).not.toHaveBeenCalled()
    })
})

describe('podSpecUsesSecret', () => {
    it.each([
        [
            'container env secretKeyRef',
            {
                containers: [
                    {
                        env: [
                            { name: 'PASSWORD', valueFrom: { secretKeyRef: { name: 'app-secret', key: 'password' } } },
                        ],
                    },
                ],
            },
        ],
        [
            'init container envFrom secretRef',
            {
                initContainers: [{ envFrom: [{ secretRef: { name: 'app-secret' } }] }],
            },
        ],
        [
            'secret volume',
            {
                volumes: [{ name: 'secret-volume', secret: { secretName: 'app-secret' } }],
            },
        ],
        [
            'projected secret volume',
            {
                volumes: [
                    {
                        name: 'projected-secret',
                        projected: { sources: [{ secret: { name: 'app-secret' } }] },
                    },
                ],
            },
        ],
        [
            'CSI node publish secret',
            {
                volumes: [
                    {
                        name: 'csi-volume',
                        csi: { nodePublishSecretRef: { name: 'app-secret' } },
                    },
                ],
            },
        ],
        [
            'image pull secret',
            {
                imagePullSecrets: [{ name: 'app-secret' }],
            },
        ],
        [
            'ephemeral container secret reference',
            {
                ephemeralContainers: [{ envFrom: [{ secretRef: { name: 'app-secret' } }] }],
            },
        ],
    ])('detects %s', (_description, podSpec) => {
        expect(podSpecUsesSecret(podSpec, 'app-secret')).toBe(true)
    })

    it('does not match a different secret name', () => {
        const podSpec = {
            containers: [
                {
                    env: [{ name: 'PASSWORD', valueFrom: { secretKeyRef: { name: 'other-secret', key: 'password' } } }],
                },
            ],
            imagePullSecrets: [{ name: 'registry-secret' }],
        }

        expect(podSpecUsesSecret(podSpec, 'app-secret')).toBe(false)
    })

    it('does not match missing or malformed pod specs', () => {
        expect(podSpecUsesSecret(undefined, 'app-secret')).toBe(false)
        expect(podSpecUsesSecret(null, 'app-secret')).toBe(false)
        expect(podSpecUsesSecret({}, 'app-secret')).toBe(false)
    })
})

describe('getDeploymentsUsingSecret', () => {
    const deploymentListResponse = {
        result: {
            data: [
                { name: 'fa-azure-cost', namespace: 'az-cost' },
                { name: 'unrelated-deployment', namespace: 'az-cost' },
            ],
        },
    }

    it('returns only deployments whose pod spec references the secret', async () => {
        vi.mocked(getK8sResourceList).mockResolvedValue(deploymentListResponse as never)
        vi.mocked(getManifestResource).mockImplementation(async (_appDetails, deploymentName) => {
            const usesSecret = deploymentName === 'fa-azure-cost'

            return {
                result: {
                    manifestResponse: {
                        manifest: {
                            spec: {
                                template: {
                                    spec: usesSecret
                                        ? {
                                              containers: [
                                                  {
                                                      envFrom: [{ secretRef: { name: 'az-cost-secrets' } }],
                                                  },
                                              ],
                                          }
                                        : { containers: [] },
                                },
                            },
                        },
                    },
                },
            } as never
        })

        const result = await getDeploymentsUsingSecret({
            clusterId: 2,
            clusterName: 'default_cluster',
            namespace: 'az-cost',
            secretName: 'az-cost-secrets',
        })

        expect(result.inspectionErrors).toEqual([])
        expect(result.deployments).toHaveLength(1)
        expect(result.deployments[0].name).toBe('fa-azure-cost')
        expect(result.deployments[0].resource.namespace).toBe('az-cost')
    })

    it('keeps manifest inspection failures visible instead of silently treating them as unused', async () => {
        vi.mocked(getK8sResourceList).mockResolvedValue(deploymentListResponse as never)
        vi.mocked(getManifestResource).mockImplementation(async (_appDetails, deploymentName) => {
            if (deploymentName === 'unrelated-deployment') {
                throw new Error('permission-denied')
            }

            return {
                result: {
                    manifestResponse: {
                        manifest: {
                            spec: {
                                template: {
                                    spec: {
                                        containers: [
                                            {
                                                envFrom: [{ secretRef: { name: 'az-cost-secrets' } }],
                                            },
                                        ],
                                    },
                                },
                            },
                        },
                    },
                },
            } as never
        })

        const result = await getDeploymentsUsingSecret({
            clusterId: 2,
            clusterName: 'default_cluster',
            namespace: 'az-cost',
            secretName: 'az-cost-secrets',
        })

        expect(result.deployments).toHaveLength(1)
        expect(result.inspectionErrors).toEqual([
            {
                name: 'unrelated-deployment',
                namespace: 'az-cost',
                message: 'permission-denied',
            },
        ])
    })
})

beforeEach(() => {
    vi.clearAllMocks()
})
