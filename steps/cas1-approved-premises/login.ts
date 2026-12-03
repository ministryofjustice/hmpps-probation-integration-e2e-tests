import { expect, type Page } from '@playwright/test'
import { selectNomisDeliusOrPartnerAccount } from '../hmpps-auth/login'

export const login = async (page: Page) => {
    await page.goto(process.env.APPROVEDPREMISES_URL)
    const approvedPremisesTitle = 'Approved Premises'
    const title = await page.locator('title').textContent()

    // may already be logged in
    if (title.trim() == approvedPremisesTitle) {
        page.once('dialog', dialog => {
            dialog.accept()
        })
        await page.locator('a', { hasText: 'Sign out' }).click()
    }

    await expect(page).toHaveTitle(/HMPPS Digital Services - Sign in/)
    await selectNomisDeliusOrPartnerAccount(page)
    await page.fill('#username', process.env.DELIUS_USERNAME!)
    await page.fill('#password', process.env.DELIUS_PASSWORD!)
    await page.click('#submit')
    await expect(page).toHaveTitle(approvedPremisesTitle)
}

export const navigateToApplications = async (page: Page) => {
    await page.goto(`${process.env.APPROVEDPREMISES_URL}/applications/new`)
    await expect(page).toHaveTitle("Approved Premises - Enter the person's CRN")
}
