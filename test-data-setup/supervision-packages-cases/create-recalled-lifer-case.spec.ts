import { expect, test } from '@playwright/test'
import { DateTime } from 'luxon'
import { createAndBookPrisoner, recallPrisoner, releasePrisoner } from '../../steps/api/dps/prison-api'
import { getSupervisionPackagesContext } from '../../steps/api/supervision-packages/supervision-packages-api'
import { slow } from '../../steps/common/common'
import { createCustodialEvent } from '../../steps/delius/event/create-event'
import { findCustodyForEventByCRN } from '../../steps/delius/event/find-events'
import { login as deliusLogin } from '../../steps/delius/login'
import { createOffender } from '../../steps/delius/offender/create-offender'
import { createLiferRegistration } from '../../steps/delius/registration/create-lifer-registration'
import { deliusPerson } from '../../steps/delius/utils/person'
import { refreshUntil } from '../../steps/delius/utils/refresh'
import { login as oasysLogin, UserType } from '../../steps/oasys/login'
import { createLayer1CompleteAssessment } from '../../steps/oasys/layer1-assessment/create-layer1-assessment/create-layer1-assessment'
import { signAndlock } from '../../steps/oasys/layer1-assessment/sign-and-lock'
import { data } from '../../test-data/test-data'

// op run --account ministryofjustice.1password.eu --env-file=./.env.1password -- \
//   env TEST_DIR=./test-data-setup OASYS_ROSH=low npx playwright test \
//   supervision-packages-cases/create-recalled-lifer-case.spec.ts --headed
const rosh = process.env.OASYS_ROSH ?? 'low'
if (rosh !== 'low' && rosh !== 'high') {
    throw new Error('OASYS_ROSH must be either low or high')
}

test(`Create a ${rosh}-risk lifer recalled and re-released`, async ({ page }) => {
    slow(12)
    const now = DateTime.now().setZone('Europe/London').startOf('day')
    const release = now.minus({ years: 6, days: 1 }).set({ hour: 12 })
    const sentence = release.minus({ years: 1 }).startOf('day')
    const recall = now.minus({ days: 10 }).set({ hour: 12 })
    const reRelease = now
    const person = deliusPerson({ dob: now.minus({ years: 55 }).toJSDate() })

    await deliusLogin(page)
    const crn = await createOffender(page, { person, providerName: data.teams.genericTeam.provider })
    console.log(
        `Lifer CRN ${crn}, sentence ${sentence.toISODate()}, release ${release.toISODate()}, recall ${recall.toISODate()}, re-release ${reRelease.toISODate()}`
    )
    await createCustodialEvent(page, {
        crn,
        date: sentence.toJSDate(),
        event: {
            appearanceType: 'Sentence',
            outcome: 'Life imprisonment (Adult)',
            length: '300',
            lengthUnit: 'Months',
            secondLength: '300',
            secondLengthUnit: 'Months',
            mainOffence: 'Murder - 00100',
            plea: 'Guilty',
        },
    })
    await createLiferRegistration(page, crn, data.teams.genericTeam.provider)

    const { nomisId } = await createAndBookPrisoner(page, crn, person, 'SWI', sentence.plus({ hours: 9 }))
    await findCustodyForEventByCRN(page, crn, 1)
    await refreshUntil(page, () => expect(page.locator("//span[contains(text(),'Swansea (HMP)')]")).toHaveCount(1), {
        timeout: 180_000,
    })
    await releasePrisoner(nomisId, release)
    await refreshUntil(page, () => expect(page.locator("//span[contains(text(),'In the Community')]")).toHaveCount(1), {
        timeout: 180_000,
    })
    await expect(async () => {
        const context = await getSupervisionPackagesContext(crn)
        const event = context.sentences.find(item => item.eventNumber === '1')
        expect(context.liferCategory?.description).toBe('Lifer - Life Imprisonment')
        expect(event?.type.description).toBe('Life imprisonment (Adult)')
        expect(event?.custody?.releases.map(item => item.releaseDate)).toContain(release.toISODate())
    }).toPass({ timeout: 180_000, intervals: [1000, 5000] })

    await recallPrisoner(nomisId, recall)
    await expect(async () => {
        const context = await getSupervisionPackagesContext(crn)
        const event = context.sentences.find(item => item.eventNumber === '1')
        const originalRelease = event?.custody?.releases.find(item => item.releaseDate === release.toISODate())
    }).toPass({ timeout: 360_000, intervals: [1000, 5000] })

    // await releasePrisoner(nomisId, reRelease)
    // await expect(async () => {
    //     const context = await getSupervisionPackagesContext(crn)
    //     const event = context.sentences.find(item => item.eventNumber === '1')
    //     const originalRelease = event?.custody?.releases.find(item => item.releaseDate === release.toISODate())
    //     const latestRelease = event?.custody?.releases.find(item => item.releaseDate === reRelease.toISODate())
    //     // expect(event?.custody?.status.code).toBe('B')
    //     // expect(originalRelease?.recallDate).toBe(recall.toISODate())
    //     // expect(latestRelease).toBeDefined()
    //     // expect(latestRelease?.recallDate).toBeFalsy()
    // }).toPass({ timeout: 360_000, intervals: [1000, 5000] })

    await oasysLogin(page, UserType.SupervisionPackages)
    await createLayer1CompleteAssessment(
        page,
        crn,
        person,
        nomisId,
        rosh === 'high',
        false,
        undefined,
        undefined,
        sentence.toJSDate()
    )
    await signAndlock(page)
    await releasePrisoner(nomisId, reRelease)
    console.log(`Lifer CRN ${crn}, ${rosh} RoSH, re-released ${reRelease.toISODate()}`)
})
