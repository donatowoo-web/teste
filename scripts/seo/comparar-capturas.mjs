// Compara duas pastas de capturas (mesmos nomes de ficheiro) e diz quantos pixéis mudaram.
//
// Uso: node scripts/seo/comparar-capturas.mjs capturas/antes capturas/depois [--tolerancia 0] [--ate-y 2700]
// --ate-y N: só compara as primeiras N linhas de pixéis (a homepage tem um parallax mais abaixo que
//   nunca dá duas capturas iguais, mesmo sem mudar nada; o H1 está no topo).
// Sai com código 1 se alguma captura tiver pixéis diferentes (acima da tolerância, em %) ou
// tamanho diferente. Escreve, ao lado das capturas «depois», um <nome>-diff.png (vermelho = mudou).

import { readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

const args = process.argv.slice(2);
const iTol = args.indexOf("--tolerancia");
const tolerancia = iTol >= 0 ? Number(args[iTol + 1]) || 0 : 0;
const iAte = args.indexOf("--ate-y");
const ateY = iAte >= 0 ? Number(args[iAte + 1]) || 0 : 0;
const pastas = args.filter(
  (a, i) => !a.startsWith("--") && (iTol < 0 || i !== iTol + 1) && (iAte < 0 || i !== iAte + 1)
);
const [antes, depois] = pastas;
if (!antes || !depois) {
  console.error("Uso: node scripts/seo/comparar-capturas.mjs <antes> <depois> [--tolerancia %]");
  process.exit(2);
}

const sharp = createRequire(import.meta.url)("sharp");
const ficheiros = readdirSync(antes).filter((f) => f.endsWith(".png") && !f.endsWith("-diff.png"));
let falhas = 0;

for (const f of ficheiros) {
  if (!existsSync(join(depois, f))) {
    console.log(`✗ ${f}: não existe em ${depois}`);
    falhas++;
    continue;
  }
  const a = await sharp(join(antes, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const b = await sharp(join(depois, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) {
    console.log(
      `✗ ${f}: tamanho diferente (${a.info.width}×${a.info.height} → ${b.info.width}×${b.info.height})`
    );
    falhas++;
    continue;
  }
  const linhas = ateY > 0 ? Math.min(ateY, a.info.height) : a.info.height;
  const total = a.info.width * linhas;
  const diff = Buffer.alloc(total * 4);
  let mudados = 0;
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const d =
      Math.abs(a.data[o] - b.data[o]) +
      Math.abs(a.data[o + 1] - b.data[o + 1]) +
      Math.abs(a.data[o + 2] - b.data[o + 2]);
    if (d > 0) {
      mudados++;
      diff[o] = 255; diff[o + 1] = 0; diff[o + 2] = 0; diff[o + 3] = 255;
    } else {
      diff[o] = b.data[o]; diff[o + 1] = b.data[o + 1]; diff[o + 2] = b.data[o + 2]; diff[o + 3] = 90;
    }
  }
  const pct = (mudados / total) * 100;
  const ok = pct <= tolerancia;
  console.log(`${ok ? "✓" : "✗"} ${f}: ${mudados} px diferentes (${pct.toFixed(4)} %)`);
  if (mudados > 0) {
    await sharp(diff, { raw: { width: a.info.width, height: linhas, channels: 4 } })
      .png()
      .toFile(join(depois, f.replace(/\.png$/, "-diff.png")));
  }
  if (!ok) falhas++;
}
if (falhas) {
  console.error(`\n✗ ${falhas} captura(s) com diferenças.`);
  process.exit(1);
}
console.log("\n✓ Sem diferenças visuais.");
