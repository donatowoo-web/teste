import { test } from "node:test";
import assert from "node:assert/strict";
import {
  IMAGEM_PADRAO,
  comSocial,
  imagemOg,
  tituloSocial,
  urlAbsoluto,
} from "../app/lib/social.ts";

const SANITY =
  "https://cdn.sanity.io/images/onxd36ek/production/c122c16466f8386d458baf3d93aa5c47d1b298ad-6000x4000.jpg";

test("urlAbsoluto: caminhos do site ficam com https://www.evaplace.pt e espaços codificados", () => {
  assert.equal(urlAbsoluto("/Casas/Long Beach/lb1.jpg"), "https://www.evaplace.pt/Casas/Long%20Beach/lb1.jpg");
  assert.equal(urlAbsoluto("/Casas/Long%20Beach/lb1.jpg"), "https://www.evaplace.pt/Casas/Long%20Beach/lb1.jpg");
  assert.equal(urlAbsoluto("banner.webp"), "https://www.evaplace.pt/banner.webp");
  assert.equal(urlAbsoluto("https://exemplo.pt/a.jpg"), "https://exemplo.pt/a.jpg");
});

test("imagemOg: Sanity vem a 1200 px em JPEG, com as dimensões certas", () => {
  const i = imagemOg(SANITY);
  assert.match(i.url, /^https:\/\/cdn\.sanity\.io\/images\/onxd36ek\/production\/.+\.jpg\?/);
  assert.match(i.url, /[?&]w=1200\b/);
  assert.match(i.url, /[?&]fm=jpg\b/);
  assert.match(i.url, /[?&]fit=max\b/);
  assert.deepEqual([i.width, i.height], [1200, 800]);
});

test("imagemOg: imagem pequena do Sanity não é ampliada", () => {
  const i = imagemOg("https://cdn.sanity.io/images/onxd36ek/production/8f1fbc5b4e7946862cd9a3eaf8664b69843da247-872x620.jpg");
  assert.deepEqual([i.width, i.height], [872, 620]);
});

test("imagemOg: sem imagem usa a imagem de reserva", () => {
  assert.equal(imagemOg(undefined).url, IMAGEM_PADRAO);
  assert.equal(imagemOg("  ").url, IMAGEM_PADRAO);
  assert.equal(IMAGEM_PADRAO, "https://www.evaplace.pt/og/evaplace-1200x630.jpg");
});

test("tituloSocial: tira « | EVAPLACE…» do fim", () => {
  assert.equal(tituloSocial("Serviços | EVAPLACE - Construção em Aço Leve LSF"), "Serviços");
  assert.equal(tituloSocial("Aspen | EVAPLACE"), "Aspen");
  assert.equal(tituloSocial("Política de Privacidade | Evaplace"), "Política de Privacidade");
  assert.equal(tituloSocial("Evaplace | Construção em Aço Leve LSF"), "Evaplace | Construção em Aço Leve LSF");
});

test("comSocial: og:url = canónica, og:type, twitter summary_large_image, imagem absoluta", () => {
  const m = comSocial(
    {
      title: "Aspen | EVAPLACE",
      description: "Casa em LSF",
      alternates: { canonical: "https://www.evaplace.pt/produto/aspen-v2/" },
    },
    { imagem: "/Casas/Aspen/aspen-scaled.jpg" }
  );
  const og = m.openGraph as any;
  assert.equal(og.title, "Aspen");
  assert.equal(og.description, "Casa em LSF");
  assert.equal(og.url, "https://www.evaplace.pt/produto/aspen-v2/");
  assert.equal(og.type, "website");
  assert.equal(og.images[0].url, "https://www.evaplace.pt/Casas/Aspen/aspen-scaled.jpg");
  assert.equal((m.twitter as any).card, "summary_large_image");
  assert.deepEqual((m.twitter as any).images, [og.images[0].url]);
  // não mexe no que a página já tinha
  assert.equal(m.title, "Aspen | EVAPLACE");
  assert.equal(m.description, "Casa em LSF");
});

test("comSocial: artigo → type article com data; sem descrição usa a de reserva", () => {
  const a = comSocial(
    { title: "Um artigo | EVAPLACE", alternates: { canonical: "https://www.evaplace.pt/um-artigo/" } },
    { tipo: "article", publishedTime: "2026-01-02T00:00:00Z", imagem: SANITY }
  );
  const og = a.openGraph as any;
  assert.equal(og.type, "article");
  assert.equal(og.publishedTime, "2026-01-02T00:00:00Z");
  assert.ok(og.description.length > 20);
});
