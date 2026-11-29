import { describe, expect, it } from 'vitest'

import { normalizeOCIChartRepository, normalizeOCIRegistryURL } from './utils'

describe('normalizeOCIRegistryURL', () => {
    it.each([
        ['oci://ghcr.io/', 'ghcr.io'],
        ['https://ghcr.io/nginx/charts/', 'ghcr.io/nginx/charts'],
        [' ghcr.io ', 'ghcr.io'],
    ])('normalizes %s to %s', (input, expected) => {
        expect(normalizeOCIRegistryURL(input)).toBe(expected)
    })
})

describe('normalizeOCIChartRepository', () => {
    it.each([
        ['nginx/charts/nginx-ingress', 'ghcr.io', 'nginx/charts/nginx-ingress'],
        ['oci://ghcr.io/nginx/charts/nginx-ingress', 'ghcr.io', 'nginx/charts/nginx-ingress'],
        ['https://ghcr.io/dragonflydb/dragonfly/helm/dragonfly', 'ghcr.io', 'dragonflydb/dragonfly/helm/dragonfly'],
        ['oci://ghcr.io/nginx/charts/nginx-ingress', 'ghcr.io/nginx/charts', 'nginx-ingress'],
        ['oci://ghcr.io/quenchworks/charts/cockroachdb', 'oci://ghcr.io/', 'quenchworks/charts/cockroachdb'],
        ['ghcr.io/nginx/charts', 'ghcr.io/nginx/charts', ''],
    ])('normalizes %s for registry %s', (repositoryName, registryURL, expected) => {
        expect(normalizeOCIChartRepository(repositoryName, registryURL)).toBe(expected)
    })
})
