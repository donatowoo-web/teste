// Tira capturas de ecrã (375 px e 1440 px) de páginas do site servido localmente, para
// comparar o aspeto antes/depois de uma mudança de markup (ex.: H1).
//
// Uso:
//   node_modules/.bin/serve out -l 3001   # SEM -s: com -s o serve devolve a homepage em /servicos/
//   node scripts/seo/capturar-visual.mjs --base http://localhost:3001 --saida capturas/depois
//   node scripts/seo/capturar-visual.mjs --base http://localhost:3002 --saida capturas/antes --paginas /,/servicos/
// (para comparar: node scripts/seo/comparar-capturas.mjs capturas/antes capturas/depois)
//
// Requer o pacote `playwright-core` (ou defina PLAYWRIGHT_CORE com o caminho do módulo) e um
// Chrome/Chromium: defina CHROME_PATH se não for o Google Chrome instalado em /Applications.
// Não faz pedidos a sites externos (GTM, etc. são bloqueados) e só escreve em --saida.
//
// Esconde a secção «Outros Projetos» das páginas de produto: as 3 casas mostradas são
// escolhidas ao acaso em cada build, por isso nunca seriam iguais entre dois builds.

import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

const args = process.argv.slice(2);
const opt = (nome, def) => {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : def;
};
const BASE = opt("--base", "http://localhost:3001").replace(/\/$/, "");
const SAIDA = opt("--saida", "capturas");
const PAGINAS = opt("--paginas", "/,/casas-lsf-madeira/,/servicos/,/produto/aspen-v2/").split(",");
const LARGURAS = [
  { nome: "375", width: 375, height: 812 },
  { nome: "1440", width: 1440, height: 900 },
];

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE ?? "playwright-core");
const executablePath =
  process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const nomeFicheiro = (p) => (p === "/" ? "home" : p.replace(/^\/|\/$/g, "").replaceAll("/", "_"));
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

mkdirSync(SAIDA, { recursive: true });
const browser = await chromium.launch({ executablePath, headless: true });
try {
  for (const l of LARGURAS) {
    const ctx = await browser.newContext({ viewport: { width: l.width, height: l.height } });
    // Só localhost: bloqueia GTM, fontes externas, etc., para o resultado ser estável.
    await ctx.route("**/*", (route) =>
      new URL(route.request().url()).hostname === new URL(BASE).hostname
        ? route.continue()
        : route.abort()
    );
    // Consentimento «só necessários» já dado: sem isto o banner de cookies tapa a página e
    // bloqueia o scroll (body overflow: hidden). Não carrega GTM nem analytics.
    await ctx.addCookies([
      {
        name: "cookieConsent",
        value: encodeURIComponent(
          JSON.stringify({
            necessary: true,
            analytics: false,
            marketing: false,
            timestamp: "2026-01-01T00:00:00.000Z",
            version: "1.0",
          })
        ),
        url: BASE,
      },
    ]);
    for (const p of PAGINAS) {
      const page = await ctx.newPage();
      await page.goto(BASE + p, { waitUntil: "load" });
      await page.addStyleTag({
        content: '[class*="outrasSection"]{visibility:hidden !important}',
      });
      await pausa(3500); // animações de entrada do topo
      // 1.º ecrã (sem scroll): determinístico, serve para comparar o topo da página.
      const topo = join(SAIDA, `${nomeFicheiro(p)}-${l.nome}-topo.png`);
      await page.screenshot({ path: topo });
      console.log(`✓ ${topo}`);
      // percorre a página para disparar as animações de scroll (FadeInOnScroll)
      const altura = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < altura; y += Math.round(l.height * 0.6)) {
        await page.evaluate((yy) => window.scrollTo(0, yy), y);
        await pausa(250);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await pausa(1500);
      const ficheiro = join(SAIDA, `${nomeFicheiro(p)}-${l.nome}.png`);
      await page.screenshot({ path: ficheiro, fullPage: true });
      console.log(`✓ ${ficheiro}`);
      await page.close();
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
