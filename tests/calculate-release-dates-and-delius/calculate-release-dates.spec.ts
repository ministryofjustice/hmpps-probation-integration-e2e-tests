import { test } from '@playwright/test'
import { login as deliusLogin } from '../../steps/delius/login'
import { createOffender } from '../../steps/delius/offender/create-offender'
import { deleteOffender } from '../../steps/delius/offender/delete-offender'
import { createCustodialEvent } from '../../steps/delius/event/create-event'
import { deliusPerson } from '../../steps/delius/utils/person'
import { createAndBookPrisoner, releasePrisoner } from '../../steps/api/dps/prison-api'
import { loginAndOpenPrisonerOverview } from '../../steps/calculate-release-dates/login'
import { addCourtCase } from '../../steps/calculate-release-dates/add-court-case'
import { verifyCohortRegistrationSummary } from '../../steps/delius/registration/verify-cohort'

const nomisIds: string[] = []
const crns: string[] = []

test('Verify that PMEX flag is raised in Delius', async ({ page }) => {
    // Given a person created in Delius
    await deliusLogin(page)
    const person = deliusPerson()
    const crn = await createOffender(page, { person })
    crns.push(crn)
    await createCustodialEvent(page, {
        crn,
        event: {
            appearanceType: 'Sentence',
            outcome: 'CJA - Std Determinate Custody',
            length: '12',
            mainOffence: 'Sexual activity (male and female) - including with a child under 13 - 02100',
        },
    })

    // And the person is created and booked in NOMIS
    const { nomisId } = await createAndBookPrisoner(page, crn, person)
    nomisIds.push(nomisId)

    // And I log in and open the release dates prisoner overview then add a court case with offences and calculate release dates
    await loginAndOpenPrisonerOverview(page, nomisId)
    await addCourtCase(page, 'SX03015')

    // Then I can see the cohort registration in Delius
    await deliusLogin(page)
    await verifyCohortRegistrationSummary(page, crn, 'Progression Model Excluded Offences', true)
})

test('Verify that PMEX flag is not raised in Delius', async ({ page }) => {
    // Given a person created in Delius
    await deliusLogin(page)
    const person = deliusPerson()
    const crn = await createOffender(page, { person })
    crns.push(crn)
    await createCustodialEvent(page, {
        crn,
        event: {
            appearanceType: 'Sentence',
            outcome: 'CJA - Std Determinate Custody',
            length: '12',
            mainOffence: '(Aggravated assaults - 10300)',
        },
    })

    // And the person is created and booked in NOMIS
    const { nomisId } = await createAndBookPrisoner(page, crn, person)
    nomisIds.push(nomisId)

    // And I log in and open the release dates prisoner overview then add a court case with offences and calculate release dates
    await loginAndOpenPrisonerOverview(page, nomisId)
    await addCourtCase(page, 'CJ88001')

    // Then I can see the cohort registration in Delius
    await deliusLogin(page)
    await verifyCohortRegistrationSummary(page, crn, 'Progression Model Excluded Offences', false)
})

test.afterAll(async ({ browser }) => {
    for (const nomisId of nomisIds) {
        await releasePrisoner(nomisId)
    }

    const cleanupPage = await browser.newPage()
    try {
        await deliusLogin(cleanupPage)
        for (const crn of crns) {
            await deleteOffender(cleanupPage, crn)
        }
    } finally {
        await cleanupPage.close()
    }
})
