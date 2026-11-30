import { APIRequestContext, APIResponse, expect, request } from '@playwright/test'
import { getToken } from '../auth/get-token'

// op run --account ministryofjustice.1password.eu --env-file=./.env.1password -- env TEST_DIR=./test-data-setup npx playwright test supervision-packages-cases/create-tier-e-non-lifer.spec.ts --headed

async function getContext(): Promise<APIRequestContext> {
    const token = await getToken()
    return request.newContext({
        baseURL: process.env.SUPERVISION_PACKAGES_API,
        extraHTTPHeaders: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
        },
    })
}

export async function getTimeline(crn: string): Promise<APIResponse> {
    return (await getContext()).get(`/case/${crn}/timeline`)
}

export async function getSupervisionPackagesContext(crn: string): Promise<CaseDetails> {
    const response = await (await getContext()).get(`/case/${crn}/context`)
    expect(response.ok()).toBeTruthy()
    return response.json()
}

export async function getCurrentYearAllowance(crn: string): Promise<Allowance> {
    const response = await (await getContext()).get(`/case/${crn}/current-year`)
    expect(response.ok()).toBeTruthy()
    return response.json()
}

export async function getCurrentPhase(crn: string): Promise<Phase> {
    const response = await (await getContext()).get(`/case/${crn}/current-phase`)
    expect(response.ok()).toBeTruthy()
    return response.json()
}

interface Phase {
    supervisionPackage: { code: string; description: string }
    phase: { code: string; description: string }
    eventNumber: string
}

interface CaseDetails {
    name: {
        forename: string
        middleNames: string
        surname: string
    }
    gender: string
    sentences: [
        {
            eventNumber: string
            startDate: string
            endDate: string
            supervisionPackage: {
                code: string
                description: string
            }
            type: {
                code: string
                description: string
                isCustodial: boolean
            }
            custody: {
                status: {
                    code: string
                    description: string
                }
                location: {
                    code: string
                    description: string
                }
                finalThirdDate: string
                releases: [
                    {
                        releaseDate: string
                        recallDate: string
                    },
                ]
            }
            inBreach: boolean
        },
    ]
    integratedOffenderManagementRedRated: boolean
    offenderPersonalDisorderPathway: boolean
    intensiveSupervisionCourt: boolean
    nationalSecurityDivision: boolean
    contactSuspendedDate: string
    finalThirdEligibility: {
        eligible: boolean
        since: string
    }
    liferCategory: {
        code: string
        description: string
    }
    recallStatus: {
        code: string
        description: string
    }
}

interface Allowance {
    startDate: string
    endDate: string
    proRataFromDate: string
    appointments: {
        allowance: number
        scheduled: number
        completed: number
    }
    isFirstYear: boolean
}
