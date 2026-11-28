import { describe, expect, test } from 'vitest'

import {
    decodeSecretValueFromBase64,
    encodeSecretValueToBase64,
} from '../src/components/v2/appDetails/k8Resource/nodeDetail/secretEncoding'

describe('secretEncoding', () => {
    test('encodes plain text as standard base64', () => {
        expect(encodeSecretValueToBase64('p@ssw0rd')).toBe('cEBzc3cwcmQ=')
    })

    test('round-trips unicode secret values', () => {
        const value = 'pässw0rd--🔐'
        expect(decodeSecretValueFromBase64(encodeSecretValueToBase64(value))).toBe(value)
    })

    test('decodes existing base64 values', () => {
        expect(decodeSecretValueFromBase64('cEBzc3cwcmQ=')).toBe('p@ssw0rd')
    })

    test.each(['not base64!', 'a', 'abcde'])('rejects invalid base64 value %s', (value) => {
        expect(() => decodeSecretValueFromBase64(value)).toThrow('Secret value is not valid base64')
    })
})
