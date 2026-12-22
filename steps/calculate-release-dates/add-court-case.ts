import { type Page, expect } from '@playwright/test'
import { DateTime } from 'luxon'

export const addCourtCase = async (page: Page, offenceCode: string) => {
    await page
        .getByRole('navigation', { name: 'Court cases and release dates sub navigation' })
        .getByRole('link', { name: 'Court cases', exact: true })
        .click()
    await page.getByRole('link', { name: 'Add a court case now' }).click()
    await page.locator('#receivedCustodialSentence').check()
    await page.getByRole('button', { name: 'Continue' }).click()

    // Add Hearing information
    await page.getByRole('link', { name: 'Add hearing information' }).click()
    await page.locator('#noCaseReference').check()
    await page.getByRole('button', { name: 'Continue' }).click()
    await enterWarrantDateOneMonthInPast(page)
    await page.getByRole('button', { name: 'Continue' }).click()

    // Court name (GOV.UK autocomplete)
    const courtNameInput = page.locator('input.autocomplete__input[role="combobox"]')
    await courtNameInput.fill('Swansea County Court')

    // choose suggestion explicitly
    await page.locator('#court-name__listbox').getByRole('option', { name: 'Swansea County Court' }).click()

    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: 'Confirm and continue' }).click()

    // Add overall warrant information
    await page.getByRole('link', { name: 'Add overall warrant information' }).click()
    await page.getByRole('radio', { name: 'Yes' }).check()
    await page.locator('#sentenceLength-years').fill('1')
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('radio', { name: 'Yes' }).check()
    await enterConvictionDateOneMonthInPast(page)
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('radio', { name: 'Imprisonment', exact: true }).check()
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('radio', { name: 'Yes' }).check()
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: 'Confirm and continue' }).click()

    // Add offences
    await page.getByRole('link', { name: 'Add offences' }).click()
    await enterOffenceDateTwoMonthsInPast(page)
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByRole('heading', { name: 'Enter the offence code' })).toBeVisible()
    const offenceCodeInput = page.getByRole('textbox', { name: 'Enter the offence code' })
    await offenceCodeInput.fill(offenceCode)
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: 'Confirm and continue' }).click()
    await page.getByRole('radio', { name: 'No' }).check()
    await page.getByRole('button', { name: 'Continue' }).click()
    await page
        .getByRole('radio', { name: 'ORA SDS (Offender rehabilitation act standard determinate sentence)' })
        .check()
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.locator('#sentenceLength-years').fill('1')
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('radio', { name: "Yes, I've finished adding offences" }).check()
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: 'Finish and save' }).click()
    await page.getByRole('link', { name: 'Court case information' }).click()

    // Calculate release dates
    await page.getByRole('link', { name: 'Release dates and calculations' }).click()
    await clickCalculationRequiredLinkWithRefresh(page)
    await page.locator('#calculationReasonId').check()
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: 'Calculate release dates' }).click()
    await page.locator('#agreeWithDates').check()
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.locator('#approvedDatesQuestion-2').check()
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByText('Calculation complete')).toBeVisible()
}

const clickCalculationRequiredLinkWithRefresh = async (page: Page) => {
    const calculateLink = page
        .getByRole('region', { name: 'Calculation required' })
        .getByRole('link', { name: 'Calculate release dates' })

    for (let attempt = 1; attempt <= 4; attempt++) {
        try {
            await expect(calculateLink).toBeVisible({ timeout: 3000 })
            await calculateLink.click()
            return
        } catch (error) {
            if (attempt === 4) throw error
            await page.waitForTimeout(3000)
            await page.reload()
        }
    }
}

export const enterWarrantDateOneMonthInPast = async (page: Page) => {
    const warrantDate = DateTime.now().minus({ months: 1 })
    await expect(page.locator('#warrantDate-day')).toBeVisible()
    await page.locator('#warrantDate-day').fill(warrantDate.day.toString())
    await page.locator('#warrantDate-month').fill(warrantDate.month.toString())
    await page.locator('#warrantDate-year').fill(warrantDate.year.toString())
}

export const enterConvictionDateOneMonthInPast = async (page: Page) => {
    const convictionDate = DateTime.now().minus({ months: 1 })
    await expect(page.locator('#overallConvictionDate-day')).toBeVisible()
    await page.locator('#overallConvictionDate-day').fill(convictionDate.day.toString())
    await page.locator('#overallConvictionDate-month').fill(convictionDate.month.toString())
    await page.locator('#overallConvictionDate-year').fill(convictionDate.year.toString())
}

export const enterOffenceDateTwoMonthsInPast = async (page: Page) => {
    const convictionDate = DateTime.now().minus({ months: 2 })
    await expect(page.locator('#offenceStartDate-day')).toBeVisible()
    await page.locator('#offenceStartDate-day').fill(convictionDate.day.toString())
    await page.locator('#offenceStartDate-month').fill(convictionDate.month.toString())
    await page.locator('#offenceStartDate-year').fill(convictionDate.year.toString())
}
