// Mede as cadeias de redireção do site em produção (ou noutro servidor).
//
// Uso:
//   node scripts/seo/medir-redirecoes.mjs                      # lê os URLs do sitemap de produção
//   node scripts/seo/medir-redirecoes.mjs --sitemap out/sitemap.xml
//   node scripts/seo/medir-redirecoes.mjs --json resultado.json
//
// Para cada página testa as variantes que um visitante ou o Google podem usar:
//   http sem www sem barra, http www sem barra, https sem www com barra,
//   https www sem barra e o URL final (https www com barra).
// Segue os redirecionamentos um a um (sem seguir sozinho) e conta os saltos.
// Só faz pedidos GET de leitura, no máximo 6 em paralelo.

import { execFile } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";

const execFileP = promisify(execFile);
const args = process.argv.slice(2);
const opt = (nome) => {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : null;
};

const SITEMAP = opt("--sitemap") || "https://www.evaplace.pt/sitemap.xml";
const JSON_OUT = opt("--json");
const MAX_SALTOS = 8;

async function pedido(url) {
  const { stdout } = await execFileP(
    "curl",
    ["-s", "-o", "/dev/null", "--max-time", "30", "-w", "%{http_code}|%{redirect_url}", url],
    { maxBuffer: 1024 * 1024 }
  );
  const [codigo, destino] = stdout.split("|");
  return { codigo: Number(codigo), destino };
}

async function cadeia(inicio) {
  const passos = [];
  let url = inicio;
  for (let i = 0; i <= MAX_SALTOS; i++) {
    const { codigo, destino } = await pedido(url);
    passos.push({ url, codigo });
    if (codigo >= 300 && codigo < 400 && destino) {
      url = destino;
    } else {
      break;
    }
  }
  const saltos = passos.length - 1;
  return { saltos, final: passos[passos.length - 1], passos };
}

async function lerSitemap(origem) {
  let xml;
  if (/^https?:/.test(origem)) xml = await (await fetch(origem)).text();
  else xml = readFileSync(origem, "utf8");
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
}

function variantes(urlSitemap) {
  const u = new URL(urlSitemap);
  const caminho = u.pathname === "/" ? "/" : u.pathname.replace(/\/+$/, "");
  const comBarra = caminho === "/" ? "/" : caminho + "/";
  return [
    ["http://evaplace.pt (sem barra)", `http://evaplace.pt${caminho}`],
    ["http://www.evaplace.pt (sem barra)", `http://www.evaplace.pt${caminho}`],
    ["https://evaplace.pt (com barra)", `https://evaplace.pt${comBarra}`],
    ["https://www.evaplace.pt (sem barra)", `https://www.evaplace.pt${caminho}`],
    ["https://www.evaplace.pt (com barra)", `https://www.evaplace.pt${comBarra}`],
  ];
}

async function emParalelo(tarefas, n) {
  const resultados = new Array(tarefas.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < tarefas.length) {
        const k = i++;
        resultados[k] = await tarefas[k]();
      }
    })
  );
  return resultados;
}

const urls = await lerSitemap(SITEMAP);
console.error(`${urls.length} URLs no sitemap (${SITEMAP})`);

const tarefas = [];
for (const url of urls) {
  for (const [nome, v] of variantes(url)) {
    tarefas.push(async () => ({ pagina: new URL(url).pathname, variante: nome, inicio: v, ...(await cadeia(v)) }));
  }
}
const res = await emParalelo(tarefas, 6);

// Resumo por variante
const porVariante = new Map();
for (const r of res) {
  if (!porVariante.has(r.variante)) porVariante.set(r.variante, []);
  porVariante.get(r.variante).push(r);
}
console.log("| Variante de entrada | Páginas | 0 saltos | 1 salto | 2 saltos | 3+ saltos | Final ≠ 200 |");
console.log("|---|---:|---:|---:|---:|---:|---:|");
for (const [nome, lista] of porVariante) {
  const c = (f) => lista.filter(f).length;
  console.log(
    `| ${nome} | ${lista.length} | ${c((r) => r.saltos === 0)} | ${c((r) => r.saltos === 1)} | ${c((r) => r.saltos === 2)} | ${c((r) => r.saltos >= 3)} | ${c((r) => r.final.codigo !== 200)} |`
  );
}

if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(res, null, 2));
