import { test } from "node:test";
import assert from "node:assert/strict";
import { altDaImagem } from "../app/lib/altImagens.ts";

const TITULO = "IVA de 6 % na construção de casas";

test("altDaImagem: o alt do bloco tem prioridade", () => {
  assert.equal(
    altDaImagem({ alt: "Casa em LSF", caption: "Legenda", asset: { title: "ficheiro" } }, TITULO),
    "Casa em LSF"
  );
});

test("altDaImagem: sem alt, usa a legenda", () => {
  assert.equal(altDaImagem({ alt: "  ", caption: "Montagem dos painéis" }, TITULO), "Montagem dos painéis");
});

test("altDaImagem: sem alt nem legenda, usa o texto alternativo / título / descrição do ficheiro no Sanity", () => {
  assert.equal(altDaImagem({ asset: { altText: "Obra no Porto", title: "T" } }, TITULO), "Obra no Porto");
  assert.equal(altDaImagem({ asset: { title: "Planta do piso 0", description: "D" } }, TITULO), "Planta do piso 0");
  assert.equal(altDaImagem({ asset: { description: "Fachada sul" } }, TITULO), "Fachada sul");
});

test("altDaImagem: se faltar tudo, usa o título do artigo (nunca devolve vazio)", () => {
  assert.equal(altDaImagem({}, TITULO), TITULO);
  assert.equal(altDaImagem(null, TITULO), TITULO);
  assert.equal(altDaImagem({ alt: "", caption: null, asset: { altText: "", title: "   " } }, TITULO), TITULO);
});

test("altDaImagem: junta espaços e quebras de linha", () => {
  assert.equal(altDaImagem({ caption: "  Casa\n  em   LSF " }, TITULO), "Casa em LSF");
});
