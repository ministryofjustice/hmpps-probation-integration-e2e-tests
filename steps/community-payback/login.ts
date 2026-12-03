import { expect, type Page } from '@playwright/test'
import { selectNomisDeliusOrPartnerAccount } from '../hmpps-auth/login'

export const loginAsCaseAdmin = async (page: Page) => {
    await page.goto(process.env.COMMUNITY_PAYBACK_URL)
    await expect(page).toHaveTitle(/HMPPS Digital Services - Sign in/)
    await selectNomisDeliusOrPartnerAccount(page)
    await page.fill('#username', process.env.DELIUS_USERNAME!)
    await page.fill('#password', process.env.DELIUS_PASSWORD!)
    await page.click('#submit')
    await expect(page).toHaveTitle(/Home - Manage community payback/)
}

export const loginAsSupervisor = async (page: Page) => {
    await page.goto(process.env.COMMUNITY_PAYBACK_SUPERVISORS_URL)
    await expect(page).toHaveTitle(/HMPPS Digital Services - Sign in/)
    await selectNomisDeliusOrPartnerAccount(page)
    await page.fill('#username', process.env.DELIUS_USERNAME!)
    await page.fill('#password', process.env.DELIUS_PASSWORD!)
    await page.click('#submit')
    await expect(page.locator('h1.govuk-heading-l')).toContainText(/Next sessions/)
}
