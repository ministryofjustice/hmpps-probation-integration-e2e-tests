import { expect, test } from '@playwright/test'
import { DateTime } from 'luxon'
import { createAndBookPrisoner, releasePrisoner } from '../../steps/api/dps/prison-api'
import {
    getCurrentYearAllowance,
    getCurrentPhase,
    getSupervisionPackagesContext,
} from '../../steps/api/supervision-packages/supervision-packages-api'
import { slow } from '../../steps/common/common'
import { createCustodialEvent } from '../../steps/delius/event/create-event'
import { findCustodyForEventByCRN } from '../../steps/delius/event/find-events'
import { login as deliusLogin } from '../../steps/delius/login'
import { createOffender } from '../../steps/delius/offender/create-offender'
import { internalTransfer } from '../../steps/delius/transfer/internal-transfer'
import { deliusPerson } from '../../steps/delius/utils/person'
import { refreshUntil } from '../../steps/delius/utils/refresh'
import { login as managePeopleOnProbationLogin } from '../../steps/manage-a-supervision/login'
import { searchPersonInMPoP } from '../../steps/manage-a-supervision/application'
import { createLayer1CompleteAssessment } from '../../steps/oasys/layer1-assessment/create-layer1-assessment/create-layer1-assessment'
import { login as oasysLogin, UserType } from '../../steps/oasys/login'
import { signAndlock } from '../../steps/oasys/layer1-assessment/sign-and-lock'
import { data } from '../../test-data/test-data'

// op run --account ministryofjustice.1password.eu --env-file=./.env.1password -- env TEST_DIR=./test-data-setup OASYS_ROSH=low npx playwright test supervision-packages-cases/create-tier-e-non-lifer.spec.ts -g 6 --headed

const rosh = process.env.OASYS_ROSH ?? 'low'
if (rosh !== 'low' && rosh !== 'high') {
    throw new Error('OASYS_ROSH must be either low or high')
}

for (const yearsSinceRelease of [0, 1, 2, 3, 4, 5, 6, 9]) {
    test(`Create a male ${rosh}-risk non-lifer released ${yearsSinceRelease} years ago`, async ({ page }) => {
        slow(12)
        const now = DateTime.now().setZone('Europe/London').startOf('day')
        const release = now.minus({ years: yearsSinceRelease, days: 1 }).set({ hour: 12 })
        const sentence = release.minus({ years: 1 }).startOf('day')
        const person = deliusPerson({ sex: 'Male', dob: now.minus({ years: 35 }).toJSDate() })

        await deliusLogin(page)
        const crn = await createOffender(page, { person, providerName: data.teams.genericTeam.provider })
        console.log(`Non-lifer CRN ${crn}, sentence ${sentence.toISODate()}, release ${release.toISODate()}`)
        await createCustodialEvent(page, {
            crn,
            date: sentence.toJSDate(),
            event: {
                appearanceType: 'Sentence',
                outcome: 'CJA - Std Determinate Custody',
                length: '300',
                lengthUnit: 'Months',
                mainOffence: 'Burglary in a dwelling - 02800',
                subOffenceCode: '02801',
                plea: 'Guilty',
            },
        })
        await internalTransfer(page, {
            crn,
            allocation: { team: data.teams.genericTeam, staff: data.staff.genericStaff },
        })

        const { nomisId } = await createAndBookPrisoner(page, crn, person, 'SWI', sentence.plus({ hours: 9 }))
        await findCustodyForEventByCRN(page, crn, 1)
        await refreshUntil(
            page,
            () => expect(page.locator("//span[contains(text(),'Swansea (HMP)')]")).toHaveCount(1),
            {
                timeout: 180_000,
            }
        )
        await releasePrisoner(nomisId, release)
        await refreshUntil(
            page,
            () => expect(page.locator("//span[contains(text(),'In the Community')]")).toHaveCount(1),
            {
                timeout: 180_000,
            }
        )

        await expect(async () => {
            const context = await getSupervisionPackagesContext(crn)
            const event = context.sentences.find(item => item.eventNumber === '1')
            expect(context.gender).toBe('Male')
            expect(context.liferCategory).toBeFalsy()
            expect(context.integratedOffenderManagementRedRated).toBeFalsy()
            expect(context.offenderPersonalDisorderPathway).toBeFalsy()
            expect(context.intensiveSupervisionCourt).toBeFalsy()
            expect(context.nationalSecurityDivision).toBeFalsy()
            expect(event?.type.isCustodial).toBe(true)
            expect(event?.startDate).toBe(sentence.toISODate())
            expect(event?.endDate && DateTime.fromISO(event.endDate, { zone: 'Europe/London' }) > now).toBe(true)
            expect(event?.custody?.releases.map(item => item.releaseDate)).toContain(release.toISODate())
        }).toPass({ timeout: 180_000, intervals: [1000, 5000] })

        await oasysLogin(page, UserType.SupervisionPackages)
        await createLayer1CompleteAssessment(
            page,
            crn,
            person,
            nomisId,
            rosh === 'high',
            false,
            '028',
            '01',
            sentence.toJSDate(),
            {
                firstSanctionDate: sentence.toJSDate(),
                totalSanctions: 4,
                violentSanctions: 2,
            }
        )
        await signAndlock(page)

        console.log(`Non-lifer CRN ${crn}, ${rosh} RoSH, release ${release.toISODate()}`)
    })
}
