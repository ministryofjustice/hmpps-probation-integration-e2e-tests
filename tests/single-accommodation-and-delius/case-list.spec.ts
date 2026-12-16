import { expect, test } from '@playwright/test'
import { login as deliusLogin } from '../../steps/delius/login'
import { login as sasLogin } from '../../steps/sas/login'
import { createOffender } from '../../steps/delius/offender/create-offender'
import { deliusPerson } from '../../steps/delius/utils/person'
import { buildAddress, createAddress } from '../../steps/delius/address/create-address'
import { data } from '../../test-data/test-data'
import { internalTransfer } from '../../steps/delius/transfer/internal-transfer'
import { searchForPerson } from '../../steps/sas/offender-record'
import { createAndBookPrisoner, releasePrisoner } from '../../steps/api/dps/prison-api'
import { createCustodialEvent } from '../../steps/delius/event/create-event'

test('Create person and check the record is updated on FAMA', async ({ page }) => {
    test.setTimeout(300_000)
    // Given a new person in Delius
    await deliusLogin(page)
    const person = deliusPerson()
    const crn = await createOffender(page, { person: person, providerName: data.teams.allocationsTestTeam.provider })
    const address = { ...buildAddress(), accommodationType: 'Householder (Owner - freehold or leasehold)' }
    await createAddress(page, crn, address)
    await createCustodialEvent(page, { crn })

    const nomisId = await createAndBookPrisoner(page, crn, person)
    await releasePrisoner(nomisId.nomisId)

    await internalTransfer(page, {
        crn,
        allocation: { team: data.teams.allocationsTestTeam, staff: data.staff.automatedTestUser },
    })

    // Login to SAS to check offender details
    await sasLogin(page)
    await page.getByRole('link', { name: 'Settled housing secured', exact: true }).click()
    await searchForPerson(page, crn, person)

    const fullName = person.firstName + ' ' + person.lastName
    await expect(page.locator('//dt[text()="CRN"]/../dd[1]')).toContainText(crn)
    await expect(page.locator('h1.govuk-heading-l')).toContainText(fullName)
    const addressLocator = page.locator('//tbody/tr/td[3]')
    await expect(addressLocator).toContainText(address.buildingNumber)
    await expect(addressLocator).toContainText(address.street)
    await expect(addressLocator).toContainText(address.cityName)
    await expect(addressLocator).toContainText(address.zipCode)
})
