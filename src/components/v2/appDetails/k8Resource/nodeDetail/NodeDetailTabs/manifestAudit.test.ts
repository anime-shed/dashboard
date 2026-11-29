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

import { describe, expect, it } from 'vitest'

import { formatManifestAction, getManifestAuditDetails } from './manifestAudit'

describe('getManifestAuditDetails', () => {
    it('reads restart audit annotations inherited by a pod', () => {
        expect(
            getManifestAuditDetails({
                metadata: {
                    annotations: {
                        'devtron.ai/last-changed-by': 'user@example.com',
                        'devtron.ai/last-action': 'rollout-restart',
                        'devtron.ai/last-action-at': '2026-03-08T12:30:00.123456789Z',
                        'devtron.ai/last-action-source': 'resource-browser',
                    },
                },
            }),
        ).toEqual({
            lastChangedBy: 'user@example.com',
            lastAction: 'rollout-restart',
            lastActionAt: '2026-03-08T12:30:00.123456789Z',
            lastActionSource: 'resource-browser',
        })
    })

    it('ignores missing, malformed, and non-string audit metadata', () => {
        expect(getManifestAuditDetails(undefined)).toEqual({})
        expect(getManifestAuditDetails({ metadata: { annotations: null } })).toEqual({})
        expect(
            getManifestAuditDetails({
                metadata: {
                    annotations: {
                        'devtron.ai/last-changed-by': 10,
                        'devtron.ai/last-action': '',
                    },
                },
            }),
        ).toEqual({})
    })
})

describe('formatManifestAction', () => {
    it('formats bounded machine action names for display', () => {
        expect(formatManifestAction('rollout-restart')).toBe('Rollout Restart')
    })
})
