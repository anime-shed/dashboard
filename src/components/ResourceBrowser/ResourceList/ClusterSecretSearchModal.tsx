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

import { useEffect, useRef, useState } from 'react'

import {
    abortPreviousRequests,
    Progressing,
    SearchBar,
    ServerErrors,
    useAsync,
    VisibleModal,
} from '@devtron-labs/devtron-fe-common-lib'

import CloseIcon from '@Icons/ic-close.svg?react'

import { useKeyDown } from '../../common'
import { searchClusterSecrets } from '../ResourceBrowser.service'
import SecretSearchMatchedKeysCell from './SecretSearchMatchedKeysCell'

const ClusterSecretSearchModal = ({
    clusterId,
    clusterName,
    selectedNamespace,
    closeModal,
}: {
    clusterId: string
    clusterName?: string
    selectedNamespace?: string
    closeModal: () => void
}) => {
    const [searchText, setSearchText] = useState('')
    const abortControllerRef = useRef(new AbortController())
    const key = useKeyDown()

    const trimmedSearchText = searchText.trim()
    const namespaceDescription =
        selectedNamespace && selectedNamespace !== 'all' ? `namespace ${selectedNamespace}` : 'all namespaces'

    const [secretSearchLoader, secretSearchResults, secretSearchError] = useAsync(
        () =>
            trimmedSearchText
                ? abortPreviousRequests(
                      () =>
                          searchClusterSecrets({
                              clusterId,
                              namespace: selectedNamespace,
                              search: trimmedSearchText,
                              signal: abortControllerRef.current.signal,
                          }),
                      abortControllerRef,
                  )
                : Promise.resolve(null),
        [clusterId, selectedNamespace, trimmedSearchText],
    )

    useEffect(() => {
        if (key.join().includes('Escape')) {
            closeModal()
        }
    }, [key.join()])

    useEffect(
        () => () => {
            abortControllerRef.current.abort()
        },
        [],
    )

    const renderSearchResults = () => {
        if (!trimmedSearchText) {
            return (
                <div className="flexbox-col dc__align-center dc__gap-8 p-20 cn-7">
                    <span className="fs-14 fw-6 cn-9">Search secrets in this cluster</span>
                    <span className="dc__align-center">
                        Enter a secret name, data key, or decoded value to find matching secrets in{' '}
                        {namespaceDescription}.
                    </span>
                </div>
            )
        }

        if (secretSearchError) {
            const errorMessage =
                secretSearchError instanceof ServerErrors
                    ? secretSearchError.errors?.[0]?.userMessage
                    : 'Unable to search secrets in this cluster.'

            return (
                <div className="flexbox-col dc__align-center dc__gap-8 p-20 cn-7">
                    <span className="fs-14 fw-6 cn-9">Secret search failed</span>
                    <span className="dc__align-center">
                        {errorMessage || 'Unable to search secrets in this cluster.'}
                    </span>
                </div>
            )
        }

        if (secretSearchLoader && !secretSearchResults) {
            return <Progressing pageLoader />
        }

        if (!secretSearchResults?.length) {
            return (
                <div className="flexbox-col dc__align-center dc__gap-8 p-20 cn-7">
                    <span className="fs-14 fw-6 cn-9">No matching secrets</span>
                    <span className="dc__align-center">
                        No secret name, key, or decoded value matches “{trimmedSearchText}” in {namespaceDescription}.
                    </span>
                </div>
            )
        }

        return secretSearchResults.map((result) => {
            const matchedKeys = result.matchedKeys ?? []

            return (
                <div
                    key={`${result.namespace}/${result.name}`}
                    className="border__primary br-8 p-16 flexbox-col dc__gap-8"
                    data-testid={`secret-search-result-${result.name}`}
                >
                    <div className="flex dc__content-space dc__align-items-center dc__gap-12">
                        <div className="flexbox-col dc__gap-2 dc__overflow-hidden">
                            <span className="fs-14 fw-6 cn-9 dc__ellipsis-right">{result.name}</span>
                            <span className="fs-12 cn-7">{result.namespace}</span>
                        </div>
                        <span className="fs-12 cn-7 dc__no-shrink">{result.clusterName}</span>
                    </div>
                    {matchedKeys.length ? (
                        <SecretSearchMatchedKeysCell
                            clusterId={Number(clusterId)}
                            namespace={result.namespace}
                            name={result.name}
                            matchedKeys={matchedKeys}
                        />
                    ) : (
                        <span className="fs-12 cn-7">Secret name matched. This secret has no readable data keys.</span>
                    )}
                </div>
            )
        })
    }

    return (
        <VisibleModal className="transition-effect">
            <div className="modal__body w-600 p-0 fs-13 flexbox-col dc__overflow-hidden">
                <div className="flex dc__content-space dc__align-items-center p-16 dc__border-bottom">
                    <div className="flexbox-col dc__gap-2">
                        <span className="fs-16 fw-6 cn-9">Secret search</span>
                        <span className="fs-12 cn-7">
                            {clusterName || `Cluster ${clusterId}`} · {namespaceDescription}
                        </span>
                    </div>
                    <button
                        type="button"
                        className="dc__unset-button-styles flex"
                        aria-label="Close secret search"
                        data-testid="close-secret-search"
                        onClick={closeModal}
                    >
                        <CloseIcon className="icon-dim-20 fcn-6" />
                    </button>
                </div>

                <div className="p-16 dc__border-bottom">
                    <SearchBar
                        inputProps={{
                            placeholder: 'Search secret names, keys, or decoded values',
                            autoFocus: true,
                        }}
                        handleSearchChange={setSearchText}
                        shouldDebounce
                        debounceTimeout={500}
                        isLoading={secretSearchLoader && !!trimmedSearchText}
                        dataTestId="cluster-secret-search-input"
                        containerClassName="w-100"
                    />
                </div>

                <div
                    className="p-16 flexbox-col dc__gap-12 dc__overflow-auto"
                    style={{ maxHeight: '60vh', minHeight: '240px' }}
                >
                    {renderSearchResults()}
                </div>
            </div>
        </VisibleModal>
    )
}

export default ClusterSecretSearchModal
