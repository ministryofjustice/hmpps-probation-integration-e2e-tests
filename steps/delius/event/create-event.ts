import { expect, type Page } from '@playwright/test'
import { faker } from '@faker-js/faker'
import { findOffenderByCRN } from '../offender/find-offender'
import { fillDate, fillTime, selectOption } from '../utils/inputs'
import { Yesterday } from '../utils/date-time'
import { Allocation, data, Optional } from '../../../test-data/test-data'
import { waitForJS } from '../utils/refresh'

const autoAddComponent = ['SA2020 Community Order"']
const autoAddCourtReport = ['Adjourned - Pre-Sentence Report']
const requiresAdditionalOutcomeDetails = [
    'SA2020 Community Order',
    'Adult Custody < 12m',
    'CJA - Std Determinate Custody',
]

export interface CreateEvent {
    crn: string
    allocation?: Optional<Allocation>
    event?: {
        appearanceType?: string
        outcome?: string
        length?: string
        lengthUnit?: string
        secondLength?: string
        secondLengthUnit?: string
        reportType?: string
        mainOffence?: string
        subOffence?: string
        subOffenceCode?: string
        plea?: string
    }
    date?: Date
}

export class CreatedEvent {
    court: string
    outcome: string
    provider: string
}

export async function createEvent(page: Page, { crn, allocation, event, date }: CreateEvent): Promise<CreatedEvent> {
    const createdEvent = new CreatedEvent()
    await findOffenderByCRN(page, crn)
    await page.click('#navigation-include\\:linkNavigation2EventList')
    await expect(page).toHaveTitle(/Events/)
    await page.locator('input', { hasText: 'Add' }).click()
    const _date = date ?? faker.date.recent({ days: 1, refDate: Yesterday.toJSDate() })
    await fillDate(page, '#ReferralDate\\:datePicker', _date)
    await fillDate(page, '#OffenceDate\\:datePicker', _date)
    await fillDate(page, '#ConvictionDate\\:datePicker', _date)
    await waitForJS(page, 1000)
    await selectOption(page, '#MainOffence\\:selectOneMenu', event.mainOffence, option => !option.startsWith('('))
    if (event.subOffence) {
        await selectOption(page, '#SubOffence\\:selectOneMenu', event.subOffence)
    } else if (event.subOffenceCode) {
        if (!/^\d{5}$/.test(event.subOffenceCode)) {
            throw new Error('Offence sub-category code must contain five digits')
        }
        const options = page.locator('#SubOffence\\:selectOneMenu option')
        const option = options.filter({ hasText: new RegExp(`\\b${event.subOffenceCode}$`) })
        await expect(option).toHaveCount(1)
        const label = await option.textContent()
        if (!label) throw new Error(`Offence sub-category ${event.subOffenceCode} has no label`)
        await selectOption(page, '#SubOffence\\:selectOneMenu', label)
    }
    createdEvent.court = await selectOption(page, '#Court\\:selectOneMenu')
    await selectOption(page, '#Area\\:selectOneMenu', allocation?.team?.provider)
    await selectOption(page, '#Team\\:selectOneMenu', allocation?.team?.name)
    if (allocation?.staff?.name) {
        await selectOption(page, '#Staff\\:selectOneMenu', allocation?.staff?.name)
    }
    await selectOption(page, '#AppearanceType\\:selectOneMenu', event.appearanceType)
    await selectOption(page, '#Plea\\:selectOneMenu', event.plea)
    await selectOption(page, '#Outcome\\:selectOneMenu', event.outcome)
    createdEvent.outcome = event.outcome
    if (requiresAdditionalOutcomeDetails.includes(event.outcome)) {
        await selectOption(page, '#OutcomeArea\\:selectOneMenu', allocation?.team?.provider)
        await selectOption(page, '#OutcomeTeam\\:selectOneMenu', allocation?.team?.name)
    }
    if (event.appearanceType === 'Sentence') {
        await selectOption(page, '#jfda\\:selectOneMenu', 'No')
    }
    if (event.length) {
        await page.fill('#Length', event.length)
    }
    if (event.lengthUnit) {
        await selectOption(page, '#LengthUnit', event.lengthUnit)
    }
    if (event.secondLength) {
        await page.fill('#Length2', event.secondLength)
    }
    if (event.secondLengthUnit) {
        await selectOption(page, '#Length2Unit', event.secondLengthUnit)
    }
    if (event.reportType) {
        await selectOption(page, '#Report\\:selectOneMenu', event.reportType)
        await selectOption(page, '#Remand\\:selectOneMenu')
        await selectOption(page, '#OutcomeArea\\:selectOneMenu')
    }
    if (autoAddCourtReport.includes(event.outcome)) {
        await fillDate(page, '#NextAppearanceDate\\:datePicker', _date)
        await fillTime(page, '#AppearanceTime\\:timePicker', _date)
        await selectOption(page, '#NextCourt\\:selectOneMenu')
    }
    // focus on something outside of input to activate onblur
    await page.focus('#content')
    await page.locator('input', { hasText: 'Save' }).click()

    try {
        if (autoAddComponent.includes(event.outcome)) {
            await expect(page).toHaveTitle(/Add Components/)
        } else if (autoAddCourtReport.includes(event.outcome)) {
            await expect(page).toHaveTitle(/Add Court Report/)
        } else {
            await expect(page).toHaveTitle(/Event Details/)
        }
    } catch {
        if ((await page.title()) === 'Error Page') {
            const errMsg = await page.locator('[class="text-danger "]').textContent()
            if (errMsg.includes('[SECERR003]')) {
                return createdEvent
            }
            return await createEvent(page, { crn, allocation, event })
        }
    }
    return createdEvent
}

export async function createCustodialEvent(
    page: Page,
    { crn, allocation, event = data.events.custodial, date }: CreateEvent
): Promise<CreatedEvent> {
    return createEvent(page, { crn, allocation, event, date })
}

export async function createCommunityEvent(
    page: Page,
    { crn, allocation, event = data.events.community, date }: CreateEvent
): Promise<CreatedEvent> {
    return createEvent(page, { crn, allocation, event, date })
}

export async function createDeterminateCustodyEvent(
    page: Page,
    {
        crn,
        allocation,
        event = {
            outcome: 'CJA - Std Determinate Custody',
            length: '12',
            mainOffence: 'Rape - 01900',
            subOffence: 'Rape of a female aged 16 or over - 01908',
            plea: 'Guilty',
            appearanceType: 'Sentence',
        },
        date,
    }: CreateEvent
): Promise<CreatedEvent> {
    return createEvent(page, { crn, allocation, event, date })
}
