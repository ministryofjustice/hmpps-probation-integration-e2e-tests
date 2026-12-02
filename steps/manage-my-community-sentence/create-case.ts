import { type Page } from '@playwright/test'
import { DateTime } from 'luxon'
import { deliusPerson } from '../delius/utils/person'
import { createOffender } from '../delius/offender/create-offender'
import { createCommunityEvent } from '../delius/event/create-event'
import { createRequirementForEvent } from '../delius/requirement/create-requirement'
import { buildAddress, createAddress } from '../delius/address/create-address'
import { createContact } from '../delius/contact/create-contact'
import { data } from '../../test-data/test-data'

export const sentenceType = 'SA2020 Community Order'

export type AppointmentTiming = 'past' | 'future'

const appointmentSchedule: { when: AppointmentTiming; daysFromNow: number; hour: number }[] = [
    { when: 'past', daysFromNow: -2, hour: 11 },
    { when: 'past', daysFromNow: -3, hour: 9 },
    { when: 'past', daysFromNow: -2, hour: 9 },
    { when: 'future', daysFromNow: 3, hour: 9 },
    { when: 'future', daysFromNow: 2, hour: 11 },
    { when: 'future', daysFromNow: 2, hour: 9 },
]

export interface StandardCase {
    crn: string
    person: ReturnType<typeof deliusPerson>
    address: ReturnType<typeof buildAddress>
    eventDate: DateTime
    appointments: { when: AppointmentTiming; date: DateTime }[]
}

/**
 * Creates an offender with an address, a community order, curfew / RAR / unpaid work requirements
 * and a mix of past (attended) and future appointments.
 */
export const createStandardCase = async (page: Page): Promise<StandardCase> => {
    const team = data.teams.genericTeam
    const now = DateTime.local()
    const eventDate = now.minus({ days: 30 })

    const person = deliusPerson()
    const crn = await createOffender(page, { person, providerName: team.provider })
    const address = buildAddress()
    await createAddress(page, crn, address)

    await createCommunityEvent(page, {
        crn,
        date: eventDate.toJSDate(),
        allocation: { team, staff: data.staff.genericStaff },
    })

    // the first call uses the default requirement (curfew)
    await createRequirementForEvent(page, { crn, team })
    for (const requirement of [{ ...data.requirements.rar, secondLength: '6' }, data.requirements.unpaidWork]) {
        await createRequirementForEvent(page, { crn, team, requirement })
    }

    const appointments = appointmentSchedule.map(({ when, daysFromNow, hour }) => ({
        when,
        date: now.plus({ days: daysFromNow }).set({ hour, minute: 0, second: 0, millisecond: 0 }),
    }))
    for (const { date, when } of appointments) {
        await createContact(page, crn, {
            ...data.contacts.initialAppointment,
            relatesTo: `Event 1 - ${sentenceType} (6 Months)`,
            date: date.toJSDate(),
            startTime: date.toJSDate(),
            endTime: date.plus({ minutes: 30 }).toJSDate(),
            outcome: when === 'past' ? 'Attended - Complied' : undefined,
            allocation: { team: { ...team, location: 'Barry Police Station' }, staff: data.staff.genericStaff },
        })
    }

    return { crn, person, address, eventDate, appointments }
}
