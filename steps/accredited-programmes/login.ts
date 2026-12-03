import { expect, type Page } from '@playwright/test'
import { selectNomisDeliusOrPartnerAccount } from '../hmpps-auth/login'

export const login = async (page: Page) => {
    await page.goto(process.env.ACCREDITED_PROGRAMMES_URL)
    await expect(page).toHaveTitle(/HMPPS Digital Services - Sign in/)
    await selectNomisDeliusOrPartnerAccount(page)
    await page.fill('#username', process.env.DPS_USERNAME!)
    await page.fill('#password', process.env.DPS_PASSWORD!)
    await page.click('#submit')
    await expect(page).toHaveTitle(/Accredited Programmes/)
}

export const manageAndDeliverLogin = async (page: Page) => {
    await page.goto(process.env.ACCREDITED_PROGRAMMES_MANAGE_AND_DELIVER_URL)
    await expect(page).toHaveTitle(/HMPPS Digital Services - Sign in/)
    await selectNomisDeliusOrPartnerAccount(page)
    await page.fill('#username', process.env.DELIUS_USERNAME!)
    await page.fill('#password', process.env.DELIUS_PASSWORD!)
    await page.click('#submit')
    await expect(page).toHaveTitle(/Accredited Programmes/)
}
