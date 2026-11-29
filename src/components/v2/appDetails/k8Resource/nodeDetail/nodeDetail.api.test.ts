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

import { describe, expect, it, vi } from 'vitest'

import type { SelectedResourceType } from '@devtron-labs/devtron-fe-common-lib'

import { AppDetails } from '../../appDetails.type'
import { getResourceRequestPayload } from './nodeDetail.api'
import { RESOURCE_OPERATION_ROLLOUT_RESTART } from './rolloutRestart'

vi.mock('../../../../../config', () => ({
    CUSTOM_LOGS_FILTER: {},
    Routes: {
        MANIFEST: 'k8s/resource',
    },
}))

vi.mock('@Components/common', () => ({
    importComponentFromFELibrary: vi.fn(() => null),
}))

vi.mock('./nodeDetail.util', () => ({
    getDeploymentType: vi.fn(),
    getK8sResourcePayloadAppType: vi.fn(),
}))

vi.mock('@devtron-labs/devtron-fe-common-lib', () => ({
    post: vi.fn(),
    put: vi.fn(),
    trash: vi.fn(),
    createResourceRequestBody: ({ clusterId, group, version, kind, name, namespace, updatedManifest }) => ({
        appId: '',
        clusterId,
        k8sRequest: {
            resourceIdentifier: {
                groupVersionKind: {
                    Group: group,
                    Version: version,
                    Kind: kind,
                },
                name,
                namespace,
            },
            patch: updatedManifest,
        },
    }),
    DeploymentAppTypes: {
        DEVTRON_APP: 'devtron_app',
        HELM_APP: 'helm_app',
    },
}))

describe('getResourceRequestPayload', () => {
    it('includes the server-validated operation for resource browser rollout restarts', () => {
        const selectedResource = {
            clusterId: 2,
            clusterName: 'default_cluster',
            kind: 'Deployment',
            version: 'v1',
            group: 'apps',
            namespace: 'prod',
            name: 'demo',
            containers: [],
        } as SelectedResourceType

        const payload = getResourceRequestPayload({
            appDetails: {} as AppDetails,
            nodeName: 'demo',
            nodeType: 'deployment',
            isResourceBrowserView: true,
            selectedResource,
            updatedManifest: '{"kind":"Deployment"}',
            operation: RESOURCE_OPERATION_ROLLOUT_RESTART,
        }) as Record<string, unknown>

        expect(payload.operation).toBe(RESOURCE_OPERATION_ROLLOUT_RESTART)
        expect(payload.k8sRequest).toMatchObject({
            resourceIdentifier: {
                name: 'demo',
                namespace: 'prod',
            },
            patch: '{"kind":"Deployment"}',
        })
    })

    it('omits operation for ordinary manifest updates', () => {
        const selectedResource = {
            clusterId: 2,
            clusterName: 'default_cluster',
            kind: 'Deployment',
            version: 'v1',
            group: 'apps',
            namespace: 'prod',
            name: 'demo',
            containers: [],
        } as SelectedResourceType

        const payload = getResourceRequestPayload({
            appDetails: {} as AppDetails,
            nodeName: 'demo',
            nodeType: 'deployment',
            isResourceBrowserView: true,
            selectedResource,
            updatedManifest: '{"kind":"Deployment"}',
        }) as Record<string, unknown>

        expect(payload).not.toHaveProperty('operation')
    })
})
