import { defineConfig } from "@playwright/test";

/**
 * End-to-end (E2E) тест: жинхэнэ browser-оор хэрэглэгчийн үйлдлийг давтана.
 *
 * Ажиллуулахын өмнө backend (http://localhost:8080) асаалттай байна.
 * npm run build && npm run test:e2e
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  // Тестүүд нэг өгөгдлийн санг хуваалцдаг тул дараалан ажиллуулна
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3000",
    // Компьютерт суусан Google Chrome-ийг ашиглана (npx playwright install хийх шаардлагагүй)
    channel: "chrome",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  // Тестийн өмнө production build-ийг асаана. Аль хэдийн асаалттай бол түүнийг ашиглана.
  webServer: {
    command: "npm run start",
    url: "http://localhost:3000",
    reuseExistingServer: true,
  },
});
