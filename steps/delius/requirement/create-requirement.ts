import { type Page, expect } from '@playwright/test'
import { data, Team } from '../../../test-data/test-data'
import { findEventByCRN } from '../event/find-events'
import { selectOption } from '../utils/inputs'

export async function createRequirementForEvent(
    page: Page,
    {
        crn,
        eventNumber = 1,
        team,
        requirement = data.requirements.curfew,
    }: {
        crn: string
        eventNumber?: number
        team?: Team
        requirement?: {
            category: string
            subCategory: string
            length?: string
            secondLength?: string
        }
    }
) {
    await findEventByCRN(page, crn, eventNumber)
    await page.click('#navigation-include\\:linkNavigation3SentenceComponentREQ')
    await page.locator('main', { has: page.locator('h1', { hasText: 'Requirement Types' }) })
    await page.locator('input', { hasText: 'Add' }).click()
    await selectOption(page, '#requirementMainCategory\\:selectOneMenu', requirement?.category)
    await selectOption(page, '#requirementSubCategory\\:selectOneMenu', requirement?.subCategory)
    await selectOption(page, '#area\\:selectOneMenu', team?.provider)
    await selectOption(page, '#team\\:selectOneMenu', team?.name)
    if (requirement.length) {
        await page.fill('#length\\:prependedInputText', requirement.length)
    }
    if (requirement.secondLength) {
        await page.locator('[id="secondLength:prependedInputText"]').fill(requirement.secondLength)
    }
    await page.locator('input', { hasText: 'Add' }).click()
    await page.locator('input', { hasText: 'Save' }).click()

    await expect(page.getByRole('heading', { name: 'Requirement Types' })).toBeVisible()
}
