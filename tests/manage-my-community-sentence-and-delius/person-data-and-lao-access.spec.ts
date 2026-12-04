import { test, type Page } from '@playwright/test'
import { login as deliusLogin } from '../../steps/delius/login'
import { login as hmppsLogin } from '../../steps/hmpps-auth/login'
import { deliusPerson } from '../../steps/delius/utils/person'
import { createOffender } from '../../steps/delius/offender/create-offender'
import { deleteOffender } from '../../steps/delius/offender/delete-offender'
import { createRestrictions } from '../../steps/delius/restriction/create-restrictions'
import { slow } from '../../steps/common/common'
import { data } from '../../test-data/test-data'
import {
    getFutureAppointments,
    getName,
    getPastAppointments,
    getPersonalDetails,
    getSentences,
} from '../../steps/api/manage-my-community-sentence/manage-my-community-sentence-api'
import { expectJson, expectStatus } from '../../steps/api/utils/response-utils'
import { createStandardCase, type StandardCase } from '../../steps/manage-my-community-sentence/create-case'
import {
    expectAppointments,
    expectName,
    expectPaging,
    expectPersonalDetails,
    expectSentences,
    type AppointmentPage,
    type Sentence,
} from '../../steps/manage-my-community-sentence/assertions'

const restrictedUser = 'NDELIUS01'

test.describe('standard case', () => {
    test.describe.configure({ mode: 'default' })

    let setupPage: Page | undefined
    let crn: string | undefined
    let testCase: StandardCase

    test.beforeAll(async ({ browser }) => {
        slow(12)
        setupPage = await browser.newPage()
        await deliusLogin(setupPage)
        const person = deliusPerson()
        crn = await createOffender(setupPage, { person, providerName: data.teams.genericTeam.provider })
        testCase = await createStandardCase(setupPage, crn, person)
    })

    test.afterAll(async () => {
        try {
            if (crn) {
                await deliusLogin(setupPage)
                await deleteOffender(setupPage, crn)
            }
        } finally {
            await setupPage?.close()
        }
    })

    test('returns the person name', async () => {
        expectName(await expectJson('GET name', await getName(testCase.crn)), testCase)
    })

    test('returns personal details', async () => {
        const personalDetails = await expectJson('GET personal-details', await getPersonalDetails(testCase.crn))
        expectPersonalDetails(personalDetails, testCase)
    })

    test('returns sentences with requirements', async () => {
        const { sentences } = await expectJson<{ sentences: Sentence[] }>(
            'GET sentences',
            await getSentences(testCase.crn)
        )
        expectSentences(sentences, testCase)
    })

    for (const { when, getAppointments, endpoint, order } of [
        { when: 'future', getAppointments: getFutureAppointments, endpoint: 'future-appointments', order: 1 },
        { when: 'past', getAppointments: getPastAppointments, endpoint: 'past-appointments', order: -1 },
    ] as const) {
        test.describe(endpoint, () => {
            test('returns ordered appointments', async () => {
                const result = await expectJson<AppointmentPage>(`GET ${endpoint}`, await getAppointments(testCase.crn))
                expectAppointments(result, testCase, when, order)
            })

            test('supports paging', async () => {
                const all = await expectJson<AppointmentPage>(`GET ${endpoint}`, await getAppointments(testCase.crn))
                await expectPaging(getAppointments, endpoint, testCase.crn, all)
            })
        })
    }
})

test('rejects an LAO case for personal details with 403', async ({ page }) => {
    await hmppsLogin(page)
    await deliusLogin(page)

    const crn = await createOffender(page, { person: deliusPerson() })

    await page.locator('a', { hasText: 'National search' }).click()
    await createRestrictions(page, { crn, users: [restrictedUser] })

    await expectStatus('GET personal-details (restricted case)', await getPersonalDetails(crn), 403)
})
