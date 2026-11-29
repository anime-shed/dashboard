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

export interface ManifestAuditDetails {
    lastChangedBy?: string
    lastAction?: string
    lastActionAt?: string
    lastActionSource?: string
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

const getStringValue = (value: unknown): string | undefined => (typeof value === 'string' && value ? value : undefined)

export const getManifestAuditDetails = (manifest: unknown): ManifestAuditDetails => {
    if (!isRecord(manifest) || !isRecord(manifest.metadata) || !isRecord(manifest.metadata.annotations)) {
        return {}
    }

    const { annotations } = manifest.metadata
    return {
        lastChangedBy: getStringValue(annotations['devtron.ai/last-changed-by']),
        lastAction: getStringValue(annotations['devtron.ai/last-action']),
        lastActionAt: getStringValue(annotations['devtron.ai/last-action-at']),
        lastActionSource: getStringValue(annotations['devtron.ai/last-action-source']),
    }
}

export const formatManifestAction = (action: string): string =>
    action
        .split('-')
        .filter(Boolean)
        .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
        .join(' ')
