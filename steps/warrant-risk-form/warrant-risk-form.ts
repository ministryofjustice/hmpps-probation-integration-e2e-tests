import { expect, type Page } from '@playwright/test'
import { type Address } from '../delius/address/create-address'
import { DeliusDateFormatter } from '../delius/utils/date-time'
import { type Person } from '../delius/utils/person'

export interface WarrantRiskCase {
    person: Person
    address: Address
}

async function addAddress(page: Page) {
    await page.getByRole('button', { name: 'Add address' }).click()
    await page.getByRole('textbox', { name: 'Office description (if' }).fill('The Office')
    await page.getByRole('textbox', { name: 'Street name' }).fill('The Street')
    await page.getByRole('textbox', { name: 'Town or City' }).fill('The Town')
    await page.getByRole('textbox', { name: 'Postcode' }).fill('NE1 1EN')
    await page.getByRole('button', { name: 'Save' }).click()
}

export async function completeWarrantRiskForm(page: Page, { person, address }: WarrantRiskCase) {
    await expect(page.locator('#name')).toContainText(`${person.firstName} ${person.lastName}`)
    await expect(page.locator('#date-of-birth')).toHaveText(DeliusDateFormatter(person.dob))
    await expect(page.locator('#address')).toContainText(address.street)
    await addAddress(page)
    await page.getByRole('button', { name: 'Continue' }).click()

    await page.getByRole('group', { name: 'Is the offender subject to' }).getByLabel('No').check()
    await page
        .getByRole('group', { name: 'Is the offender assessed as posing a high risk of serious harm?' })
        .getByLabel('No')
        .check()
    await page
        .getByRole('group', { name: 'Is the offender assessed as posing a high risk of absconding?' })
        .getByLabel('No')
        .check()
    await page.getByRole('group', { name: 'Is the offender particularly' }).getByLabel('No').check()
    await page.getByRole('group', { name: 'Is the offender known to' }).getByLabel('No').check()
    await page.getByRole('group', { name: 'Does the offender have a' }).getByLabel('No').check()
    await page.getByRole('group', { name: 'Does the offender misuse drugs and/or alcohol?' }).getByLabel('No').check()
    await page.getByRole('button', { name: 'Continue' }).click()

    await page.getByRole('group', { name: 'What is the risk to the public?' }).getByLabel('Low').check()
    await page.getByRole('group', { name: 'What is the risk to the enforcement officer?' }).getByLabel('Low').check()
    await page.getByRole('group', { name: 'What is the risk to the police?' }).getByLabel('Low').check()
    await page.getByRole('button', { name: 'Continue' }).click()

    if (await page.getByRole('button', { name: 'Add address' }).isVisible()) {
        await addAddress(page)
    }
    const telephone = page.getByRole('textbox', { name: 'Telephone number' })
    if (await telephone.isVisible()) await telephone.fill('0191111111')
    await page.getByRole('radio', { name: 'Responsible officer', exact: true }).check()
    await page.getByRole('button', { name: 'Click here to sign now' }).click()
    await expect(page.locator('#signature')).not.toBeEmpty()
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByRole('heading', { name: 'Check your answers' })).toBeVisible()
}

export async function publishWarrantRiskForm(page: Page) {
    await page.getByRole('button', { name: 'Publish' }).click()
    await expect(page.getByRole('heading', { name: 'Assessment completed' })).toBeVisible()
    await page.getByRole('link', { name: 'Close the Warrant Risk' }).click()
}
