import { expect, test } from "@playwright/test";

test("Sequência: estado vazio, registro, estados e mapa responsivo", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const email = `seq-${Date.now()}@e2e.test`;
  await page.goto("/cadastrar");
  await page.getByLabel("Nome").fill("Ana");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-forte-123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByRole("heading", { name: "Hoje", level: 1 })).toBeVisible();

  const nomeDoCiclo = `TRF Sequência ${Date.now()}`;
  await page.goto("/ciclos/novo");
  await page.getByLabel("Nome do ciclo").fill(nomeDoCiclo);
  await page.getByRole("textbox", { name: "Matéria" }).fill("Português");
  await page.getByRole("button", { name: "Adicionar matéria" }).click();
  await page.getByLabel("Questões da prova de Português").fill("10");
  await page.getByRole("button", { name: "Criar ciclo" }).click();
  await expect(page.getByRole("heading", { name: nomeDoCiclo, level: 1 })).toBeVisible();

  await page.goto("/");
  const sequencia = page.getByRole("region", { name: "Sequência" });
  await expect(sequencia).toBeVisible();
  await expect(sequencia.getByRole("heading", { name: "Comece sua sequência" })).toBeVisible();
  const vazia = (await sequencia.boundingBox())!;
  const ciclos = (await page.getByRole("heading", { name: "Ciclos ativos" }).boundingBox())!;
  expect(vazia.y).toBeLessThan(ciclos.y);

  // O botão do cartão abre o modal; a duração padrão de 60 min deixa o dia no nível 2 do mapa.
  await sequencia.getByRole("button", { name: "Registrar estudo" }).click();
  const dialogo = page.getByRole("dialog", { name: "Registrar estudo" });
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole("button", { name: "Salvar registro" }).click();
  await expect(dialogo).toBeHidden();

  await expect(sequencia).toContainText("1 dia seguido");
  await expect(sequencia).toContainText("Hoje já conta");
  await expect(sequencia).toContainText("Melhor: 1 dia");
  await expect(sequencia.getByRole("grid")).toBeVisible();
  await expect(page.locator('[role="gridcell"]:visible')).toHaveCount(26 * 7);
  const hoje = page.locator('[role="gridcell"][aria-current="date"]');
  await expect(hoje).toHaveCount(1);
  await hoje.focus();
  await expect(hoje.getByRole("tooltip")).toBeVisible();
  await expect(hoje.getByRole("tooltip")).toContainText("1h");
  await page.keyboard.press("ArrowLeft");
  const focado = page.locator('[role="gridcell"]:focus');
  await expect(focado).not.toHaveAttribute("aria-current", "date");

  // No celular o cartão vem depois das Próximas etapas, com 18 semanas e sem estourar a largura.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Próximas etapas", exact: true })).toBeVisible();
  const cartao = page.getByRole("region", { name: "Sequência" });
  await expect(page.locator('[role="gridcell"]:visible')).toHaveCount(18 * 7);
  const ciclo = page.getByRole("article", { name: nomeDoCiclo });
  const caixaDoCartao = (await cartao.boundingBox())!;
  const caixaDoCiclo = (await ciclo.boundingBox())!;
  expect(caixaDoCartao.y).toBeGreaterThanOrEqual(caixaDoCiclo.y + caixaDoCiclo.height);

  // Levar o foco para a semana 0 no computador e estreitar a janela não pode deixar o mapa sem parada de tabulação.
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  const celulaDeHoje = page.locator('[role="gridcell"][aria-current="date"]');
  await celulaDeHoje.focus();
  for (let i = 0; i < 25; i++) await page.keyboard.press("ArrowLeft");
  await expect(page.locator('[role="gridcell"]:focus')).toHaveAttribute("data-semana", "0");
  await page.setViewportSize({ width: 390, height: 844 });
  const paradaDeTabulacao = page.locator('[role="gridcell"][tabindex="0"]');
  await expect(paradaDeTabulacao).toHaveAttribute("data-semana", "8");
  await expect(paradaDeTabulacao).toBeVisible();

  for (const width of [360, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Sequência" })).toBeVisible();
    const { scroll, vw } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth }));
    expect(scroll, `Hoje com Sequência em ${width}px`).toBeLessThanOrEqual(vw);
    if (width === 360) {
      // Em 360px o mapa compacta os gaps, mas as células continuam com 10px (não podem encolher).
      const primeiraCelula = (await page.locator('[role="gridcell"]:visible').first().boundingBox())!;
      expect(primeiraCelula.width).toBeCloseTo(10, 1);
    }
  }
});
