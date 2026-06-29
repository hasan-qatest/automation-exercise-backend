import { test, expect } from '@playwright/test';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { constants } from '../utils/constants';
import { Logger } from '../utils/logger';
import { Logout } from '../pages/Logout';
import { parse } from 'csv-parse/sync';
import fs from 'fs';
import path from 'path';

type LoginCredentials = {
    email: string;
    password: string;
    description: string;
}

const records = parse(
    fs.readFileSync(path.join(__dirname, '../testData/TestData.csv')),
    {
        columns: true,
        skipEmptyLines: true,
        trim: true,
        delimiter: ',', // Default delimiter
        comment: '#'
    }
) as LoginCredentials[];

/**
 * UI INTEGRATION HOOK
 * -----------------------------------------------------------------------
 * The web UI (see /html and /server) passes the email AND password
 * entered by the user through the UI_EMAIL / UI_PASSWORD environment
 * variables when it launches this test.
 *
 * - If both UI_EMAIL and UI_PASSWORD are set, we run the login flow ONCE
 *   using those values. The CSV password column is NOT used in this path
 *   — the password dependency on TestData.csv has been removed for
 *   UI-triggered runs, per requirement.
 * - If they are NOT set (e.g. running `npm test` from the terminal), the
 *   test behaves exactly as before and runs the full data-driven loop
 *   over every row in TestData.csv (email + password both from CSV).
 *
 * No Page Object Model classes were changed to support this.
 */
const uiEmail = process.env.UI_EMAIL?.trim();
const uiPassword = process.env.UI_PASSWORD;

const loginRecords: LoginCredentials[] = (uiEmail && uiPassword)
    ? [{
        email: uiEmail,
        password: uiPassword,
        description: `UI-submitted credentials (${uiEmail})`,
    }]
    : records;


test(`Automation Exercise Data-Driven (CSV) Login Testing`, async ({ page }) => {
    const homePage = new HomePage(page);
    const loginPage = new LoginPage(page);
    const logout = new Logout(page);

    await test.step(`Navigate to Automation Exercise Home Page`, async () => {
        await homePage.gotoURL(constants.homePageURL);
    });

    await test.step('Validate Automation Exercise Home Page loaded', async () => {
        await homePage.validateLandingWebsite();
        Logger.success("Verified Automation Exercise Home Page loaded successfully");
    });

    await test.step('Click Login Page', async () => {
        await homePage.clickLogin();
        Logger.success("Verified Login Page loaded Successfully");
    });

    for (const loginCredentials of loginRecords) {
        await test.step(`Verify Login with Email - ${loginCredentials.description}`, async () => {
            const loginSuccess = await loginPage.fillLoginCredentials(loginCredentials.email, loginCredentials.password);
            if (loginSuccess) {
                Logger.success(`Verified Login with Email - ${loginCredentials.description}`);
                await loginPage.verifyLoggedUserName();
                await logout.logoutClick();
            } else {
                await expect(loginPage.loginCredentialsErrorMessage).toBeVisible();
                await expect(loginPage.loggedUserName).not.toBeVisible();
                Logger.success(`Verified login correctly rejected for ${loginCredentials.email}`);
            }
        });
    }
});

