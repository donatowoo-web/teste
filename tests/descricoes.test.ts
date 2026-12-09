import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cortarDescricao,
  descricaoDoArtigo,
  normalizar,
  primeiroParagrafo,
  primeiroParagrafoHtml,
} from "../app/lib/descricoes.ts";

const bloco = (texto: string, extra: Record<string, unknown> = {}, marks: string[] = []) => ({
  _type: "block",
  style: "normal",
  children: [{ _type: "span", text: texto, marks }],
  ...extra,
});
const LONGO =
  "Este é um parágrafo suficientemente comprido para passar o mínimo de oitenta caracteres sem esforço nenhum.";

test("normalizar: junta espaços, tabs e quebras de linha", () => {
  assert.equal(normalizar("  A\n\tB  C  "), "A B C");
  assert.equal(normalizar(undefined), "");
});

test("cortarDescricao: até 160 caracteres fica como está", () => {
  const t = "x".repeat(160);
  assert.equal(cortarDescricao(t), t);
  assert.equal(cortarDescricao("Texto curto."), "Texto curto.");
});

test("cortarDescricao: corta a cerca de 155 numa palavra inteira, com reticências no fim", () => {
  const texto = Array.from({ length: 60 }, (_, i) => `palavra${i}`).join(" ");
  const r = cortarDescricao(texto);
  assert.ok(r.endsWith("…"));
  assert.ok(r.length <= 156, `tem ${r.length}`);
  assert.ok(r.length >= 140, `tem ${r.length}`);
  const palavras = new Set(texto.split(" "));
  const ultima = r.slice(0, -1).split(" ").pop() as string;
  assert.ok(palavras.has(ultima), `«${ultima}» não é uma palavra inteira`);
});

test("cortarDescricao: não deixa pontuação pendurada antes das reticências", () => {
  const texto = `${"a".repeat(100)} ${"b".repeat(40)}, ${"c".repeat(40)} fim`;
  const r = cortarDescricao(texto);
  assert.ok(!/[,;:.\-–—]…$/.test(r), r);
});

test("descricaoDoArtigo: usa o Resumo quando existe", () => {
  const d = descricaoDoArtigo({ excerpt: "  O resumo\ndo artigo.  ", body: [bloco(LONGO)] });
  assert.equal(d, "O resumo do artigo.");
});

test("descricaoDoArtigo: Resumo comprido é cortado a ~155", () => {
  const d = descricaoDoArtigo({ excerpt: "palavra ".repeat(60) });
  assert.ok(d.length <= 156 && d.endsWith("…"));
});

test("descricaoDoArtigo: sem Resumo usa o 1.º parágrafo com ≥ 80 caracteres", () => {
  const d = descricaoDoArtigo({
    excerpt: "",
    body: [bloco("Título curto em parágrafo normal"), bloco(LONGO)],
  });
  assert.equal(d, LONGO);
});

test("primeiroParagrafo: ignora títulos, listas, legendas, HTML e blocos curtos", () => {
  const corpo = [
    { ...bloco(LONGO), style: "h2" },
    bloco(LONGO, { listItem: "bullet" }),
    bloco("Fonte: Diário da República, " + LONGO),
    bloco(LONGO, {}, ["em"]), // legenda em itálico
    bloco("<table><tr><td>" + LONGO + "</td></tr></table>"),
    { _type: "image" },
    bloco("Curto demais."),
    bloco("O parágrafo certo, " + LONGO),
  ];
  assert.equal(primeiroParagrafo(corpo), "O parágrafo certo, " + LONGO);
});

test("primeiroParagrafo: o caso do IVA 6 % (1.º bloco curto) salta para o parágrafo seguinte", () => {
  const corpo = [bloco("O que foi aprovado pelo Governo"), bloco("O Governo aprovou " + LONGO)];
  assert.ok(primeiroParagrafo(corpo).startsWith("O Governo aprovou"));
});

test("primeiroParagrafo: sem nenhum parágrafo válido devolve vazio", () => {
  assert.equal(primeiroParagrafo([bloco("Curto.")]), "");
  assert.equal(primeiroParagrafo(undefined), "");
  assert.equal(descricaoDoArtigo({ excerpt: null, body: [] }), "");
});

test("primeiroParagrafoHtml: 1.º <p> com ≥ 80 caracteres, sem CSS nem comentários", () => {
  const html = `<style>p{color:red}</style><!-- <p>${LONGO}</p> --><p>Curto.</p><p>Texto com <b>negrito</b> &amp; ${LONGO}</p>`;
  const r = primeiroParagrafoHtml(html);
  assert.ok(r.startsWith("Texto com negrito & Este é"), r);
  assert.equal(primeiroParagrafoHtml("<div>sem parágrafos</div>"), "");
});
