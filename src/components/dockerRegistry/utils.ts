export const normalizeOCIRegistryURL = (registryURL: string): string => {
    let normalizedURL = registryURL.trim()
    const lowerCaseURL = normalizedURL.toLowerCase()

    const scheme = ['oci://', 'https://', 'http://'].find((candidate) => lowerCaseURL.startsWith(candidate))
    if (scheme) {
        normalizedURL = normalizedURL.slice(scheme.length)
    }

    return normalizedURL.replace(/^\/+|\/+$/g, '')
}

export const normalizeOCIChartRepository = (repositoryName: string, registryURL: string): string => {
    const normalizedRepository = normalizeOCIRegistryURL(repositoryName)
    const normalizedRegistryURL = normalizeOCIRegistryURL(registryURL)

    if (!normalizedRegistryURL) {
        return normalizedRepository
    }
    if (normalizedRepository === normalizedRegistryURL) {
        return ''
    }

    const registryPrefix = `${normalizedRegistryURL}/`
    return normalizedRepository.startsWith(registryPrefix)
        ? normalizedRepository.slice(registryPrefix.length)
        : normalizedRepository
}
