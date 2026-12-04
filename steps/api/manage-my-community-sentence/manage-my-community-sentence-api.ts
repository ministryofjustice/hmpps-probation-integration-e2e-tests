import { APIRequestContext, APIResponse, request } from '@playwright/test'
import { getToken } from '../auth/get-token'

async function getContext(): Promise<APIRequestContext> {
    const token = await getToken()
    return request.newContext({
        baseURL: process.env.MANAGE_MY_COMMUNITY_SENTENCE_API,
        extraHTTPHeaders: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
        },
    })
}

export async function getPersonalDetails(crn: string): Promise<APIResponse> {
    return (await getContext()).get(`/person/${crn}/personal-details`)
}

export async function getName(crn: string): Promise<APIResponse> {
    return (await getContext()).get(`/person/${crn}/name`)
}

export async function getSentences(crn: string): Promise<APIResponse> {
    return (await getContext()).get(`/person/${crn}/sentences`)
}

interface AppointmentOptions {
    page?: number
    size?: number
    excludeUnpaidWorkProjects?: string[]
}

function appointmentParams(options: AppointmentOptions): URLSearchParams {
    const params = new URLSearchParams()
    if (options.page !== undefined) params.set('page', String(options.page))
    if (options.size !== undefined) params.set('size', String(options.size))
    options.excludeUnpaidWorkProjects?.forEach(code => params.append('excludeUnpaidWorkProjects', code))
    return params
}

export async function getFutureAppointments(crn: string, options: AppointmentOptions = {}): Promise<APIResponse> {
    return (await getContext()).get(`/person/${crn}/future-appointments`, { params: appointmentParams(options) })
}

export async function getPastAppointments(crn: string, options: AppointmentOptions = {}): Promise<APIResponse> {
    return (await getContext()).get(`/person/${crn}/past-appointments`, { params: appointmentParams(options) })
}
