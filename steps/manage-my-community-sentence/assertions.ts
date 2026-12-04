import { expect, type APIResponse } from '@playwright/test'
import { DateTime } from 'luxon'
import { data } from '../../test-data/test-data'
import { expectJson } from '../api/utils/response-utils'
import { sentenceType, type AppointmentTiming, type StandardCase } from './create-case'

export interface Sentence {
    eventNumber: number
    requirements: { mainCategory: { description: string }; completed?: number | null }[]
}

export interface Appointment {
    id: number
    date: string
    startTime: string
}

export interface AppointmentPage {
    content: Appointment[]
    page: { number: number; size: number; totalElements: number }
}

type GetAppointments = (crn: string, options?: { page?: number; size?: number }) => Promise<APIResponse>

export const expectName = (name: unknown, { person }: StandardCase) =>
    expect(name).toMatchObject({ forename: person.firstName, surname: person.lastName })

export const expectPersonalDetails = (personalDetails: unknown, { person, address }: StandardCase) =>
    expect(personalDetails).toMatchObject({
        name: { forename: person.firstName, surname: person.lastName },
        dateOfBirth: DateTime.fromJSDate(person.dob).toISODate(),
        mainAddress: {
            houseNumber: address.buildingNumber,
            street: address.street,
            town: address.cityName,
            county: address.county,
            postcode: address.zipCode,
        },
        emergencyContacts: [],
        practitioner: { name: expect.any(Object), team: { officeAddresses: expect.any(Array) } },
        lastUpdatedAt: expect.any(String),
    })

export const expectSentences = (sentences: Sentence[], { eventDate }: StandardCase) => {
    const requirementWith = (category: string, extra: object = {}) =>
        expect.objectContaining({ mainCategory: expect.objectContaining({ description: category }), ...extra })

    expect(sentences).toEqual(
        expect.arrayContaining([
            expect.objectContaining({
                type: sentenceType,
                eventNumber: 1,
                typeCode: expect.any(String),
                startDate: eventDate.toISODate(),
                lastUpdatedAt: expect.any(String),
                mainOffence: { code: expect.any(String), description: expect.any(String) },
                additionalOffences: expect.any(Array),
                licenceConditions: expect.any(Array),
                requirements: expect.arrayContaining([
                    requirementWith(data.requirements.curfew.category),
                    requirementWith(data.requirements.rar.category, { required: 10, completed: 0, unit: 'DAYS' }),
                    requirementWith(data.requirements.unpaidWork.category, {
                        required: 120,
                        completed: 0,
                        unit: 'HOURS',
                    }),
                ]),
            }),
        ])
    )

    const curfew = sentences
        .find(sentence => sentence.eventNumber === 1)!
        .requirements.find(r => r.mainCategory.description === data.requirements.curfew.category)!
    expect(curfew.completed ?? null).toBeNull()
}

/** `order` is 1 for ascending (future appointments) and -1 for descending (past appointments). */
export const expectAppointments = (
    result: AppointmentPage,
    { appointments }: StandardCase,
    when: AppointmentTiming,
    order: 1 | -1
) => {
    expect(result.page).toMatchObject({ number: 0, size: 10 })
    expect(result.content).toEqual(
        expect.arrayContaining(
            appointments
                .filter(appointment => appointment.when === when)
                .map(({ date }) =>
                    expect.objectContaining({
                        date: date.toISODate(),
                        startTime: expect.stringMatching(new RegExp(`^${date.toFormat('HH:mm')}(:00)?$`)),
                        id: expect.any(Number),
                        type: data.contacts.initialAppointment.type,
                        typeCode: expect.any(String),
                        practitioner: {
                            name: expect.objectContaining({
                                forename: expect.any(String),
                                surname: expect.any(String),
                            }),
                        },
                        nationalStandards: true,
                        lastUpdatedAt: expect.any(String),
                    })
                )
        )
    )

    const timestamps = result.content.map(a => `${a.date}T${a.startTime}`)
    expect(timestamps).toEqual([...timestamps].sort((a, b) => order * a.localeCompare(b)))
}

export const expectPaging = async (
    getAppointments: GetAppointments,
    endpoint: string,
    crn: string,
    all: AppointmentPage
) => {
    for (const pageNumber of [0, 1]) {
        const paged = await expectJson<AppointmentPage>(
            `GET ${endpoint} page=${pageNumber} size=1`,
            await getAppointments(crn, { page: pageNumber, size: 1 })
        )
        expect(paged.page).toMatchObject({ number: pageNumber, size: 1, totalElements: all.page.totalElements })
        expect(paged.content).toHaveLength(1)
        expect(paged.content[0].id).toBe(all.content[pageNumber].id)
    }
}
