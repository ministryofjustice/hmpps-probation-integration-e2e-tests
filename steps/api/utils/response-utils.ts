import { expect, test, type APIResponse } from '@playwright/test'

export async function attachResponse(name: string, response: APIResponse) {
    const text = await response.text()
    let body: unknown
    try {
        body = JSON.parse(text)
    } catch (error) {
        if (!(error instanceof SyntaxError)) throw error
        body = text
    }
    await test.info().attach(name, {
        body: JSON.stringify({ status: response.status(), body }, null, 2),
        contentType: 'text/plain',
    })
}

/** Attaches the response to the report, asserts the expected status and returns the parsed JSON body. */
export async function expectJson<T = unknown>(name: string, response: APIResponse): Promise<T> {
    await expectStatus(name, response, 200)
    return (await response.json()) as T
}

export async function expectStatus(name: string, response: APIResponse, status: number) {
    await attachResponse(name, response)
    expect(response.status()).toBe(status)
}
