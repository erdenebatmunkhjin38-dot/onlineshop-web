import { expect, test, type Page } from "@playwright/test";

/**
 * Дэлгүүрийн үндсэн урсгалууд. Тест бүр өөрийн өгөгдлийг (хэрэглэгч, бараа) шинээр үүсгэнэ.
 * Backend-ийн анхны өгөгдөл: admin / admin123, 1-р бүтээгдэхүүн нөөцтэй.
 */

const unique = () => Date.now().toString().slice(-6);

async function login(page: Page, username: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Нэвтрэх нэр").fill(username);
  // "Нууц үгээ харах" товч мөн таардаг тул input-ийг name-ээр нь олно
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Нэвтрэх" }).click();
}

test("зочин бүтээгдэхүүн хайж, дэлгэрэнгүйг үзнэ", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Шинэ бүтээгдэхүүн" })).toBeVisible();

  // Толгойн хайлт: next/form нь /products?name=... руу шилжинэ
  const search = page.getByRole("searchbox", { name: "Бүтээгдэхүүн хайх" });
  await search.fill("iPhone");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/products\?name=iPhone/);

  await page.getByRole("link", { name: /iPhone/ }).first().click();
  await expect(page.getByRole("button", { name: "Сагсанд нэмэх" })).toBeVisible();
});

test("ангиллаар шүүж, үнээр буурахаар эрэмбэлнэ", async ({ page }) => {
  await page.goto("/products");
  await page.getByRole("link", { name: "Гар утас", exact: true }).click();
  await expect(page).toHaveURL(/categoryId=\d+/);

  await page.getByRole("combobox", { name: "Эрэмбэлэх" }).selectOption({ label: "Үнэ: ихээс бага" });
  await page.getByRole("button", { name: "Шүүх" }).click();
  await expect(page).toHaveURL(/sort=price(%2C|,)desc/);
  await expect(page).toHaveURL(/categoryId=\d+/);

  // Үр дүн stream-ээр ирдэг тул эрэмбэлэгдсэн жагсаалт гартал дахин шалгана
  const cards = page.locator('main section a[href^="/products/"]').filter({ visible: true });
  await expect(async () => {
    const texts = await cards.locator("span", { hasText: "₮" }).allInnerTexts();
    const prices = texts.map((text) => Number(text.replace(/\D/g, "")));
    expect(prices.length).toBeGreaterThanOrEqual(2);
    expect(prices[0]).toBeGreaterThan(prices[1]);
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
  }).toPass();
});

test("нэвтрээгүй хэрэглэгчийг сагснаас нэвтрэх хуудас руу шилжүүлнэ", async ({ page }) => {
  await page.goto("/cart");
  await expect(page).toHaveURL(/\/login\?next=%2Fcart/);
});

test("бүртгүүлж, сагсанд нэмж, захиалга өгөөд цуцална", async ({ page }) => {
  const username = `e2e${unique()}`;

  // 1. Бүртгүүлэх (амжилттай бол шууд нэвтэрнэ)
  await page.goto("/register");
  await page.getByLabel("Нэвтрэх нэр").fill(username);
  await page.getByLabel("Имэйл").fill(`${username}@test.mn`);
  // label дотор тайлбар ("Хамгийн багадаа 8 тэмдэгт") байгаа тул input-ийг name-ээр нь олно
  await page.locator("input[name=password]").fill("password123");
  await page.getByLabel("Нууц үг давтах").fill("password123");
  await page.getByRole("button", { name: "Бүртгүүлэх" }).click();
  await expect(page.getByText(username)).toBeVisible();

  // 2. Сагсанд 2 ширхэг нэмэх
  await page.goto("/products/1");
  await page.getByLabel("Тоо ширхэг").fill("2");
  await page.getByRole("button", { name: "Сагсанд нэмэх" }).click();
  await expect(page.getByText("Сагсанд нэмэгдлээ")).toBeVisible();
  await expect(page.getByRole("link", { name: "Сагс, 2 бараа" })).toBeVisible();

  // 3. Захиалах
  await page.goto("/cart");
  await page.getByRole("link", { name: "Захиалах" }).click();
  await page.getByLabel("Хүргэлтийн хаяг").fill("БЗД, 1-р хороо, 5-р байр");
  await page.getByLabel("Утас").fill("99112233");
  await page.getByRole("button", { name: "Захиалга баталгаажуулах" }).click();
  await expect(page.getByText("Захиалга амжилттай үүслээ")).toBeVisible();

  // 4. Цуцлах (confirm цонхыг зөвшөөрнө)
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Захиалга цуцлах" }).click();
  await expect(page.getByRole("main").getByText("Цуцлагдсан")).toBeVisible();
});

test("админ зурагтай бараа нэмж, засна", async ({ page }) => {
  const name = `E2E бараа ${unique()}`;
  await login(page, "admin", "admin123");
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto("/admin/products/new");
  await page.getByLabel("Нэр").fill(name);
  await page.getByLabel("Тайлбар").fill("Автомат тестээр нэмсэн бүтээгдэхүүн.");
  await page.getByLabel("Үнэ (₮)").fill("15000");
  await page.getByLabel("Нөөц (ширхэг)").fill("5");
  await page.getByLabel("Ангилал").selectOption({ index: 1 });
  await page
    .getByLabel("Файл байршуулах")
    .setInputFiles({ name: "test.png", mimeType: "image/png", buffer: PNG });
  await page.getByRole("button", { name: "Нэмэх" }).click();
  await expect(page.getByText("Бүтээгдэхүүн хадгалагдлаа")).toBeVisible();

  // Засах: байршуулсан зургийн хаяг (/uploads/...) хадгалагдсан хэвээр байна.
  // Next.js өмнөх хуудсуудыг DOM-д нууж хадгалдаг (<Activity>) тул зөвхөн харагдаж буй формыг авна.
  await page.getByRole("link", { name }).click();
  await expect(page).toHaveURL(/\/admin\/products\/\d+$/);
  const form = page.locator("main form").filter({ visible: true }).first();
  await expect(form.getByLabel("Эсвэл зургийн хаяг (URL)")).toHaveValue(/^\/uploads\//);
  await form.getByLabel("Үнэ (₮)").fill("17500");
  await page.getByRole("button", { name: "Хадгалах" }).click();
  await expect(page.getByText("Бүтээгдэхүүн хадгалагдлаа")).toBeVisible();

  // Цэвэрлэх: худалдаанаас хасна
  const row = page.getByRole("row", { name: new RegExp(name) });
  await row.getByRole("button", { name: "Хасах" }).click();
  await expect(row.getByText("Хасагдсан")).toBeVisible();
});

/** 8×8 хэмжээтэй цэнхэр PNG зураг */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGNUDX7GgA0wYRUdtBIAFQoBbh6DGsEAAAAASUVORK5CYII=",
  "base64",
);
