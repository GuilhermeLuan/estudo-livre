import { expect, test } from "@playwright/test";

test("sem sessão, o app manda para Entrar", async ({ page }) => {
  await page.goto("/registros");
  await expect(page).toHaveURL(/\/entrar/);
});

test("cadastra, cria ciclo e tópico, registra estudo e entra de novo", async ({ page }) => {
  const email = `ana-${Date.now()}@e2e.test`;
  const senha = "senha-forte-123";

  await test.step("cadastro", async () => {
    await page.goto("/cadastrar");
    await page.getByLabel("Nome").fill("Ana");
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha").fill(senha);
    await page.getByRole("button", { name: "Criar conta" }).click();
    await expect(page.getByRole("heading", { name: "Hoje", level: 1 })).toBeVisible();
  });

  const nomeDoCiclo = `TRF ${Date.now()}`;
  await test.step("ciclo pela sugestão", async () => {
    await page.goto("/ciclos/novo");
    await page.getByLabel("Nome do ciclo").fill(nomeDoCiclo);
    await page.getByRole("textbox", { name: "Matéria" }).fill("Português");
    await page.getByRole("button", { name: "Adicionar matéria" }).click();
    await page.getByLabel("Questões da prova de Português").fill("10");
    await page.getByRole("button", { name: "Criar ciclo" }).click();
    await expect(page.getByRole("heading", { name: nomeDoCiclo, level: 1 })).toBeVisible();
    await expect(page.getByText("1 etapa · 1 matéria")).toBeVisible();
  });

  await test.step("tópico", async () => {
    await page.getByRole("complementary", { name: "Matérias" }).getByRole("link", { name: "Português" }).click();
    await page.getByRole("button", { name: "Novo tópico" }).click();
    await page.getByLabel("Nome do tópico").fill("Crase");
    await page.getByRole("button", { name: "Criar tópico" }).click();
    await expect(page.getByRole("checkbox", { name: "Estudado: Crase" })).toBeVisible();
  });
  const paginaDaMateria = page.url();

  await test.step("registro de estudo com questões agenda a revisão", async () => {
    await page.goto("/");
    // Com o cartão Sequência vazio, a Hoje tem mais de um botão "Registrar estudo": o do cabeçalho vem primeiro.
    await page.getByRole("button", { name: "Registrar estudo" }).first().click();
    const dialogo = page.getByRole("dialog", { name: "Registrar estudo" });
    // A única Matéria já vem escolhida.
    await expect(dialogo.getByRole("button", { name: /Matéria/ })).toHaveText(`Português · ${nomeDoCiclo}`);
    const crase = page.getByRole("option", { name: "Crase" });
    // O modal ainda pode estar animando no primeiro clique: tenta abrir até a lista aparecer.
    await expect(async () => {
      await dialogo.getByRole("button", { name: /Tópico/ }).click();
      await expect(crase).toBeVisible({ timeout: 1000 });
    }).toPass();
    await crase.click();
    await dialogo.getByRole("spinbutton", { name: "Questões" }).fill("10");
    await dialogo.getByRole("spinbutton", { name: "Acertos" }).fill("8");
    await dialogo.getByRole("button", { name: "Salvar registro" }).click();
    await expect(dialogo).toBeHidden();

    await page.goto(paginaDaMateria);
    await expect(page.getByText(/Próxima revisão: \d{2}\/\d{2}\/\d{4}/)).toBeVisible();
  });

  await test.step("sai e entra de novo", async () => {
    await page.getByRole("button", { name: "Conta" }).click();
    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/entrar/);
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Senha").fill(senha);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByRole("heading", { name: "Hoje", level: 1 })).toBeVisible();
    await expect(page.getByRole("article", { name: nomeDoCiclo })).toBeVisible();
  });
});
