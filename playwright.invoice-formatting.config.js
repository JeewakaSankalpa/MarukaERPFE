const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
    testDir: './tests/invoice-formatting',
    timeout: 90_000,
    expect: { timeout: 15_000 },
    workers: 1,
    reporter: [['list']],
    use: {
        baseURL: process.env.MARUKA_WORKFLOW_BASE_URL,
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
        video: 'retain-on-failure',
        ...devices['Desktop Chrome'],
    },
});
