import { expect, test } from "@playwright/test";

// Um nome de Ciclo comprido alargava a coluna dos ciclos e o cartão invadia "Revisões de hoje".
test("nenhuma tela estoura a largura, do celular ao computador", async ({ page }) => {
  await page.goto("/cadastrar");
  await page.getByLabel("Nome").fill("Bia");
  await page.getByLabel("E-mail").fill(`bia-${Date.now()}@e2e.test`);
  await page.getByLabel("Senha").fill("senha-forte-123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByRole("heading", { name: "Hoje", level: 1 })).toBeVisible();

  const nome = `DPDF + Cofen - Desenvolvimento de Sistemas e Analista Judiciário ${Date.now()}`;
  await page.goto("/ciclos/novo");
  await page.getByLabel("Nome do ciclo").fill(nome);
  await page.getByRole("textbox", { name: "Matéria" }).fill("Língua Portuguesa e Interpretação de Textos");
  await page.getByRole("button", { name: "Adicionar matéria" }).click();
  await page.getByLabel("Questões da prova de Língua Portuguesa e Interpretação de Textos").fill("10");
  await page.getByRole("button", { name: "Criar ciclo" }).click();
  await expect(page.getByRole("heading", { name: nome, level: 1 })).toBeVisible();
  const paginaDoCiclo = page.url();

  for (const width of [360, 768, 1024, 1180, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const rota of ["/", "/revisoes", "/estatisticas", "/configuracoes", "/usuarios"]) {
      await page.goto(rota);
      const { scroll, vw } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth }));
      expect(scroll, `${rota} em ${width}px`).toBeLessThanOrEqual(vw);
    }
    // As colunas fixas da tabela de Etapas espremiam a Matéria até sobrar só a inicial.
    await page.goto(paginaDoCiclo);
    const materia = (await page.locator("ol").getByText("Língua Portuguesa e Interpretação de Textos").boundingBox())!;
    expect(materia.width, `matéria da etapa em ${width}px`).toBeGreaterThanOrEqual(150);
    await page.goto("/");
    // Abaixo de 1024px o cartão de Revisões não aparece na Hoje.
    const cartaoDeRevisoes = page.getByRole("heading", { name: "Revisões de hoje" });
    if (await cartaoDeRevisoes.isVisible()) {
      const ciclo = (await page.getByRole("article", { name: nome }).boundingBox())!;
      const revisoes = (await cartaoDeRevisoes.boundingBox())!;
      const lado = revisoes.x >= ciclo.x + ciclo.width;
      const abaixo = revisoes.y >= ciclo.y + ciclo.height;
      expect(lado || abaixo, `cartão do ciclo sobre as Revisões em ${width}px`).toBe(true);
    }
  }

  // A Sidebar recolhe para uma faixa de ícones, o conteúdo ocupa o espaço e a escolha sobrevive ao recarregar.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(paginaDoCiclo);
  const sidebar = page.getByRole("complementary", { name: "Navegação" });
  const largaDaLista = (await page.locator("ol").boundingBox())!.width;
  await page.getByRole("button", { name: "Recolher menu" }).click();
  await page.reload();
  expect((await sidebar.boundingBox())!.width).toBeLessThan(80);
  await expect(sidebar.getByRole("link", { name: "Hoje" })).toBeVisible();
  expect((await page.locator("ol").boundingBox())!.width).toBeGreaterThan(largaDaLista);
  // Com mais espaço a lista passa a mostrar as colunas, que não podem espremer a Matéria.
  expect((await page.locator("ol").getByText("Língua Portuguesa e Interpretação de Textos").boundingBox())!.width).toBeGreaterThanOrEqual(150);
  const { scroll, vw } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth }));
  expect(scroll).toBeLessThanOrEqual(vw);
  await page.getByRole("button", { name: "Expandir menu" }).click();
  // A largura anima por 200ms.
  await expect.poll(async () => (await sidebar.boundingBox())!.width).toBeGreaterThan(200);
});
