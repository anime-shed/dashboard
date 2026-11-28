import { useState } from 'react'

import {
    Button,
    ButtonVariantType,
    ClipboardButton,
    ComponentSizeType,
    Progressing,
    showError,
} from '@devtron-labs/devtron-fe-common-lib'

import { revealClusterSecretValue } from '../ResourceBrowser.service'

const SecretSearchMatchedKeysCell = ({
    clusterId,
    namespace,
    name,
    matchedKeys,
}: {
    clusterId: number
    namespace: string
    name: string
    matchedKeys: string[]
}) => {
    const [revealedValues, setRevealedValues] = useState<Record<string, string>>({})
    const [revealingKey, setRevealingKey] = useState<string | null>(null)

    const handleRevealValue = async (key: string) => {
        if (revealedValues[key]) {
            setRevealedValues((currentValues) => {
                const updatedValues = { ...currentValues }
                delete updatedValues[key]
                return updatedValues
            })
            return
        }

        setRevealingKey(key)
        try {
            const result = await revealClusterSecretValue({ clusterId, namespace, name, key })
            setRevealedValues((currentValues) => ({ ...currentValues, [key]: result?.value ?? '' }))
        } catch (error) {
            showError(error)
        } finally {
            setRevealingKey(null)
        }
    }

    return (
        <div className="flexbox-col dc__gap-8 py-10">
            {matchedKeys.map((key) => (
                <div key={key} className="flexbox dc__align-items-center dc__gap-8 dc__wrap">
                    <code className="dc__code-editor__language fs-12 cn-9">{key}</code>
                    <Button
                        dataTestId={`reveal-secret-${name}-${key}`}
                        text={revealedValues[key] ? 'Hide' : 'Reveal'}
                        variant={ButtonVariantType.text}
                        size={ComponentSizeType.xs}
                        onClick={() => handleRevealValue(key)}
                    />
                    {revealingKey === key && <Progressing size={16} />}
                    {revealedValues[key] && (
                        <span className="flexbox dc__align-items-center dc__gap-4 dc__word-break-all cn-9 fs-12">
                            <span data-testid={`revealed-secret-${name}-${key}`}>{revealedValues[key]}</span>
                            <ClipboardButton content={revealedValues[key]} iconSize={14} rootClassName="p-2" />
                        </span>
                    )}
                </div>
            ))}
        </div>
    )
}

export default SecretSearchMatchedKeysCell
