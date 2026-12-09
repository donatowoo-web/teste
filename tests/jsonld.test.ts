import { test } from "node:test";
import assert from "node:assert/strict";
import {
  jsonLdArtigo,
  jsonLdFaq,
  jsonLdImagens,
  jsonLdMigalhas,
  jsonLdNegocio,
  normalizarTexto,
  serializarJsonLd,
  textoDeNo,
} from "../app/lib/jsonld.ts";
import { ZONAS_LSF, ZONAS_MADEIRA, concelhosAtendidos } from "../app/lib/zonas.ts";

const negocio = jsonLdNegocio(concelhosAtendidos(), "https://www.evaplace.pt/og/evaplace-1200x630.jpg") as any;

test("negócio: dados do Perfil Google (proposta final, ponto 6)", () => {
  assert.equal(negocio["@type"], "HomeAndConstructionBusiness");
  assert.equal(negocio.name, "Evaplace");
  assert.equal(negocio.url, "https://www.evaplace.pt/");
  assert.equal(negocio.telephone, "+351229610296");
  assert.deepEqual(negocio.address, {
    "@type": "PostalAddress",
    streetAddress: "R. Rio 15",
    postalCode: "4475-493",
    addressLocality: "Maia",
    addressCountry: "PT",
  });
  assert.equal(typeof negocio.geo.latitude, "number");
  assert.equal(typeof negocio.geo.longitude, "number");
  assert.match(negocio.logo, /^https:\/\/www\.evaplace\.pt\/.+\.(webp|png|jpg|svg)$/);
});

test("negócio: horário seg–sex 09:30–13:00 e 14:00–18:30, sábado e domingo sem entrada", () => {
  assert.deepEqual(negocio.openingHours, ["Mo-Fr 09:30-13:00", "Mo-Fr 14:00-18:30"]);
  const spec = negocio.openingHoursSpecification;
  assert.deepEqual(spec.map((s: any) => [s.opens, s.closes]), [["09:30", "13:00"], ["14:00", "18:30"]]);
  for (const s of spec) {
    assert.equal(s.dayOfWeek.length, 5);
    assert.ok(!s.dayOfWeek.some((d: string) => /Saturday|Sunday/.test(d)));
  }
});

test("negócio: sameAs com Instagram, Facebook, LinkedIn, Perfil Google e TikTok", () => {
  assert.deepEqual(negocio.sameAs, [
    "https://www.instagram.com/evaplace_casas/",
    "https://www.facebook.com/evaplacecasas/",
    "https://www.linkedin.com/company/evaplace/",
    "https://www.google.com/search?kgmid=/g/11vr9q1m6w",
    "https://www.tiktok.com/@evaplace_oficial",
  ]);
});

test("negócio: areaServed = os concelhos da página /zonas-de-atuacao/ (LSF + madeira), sem repetidos", () => {
  const nomes: string[] = negocio.areaServed.map((a: any) => a.name);
  const daPagina = [...ZONAS_LSF, ...ZONAS_MADEIRA].flatMap((g) => g.concelhos);
  assert.deepEqual([...nomes].sort(), [...new Set(daPagina)].sort());
  assert.equal(new Set(nomes).size, nomes.length);
  assert.ok(nomes.includes("Maia") && nomes.includes("Vila Real") && nomes.includes("Ponte de Lima"));
  assert.ok(negocio.areaServed.every((a: any) => a["@type"] === "AdministrativeArea"));
  // todos os concelhos do aço leve estão também na madeira (a página diz «todos os acima, mais…»)
  for (const g of ZONAS_LSF) for (const c of g.concelhos) assert.ok(nomes.includes(c), c);
});

test("artigo: Article com autor e editor Evaplace, imagem e datas", () => {
  const a = jsonLdArtigo({
    url: "https://www.evaplace.pt/o-que-e-lsf/",
    titulo: "O que é o Aço Leve?",
    imagem: "https://cdn.sanity.io/images/x/y/a.jpg?w=1200",
    publicadoEm: "2026-01-02T10:00:00.000Z",
    atualizadoEm: "2026-02-03T11:00:00.000Z",
  }) as any;
  assert.equal(a["@type"], "Article");
  assert.equal(a.headline, "O que é o Aço Leve?");
  assert.deepEqual(a.image, ["https://cdn.sanity.io/images/x/y/a.jpg?w=1200"]);
  assert.equal(a.datePublished, "2026-01-02T10:00:00.000Z");
  assert.equal(a.dateModified, "2026-02-03T11:00:00.000Z");
  assert.equal(a.author.name, "Evaplace");
  assert.equal(a.publisher.name, "Evaplace");
  assert.equal(a.publisher.logo["@type"], "ImageObject");
  assert.equal(a.mainEntityOfPage["@id"], "https://www.evaplace.pt/o-que-e-lsf/");
});

test("artigo: sem dateModified usa a data de publicação; sem datas não inventa nenhuma", () => {
  const base = { url: "https://www.evaplace.pt/x/", titulo: "X", imagem: "https://www.evaplace.pt/a.jpg" };
  const a = jsonLdArtigo({ ...base, publicadoEm: "2026-01-02T10:00:00.000Z" }) as any;
  assert.equal(a.dateModified, a.datePublished);
  const b = jsonLdArtigo(base) as any;
  assert.ok(!("datePublished" in b) && !("dateModified" in b));
});

test("migalhas: posições 1..n com nome e URL", () => {
  const m = jsonLdMigalhas([
    { nome: "Início", url: "https://www.evaplace.pt/" },
    { nome: "Blog", url: "https://www.evaplace.pt/blog/" },
    { nome: "Artigo", url: "https://www.evaplace.pt/artigo/" },
  ]) as any;
  assert.equal(m["@type"], "BreadcrumbList");
  assert.deepEqual(m.itemListElement.map((i: any) => i.position), [1, 2, 3]);
  assert.equal(m.itemListElement[2].item, "https://www.evaplace.pt/artigo/");
});

test("FAQPage: uma Question por pergunta, com a resposta como Answer.text", () => {
  const f = jsonLdFaq([{ pergunta: "P1?", resposta: "R1." }, { pergunta: "P2?", resposta: "R2." }]) as any;
  assert.equal(f["@type"], "FAQPage");
  assert.deepEqual(f.mainEntity.map((q: any) => [q["@type"], q.name, q.acceptedAnswer.text]), [
    ["Question", "P1?", "R1."],
    ["Question", "P2?", "R2."],
  ]);
});

test("imagens da casa: só ImageObject, nunca Product, Offer nem preço", () => {
  const l = jsonLdImagens(["https://www.evaplace.pt/a.jpg", "https://www.evaplace.pt/b.jpg"], "Aspen") as any[];
  assert.equal(l.length, 2);
  assert.deepEqual(l.map((i) => i["@type"]), ["ImageObject", "ImageObject"]);
  assert.equal(l[0].representativeOfPage, true);
  assert.ok(!/Product|Offer|price/i.test(JSON.stringify(l)));
});

test("textoDeNo: texto de um elemento de React tal como se lê na página", () => {
  const link = { type: "a", props: { href: "/zonas-de-atuacao/", children: "página de zonas de atuação" } };
  const no = { type: "Fragment", props: { children: ["Consulte a lista na", " ", link, "."] } };
  assert.equal(textoDeNo(no), "Consulte a lista na página de zonas de atuação.");
  assert.equal(textoDeNo("texto simples"), "texto simples");
  assert.equal(textoDeNo(null), "");
});

test("normalizarTexto: junta espaços e quebras de linha", () => {
  assert.equal(normalizarTexto("  A\n  B\t C "), "A B C");
});

test("serializarJsonLd: não deixa fechar o <script> e continua a ser JSON igual", () => {
  const dados = { name: "</script><script>alert(1)</script> & <b>", n: 1 };
  const s = serializarJsonLd(dados);
  assert.ok(!s.includes("<") && !s.includes(">"));
  assert.deepEqual(JSON.parse(s), dados);
});
