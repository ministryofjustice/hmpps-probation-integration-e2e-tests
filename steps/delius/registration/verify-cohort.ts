import { expect, type Page } from '@playwright/test'
import { findOffenderByCRN } from '../offender/find-offender'

export async function verifyCohortRegistrationSummary(
    page: Page,
    crn: string,
    cohortName: string,
    shouldExist: boolean = true
) {
    await findOffenderByCRN(page, crn)
    await page.getByRole('link', { name: 'Personal Details' }).click()
    await expect(page).toHaveTitle(/Personal Details/)
    await page.getByRole('link', { name: 'Registration Summary' }).click()
    await expect(page).toHaveTitle(/Register Summary/)

    await page.getByRole('main').getByRole('button', { name: 'Cohort', exact: true }).click()

    if (shouldExist) {
        await expect(page.locator('#content')).toContainText(cohortName)
    } else {
        await expect(page.locator('#content')).not.toContainText(cohortName)
    }
}
