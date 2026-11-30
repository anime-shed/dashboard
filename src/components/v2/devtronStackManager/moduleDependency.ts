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

import type { AllModuleInfoResponse } from './DevtronStackManager.type'

export const removeGrafanaCicdDependency = (response: AllModuleInfoResponse): AllModuleInfoResponse => {
    const cicdModuleId = Number(response?.result?.find(({ name }) => name === 'cicd')?.id)
    if (!cicdModuleId || !response?.result) {
        return response
    }
    return {
        ...response,
        result: response.result.map((module) =>
            module.name === 'monitoring.grafana'
                ? {
                      ...module,
                      dependentModules: (module.dependentModules || []).filter((moduleId) => moduleId !== cicdModuleId),
                  }
                : module,
        ),
    }
}
