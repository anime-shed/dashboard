import { describe, expect, it } from 'vitest'

import type { AllModuleInfoResponse } from './DevtronStackManager.type'
import { removeGrafanaCicdDependency } from './moduleDependency'

describe('removeGrafanaCicdDependency', () => {
    it('removes only the cicd dependency from grafana module metadata', () => {
        const response = {
            result: [
                { id: '1', name: 'cicd' },
                { id: '5', name: 'monitoring.grafana', dependentModules: [1, 7] },
                { id: '6', name: 'notifier', dependentModules: [1] },
            ],
        } as AllModuleInfoResponse

        const result = removeGrafanaCicdDependency(response)

        expect(result.result[1].dependentModules).toEqual([7])
        expect(result.result[2].dependentModules).toEqual([1])
    })

    it('returns the response unchanged when cicd metadata is absent', () => {
        const response = {
            result: [{ id: '5', name: 'monitoring.grafana', dependentModules: [1] }],
        } as AllModuleInfoResponse

        expect(removeGrafanaCicdDependency(response)).toBe(response)
    })
})
