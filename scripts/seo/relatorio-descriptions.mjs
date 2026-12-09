// Relatório das meta descriptions do build (out/**/index.html).
//
// Uso (depois de `npm run build`):
//   node scripts/seo/relatorio-descriptions.mjs                       # resumo no ecrã
//   node scripts/seo/relatorio-descriptions.mjs --json antes.json     # guarda as descriptions de cada página
//   node scripts/seo/relatorio-descriptions.mjs --antes antes.json    # compara com um relatório anterior
//   node scripts/seo/relatorio-descriptions.mjs --antes antes.json --md relatorio.md   # escreve o relatório em Markdown
//   node scripts/seo/relatorio-descriptions.mjs --out out             # outra pasta de build
//
// Conta, só nas páginas indexáveis (sem noindex):
//   - páginas sem description (ausente ou vazia);
//   - páginas com a mesma description que outra (duplicadas);
//   - páginas com description acima de 160 caracteres.
// Falha (exit 1) com `--estrito` se alguma das três contagens for diferente de 0.
// Só lê: não escreve fora do que for pedido em --json / --md.

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const opt = (nome, def) => {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : def;
};
const OUT = opt("--out", "out");
const LIMITE = 160;

function paginas(dir, partes = []) {
  const res = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (e.name === "_next" || e.name === "api") continue;
      res.push(...paginas(join(dir, e.name), [...partes, e.name]));
    } else if (e.name === "index.html") {
      res.push({ partes, ficheiro: join(dir, e.name) });
    }
  }
  return res;
}

const entidades = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#x27;": "'", "&#39;": "'" };
const desescapar = (s) => s.replace(/&(?:amp|lt|gt|quot|#x27|#39);/g, (m) => entidades[m]);

function ler({ partes, ficheiro }) {
  const html = readFileSync(ficheiro, "utf8");
  const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]);
  const noindex = metas.some(
    (m) => /name=["']robots["']/i.test(m) && /content=["'][^"']*noindex/i.test(m)
  );
  const meta = metas.find((m) => /name=["']description["']/i.test(m));
  const description = meta ? desescapar(meta.match(/content=["']([^"']*)["']/i)?.[1] ?? "").trim() : "";
  return { caminho: partes.length ? `/${partes.join("/")}/` : "/", noindex, description };
}

function medir(lista) {
  const indexaveis = lista.filter((p) => !p.noindex);
  const sem = indexaveis.filter((p) => !p.description);
  const porTexto = new Map();
  for (const p of indexaveis) {
    if (!p.description) continue;
    const chave = p.description.toLowerCase();
    porTexto.set(chave, [...(porTexto.get(chave) ?? []), p.caminho]);
  }
  const grupos = [...porTexto.values()].filter((g) => g.length > 1);
  const longas = indexaveis.filter((p) => p.description.length > LIMITE);
  return {
    indexaveis: indexaveis.length,
    sem: sem.map((p) => p.caminho),
    duplicadas: grupos.flat(),
    grupos,
    longas: longas.map((p) => p.caminho),
  };
}

const atual = paginas(OUT).map(ler).sort((a, b) => a.caminho.localeCompare(b.caminho));
const m = medir(atual);

const fAntes = opt("--antes");
const antes = fAntes ? JSON.parse(readFileSync(fAntes, "utf8")) : null;
const mAntes = antes ? medir(antes) : null;

const linha = (nome, a, d) => `| ${nome} | ${a ?? "—"} | ${d} |`;
const tabela = [
  "| | Antes | Depois |",
  "|---|---|---|",
  linha("Páginas indexáveis", mAntes?.indexaveis, m.indexaveis),
  linha("Sem description", mAntes?.sem.length, m.sem.length),
  linha("Com description duplicada (páginas)", mAntes?.duplicadas.length, m.duplicadas.length),
  linha("Com mais de 160 caracteres", mAntes?.longas.length, m.longas.length),
].join("\n");

let exemplos = "";
if (antes) {
  const antesPor = new Map(antes.map((p) => [p.caminho, p.description]));
  const mudadas = atual.filter(
    (p) => !p.noindex && antesPor.has(p.caminho) && antesPor.get(p.caminho) !== p.description
  );
  const prioridade = (p) => {
    const a = antesPor.get(p.caminho);
    return (a.length > LIMITE ? 2 : 0) + (a.length < 40 ? 2 : 0) + (mAntes.duplicadas.includes(p.caminho) ? 1 : 0);
  };
  const escolhidas = [...mudadas].sort((a, b) => prioridade(b) - prioridade(a)).slice(0, 5);
  exemplos = escolhidas
    .map(
      (p) =>
        `**${p.caminho}**\n- Antes (${antesPor.get(p.caminho).length}): ${antesPor.get(p.caminho) || "(vazia)"}\n- Depois (${p.description.length}): ${p.description}`
    )
    .join("\n\n");
  exemplos = `Páginas com description alterada: ${mudadas.length} de ${atual.filter((p) => !p.noindex).length}.\n\n${exemplos}`;
}

const lista = (titulo, itens) => (itens.length ? `${titulo} (${itens.length}):\n${itens.map((c) => `  ${c}`).join("\n")}\n` : "");
const detalhe = [
  lista("Sem description — depois", m.sem),
  lista("Duplicadas — depois", m.duplicadas),
  lista("Com mais de 160 caracteres — depois", m.longas),
].join("\n");

console.log(tabela);
if (detalhe.trim()) console.log("\n" + detalhe);
if (exemplos) console.log("\n" + exemplos);

const fJson = opt("--json");
if (fJson) writeFileSync(fJson, JSON.stringify(atual, null, 1));
const fMd = opt("--md");
if (fMd) {
  writeFileSync(
    fMd,
    `# Meta descriptions: antes e depois\n\nMedido em \`${OUT}/\` (páginas indexáveis, sem \`noindex\`).\n\n${tabela}\n\n` +
      (exemplos ? `## Exemplos\n\n${exemplos}\n\n` : "") +
      (detalhe.trim() ? `## O que continua por resolver\n\n\`\`\`\n${detalhe}\`\`\`\n` : "")
  );
}

if (args.includes("--estrito") && (m.sem.length || m.duplicadas.length || m.longas.length)) {
  console.error("\n✗ Há páginas sem description, duplicadas ou com mais de 160 caracteres.");
  process.exit(1);
}
