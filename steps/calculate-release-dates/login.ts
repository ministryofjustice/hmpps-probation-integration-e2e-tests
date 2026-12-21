import { type Page, expect } from '@playwright/test'
import { selectNomisDeliusOrPartnerAccount } from '../hmpps-auth/login'

export const loginAndOpenPrisonerOverview = async (page: Page, nomisId: string) => {
    const overviewUrl = `${process.env.COURT_CASES_RELEASE_DATES_URL}/prisoner/${nomisId}/overview`

    await page.goto(overviewUrl)
    await expect(page).toHaveTitle(/HMPPS Digital Services - Sign in/)
    await selectNomisDeliusOrPartnerAccount(page)
    await page.fill('#username', process.env.DPS_USERNAME!)
    await page.fill('#password', process.env.DPS_PASSWORD!)
    await page.click('#submit')
    await expect(page).toHaveTitle(/Court cases and release dates - overview/)
}
