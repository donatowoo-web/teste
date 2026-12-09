import { test } from "node:test";
import assert from "node:assert/strict";
import { LIMITE_TITULO, tituloPagina } from "../app/lib/titulos.ts";
import { tituloSocial } from "../app/lib/social.ts";

test("tituloPagina: padrão «<título> | Evaplace»", () => {
  assert.equal(tituloPagina("Casa Toronto"), "Casa Toronto | Evaplace");
  assert.equal(tituloPagina("  IVA de 6 %\n na construção "), "IVA de 6 % na construção | Evaplace");
});

test("tituloPagina: o campo SEO, se preenchido, substitui o título", () => {
  assert.equal(tituloPagina("Título muito comprido do artigo", "Título curto"), "Título curto | Evaplace");
});

test("tituloPagina: campo SEO vazio ou só espaços → usa o título normal", () => {
  assert.equal(tituloPagina("Casa Toronto", ""), "Casa Toronto | Evaplace");
  assert.equal(tituloPagina("Casa Toronto", "   "), "Casa Toronto | Evaplace");
  assert.equal(tituloPagina("Casa Toronto", null), "Casa Toronto | Evaplace");
  assert.equal(tituloPagina("Casa Toronto", undefined), "Casa Toronto | Evaplace");
});

test("tituloPagina: não duplica a marca, nem em maiúsculas", () => {
  assert.equal(tituloPagina("Casa Toronto | EVAPLACE"), "Casa Toronto | Evaplace");
  assert.equal(tituloPagina("x", "Casa Toronto | Evaplace"), "Casa Toronto | Evaplace");
});

test("tituloPagina: NÃO corta títulos compridos", () => {
  const longo = "Guia completo de casas em aço leve e madeira: preços, prazos, licenciamento e tudo o que precisa de saber";
  assert.ok(longo.length > LIMITE_TITULO);
  assert.equal(tituloPagina(longo), `${longo} | Evaplace`);
});

test("tituloPagina: sem título nenhum → só a marca", () => {
  assert.equal(tituloPagina(""), "Evaplace");
  assert.equal(tituloPagina(undefined, null), "Evaplace");
});

test("og:title continua sem « | Evaplace» (decisão do ponto 5)", () => {
  assert.equal(tituloSocial(tituloPagina("Casa Toronto")), "Casa Toronto");
  assert.equal(tituloSocial(tituloPagina("Casa Toronto", "Toronto: casa em LSF")), "Toronto: casa em LSF");
});
