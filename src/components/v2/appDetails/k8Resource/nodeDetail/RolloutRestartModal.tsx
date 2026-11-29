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

import { useEffect, useState } from 'react'

import {
    Button,
    ButtonVariantType,
    ComponentSizeType,
    GenericModal,
    Icon,
    showError,
    ToastManager,
    ToastVariantType,
} from '@devtron-labs/devtron-fe-common-lib'

import { DeploymentSecretUsage, getDeploymentsUsingSecret, restartResourceBrowserWorkload } from './rolloutRestart'

interface RestartTarget {
    name: string
    namespace: string
    resource: Parameters<typeof restartResourceBrowserWorkload>[0]
}

interface RolloutRestartModalProps {
    title: string
    description: string
    targets: RestartTarget[]
    onClose: () => void
}

export const RolloutRestartModal = ({ title, description, targets, onClose }: RolloutRestartModalProps) => {
    const [isRestarting, setIsRestarting] = useState(false)

    const handleRestart = async () => {
        setIsRestarting(true)
        const results = await Promise.allSettled(
            targets.map((target) => restartResourceBrowserWorkload(target.resource)),
        )
        const failedCount = results.filter((result) => result.status === 'rejected').length

        if (failedCount) {
            ToastManager.showToast({
                variant: ToastVariantType.error,
                description: `Restart failed for ${failedCount} of ${targets.length} deployment${targets.length === 1 ? '' : 's'}`,
            })
            setIsRestarting(false)
            return
        }

        ToastManager.showToast({
            variant: ToastVariantType.success,
            description: `Rollout restart triggered for ${targets.length} deployment${targets.length === 1 ? '' : 's'}`,
        })
        onClose()
    }

    return (
        <GenericModal name="rollout-restart-workloads" open width={600} onClose={onClose} onEscape={onClose}>
            <GenericModal.Header title={title} />
            <GenericModal.Body>
                <div className="flexbox-col dc__gap-16 p-20 dc__overflow-auto mxh-400">
                    <p className="m-0 fs-13 lh-1-5 cn-8">{description}</p>
                    <div className="flexbox-col dc__gap-8">
                        {targets.map((target) => (
                            <div
                                key={`${target.namespace}/${target.name}`}
                                className="px-12 py-10 border__secondary br-6 flexbox-col dc__gap-2"
                            >
                                <span className="fs-13 fw-6 cn-9">{target.name}</span>
                                <span className="fs-12 cn-7">Namespace: {target.namespace}</span>
                            </div>
                        ))}
                    </div>
                    <p className="m-0 fs-12 lh-1-5 cn-7">
                        Kubernetes performs a rolling replacement of pods according to each deployment&apos;s rollout
                        strategy.
                    </p>
                </div>
            </GenericModal.Body>
            <GenericModal.Footer>
                <div className="flex dc__content-end dc__gap-12 w-100">
                    <Button
                        dataTestId="cancel-rollout-restart"
                        variant={ButtonVariantType.secondary}
                        size={ComponentSizeType.medium}
                        onClick={onClose}
                        text="Cancel"
                        disabled={isRestarting}
                    />
                    <Button
                        dataTestId="confirm-rollout-restart"
                        variant={ButtonVariantType.primary}
                        size={ComponentSizeType.medium}
                        onClick={handleRestart}
                        text={
                            isRestarting
                                ? 'Restarting…'
                                : `Restart ${targets.length} deployment${targets.length === 1 ? '' : 's'}`
                        }
                        disabled={isRestarting || targets.length === 0}
                        startIcon={<Icon name="ic-arrows-clockwise" color={null} />}
                    />
                </div>
            </GenericModal.Footer>
        </GenericModal>
    )
}

interface SecretDeploymentRestartModalProps {
    clusterId: number
    clusterName: string
    namespace: string
    secretName: string
    onClose: () => void
}

export const SecretDeploymentRestartModal = ({
    clusterId,
    clusterName,
    namespace,
    secretName,
    onClose,
}: SecretDeploymentRestartModalProps) => {
    const [deployments, setDeployments] = useState<DeploymentSecretUsage[]>([])
    const [isLoading, setIsLoading] = useState(true)

    useEffect(() => {
        getDeploymentsUsingSecret({ clusterId, clusterName, namespace, secretName })
            .then(setDeployments)
            .catch((error) => {
                showError(error)
                onClose()
            })
            .finally(() => setIsLoading(false))
    }, [clusterId, clusterName, namespace, secretName])

    if (isLoading) {
        return (
            <GenericModal name="secret-rollout-restart-loading" open width={600} onClose={onClose} onEscape={onClose}>
                <GenericModal.Header title={`Restart deployments using ${secretName}`} />
                <GenericModal.Body>
                    <div className="flex dc__gap-8 p-20 cn-8 fs-13">Scanning deployments in namespace {namespace}…</div>
                </GenericModal.Body>
            </GenericModal>
        )
    }

    if (!deployments.length) {
        return (
            <GenericModal name="secret-rollout-restart-empty" open width={600} onClose={onClose} onEscape={onClose}>
                <GenericModal.Header title={`Restart deployments using ${secretName}`} />
                <GenericModal.Body>
                    <div className="p-20 fs-13 lh-1-5 cn-8">
                        No deployments in namespace <span className="fw-6">{namespace}</span> reference this secret.
                    </div>
                </GenericModal.Body>
                <GenericModal.Footer>
                    <div className="flex dc__content-end w-100">
                        <Button
                            dataTestId="close-secret-restart-empty"
                            variant={ButtonVariantType.secondary}
                            size={ComponentSizeType.medium}
                            onClick={onClose}
                            text="Close"
                        />
                    </div>
                </GenericModal.Footer>
            </GenericModal>
        )
    }

    return (
        <RolloutRestartModal
            title={`Restart deployments using ${secretName}`}
            description="The following deployments reference this secret and will be restarted:"
            targets={deployments}
            onClose={onClose}
        />
    )
}
