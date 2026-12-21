import { expect, test } from '@playwright/test'
import fs from 'fs'
import { login as deliusLogin } from '../../steps/delius/login'
import { deliusPerson } from '../../steps/delius/utils/person'
import { createOffender } from '../../steps/delius/offender/create-offender'
import { deleteOffender } from '../../steps/delius/offender/delete-offender'
import { buildAddress, createAddress } from '../../steps/delius/address/create-address'
import { createCustodialEvent } from '../../steps/delius/event/create-event'
import { createNsiForEvent, openNsiForUpdate } from '../../steps/delius/event/create-nsi'
import { createDocumentFromTemplate } from '../../steps/delius/document/create-document'
import { DeliusDateFormatter } from '../../steps/delius/utils/date-time'
import { getPdfText, removeWhitespace } from '../../steps/delius/utils/pdf-utils'
import { refreshUntil } from '../../steps/delius/utils/refresh'
import { login as hmppsAuthLogin } from '../../steps/hmpps-auth/login'
import { completeWarrantRiskForm, publishWarrantRiskForm } from '../../steps/warrant-risk-form/warrant-risk-form'

let crn: string | undefined

test('Complete a Warrant Risk Assessment Form', async ({ page }, testInfo) => {
    // Given a case in Delius with an address, a sentence and a Court Work Requests NSI
    await deliusLogin(page)
    const person = deliusPerson()
    crn = await createOffender(page, { person })
    const address = buildAddress()
    await createAddress(page, crn, address)
    await createCustodialEvent(page, { crn })
    await createNsiForEvent(page, crn, 1, { type: 'Court Work Requests', subType: 'Appeal' })
    await page.getByRole('link', { name: 'update' }).first().click()

    // When I create and publish a Warrant Risk Assessment Form
    await createDocumentFromTemplate(page, 'Warrant Risk Assessment Service')
    const popupPromise = page.waitForEvent('popup')
    await page.getByRole('link', { name: 'open in warrant risk assessment service' }).click()
    const popup = await popupPromise
    await hmppsAuthLogin(popup)
    await completeWarrantRiskForm(popup, { person, address })
    await publishWarrantRiskForm(popup)

    // Then the document is updated in Delius
    const documentRow = page
        .getByRole('row')
        .filter({ hasText: 'Warrant Risk Assessment Service' })
        .filter({ hasText: crn })
    const viewDocument = documentRow.locator('#viewButton')
    await refreshUntil(page, () => expect(viewDocument).toBeVisible())
    const [download] = await Promise.all([page.waitForEvent('download'), viewDocument.click()])
    const pdfPath = testInfo.outputPath(`${crn}-warrant-risk-assessment.pdf`)
    await download.saveAs(pdfPath)
    const pdf = removeWhitespace(await getPdfText(fs.readFileSync(pdfPath)))
    expect(pdf).toContain(removeWhitespace(person.firstName))
    expect(pdf).toContain(removeWhitespace(person.lastName))
    expect(pdf).toContain(removeWhitespace(DeliusDateFormatter(person.dob)))
    expect(pdf).toContain(removeWhitespace(address.street))
})

test.afterEach(async ({ page }) => {
    if (!crn) return
    await deliusLogin(page)
    await deleteOffender(page, crn)
    crn = undefined
})
