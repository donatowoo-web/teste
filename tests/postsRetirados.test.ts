import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { POSTS_RETIRADOS, SLUGS_POSTS_RETIRADOS } from "../app/lib/postsRetirados.ts";

const htaccess = readFileSync(new URL("../public/.htaccess", import.meta.url), "utf8");

test("cada artigo retirado tem um 301 em public/.htaccess para o artigo que ficou", () => {
  for (const [saiu, ficou] of Object.entries(POSTS_RETIRADOS)) {
    const regra = `RewriteRule ^${saiu}/?$ https://www.evaplace.pt/${ficou}/ [R=301,L]`;
    assert.ok(htaccess.includes(regra), `falta o 301 de ${saiu} para ${ficou}`);
  }
});

test("o artigo que ficou nunca está, ele próprio, retirado (sem cadeias nem ciclos de 301)", () => {
  for (const ficou of Object.values(POSTS_RETIRADOS)) {
    assert.ok(!SLUGS_POSTS_RETIRADOS.includes(ficou), `${ficou} está na lista de retirados`);
  }
});

test("nenhuma regra 301 do .htaccess aponta para um artigo retirado (um só salto)", () => {
  for (const saiu of SLUGS_POSTS_RETIRADOS) {
    assert.ok(!htaccess.includes(`https://www.evaplace.pt/${saiu}/ [R=301`), `há um 301 que ainda vai dar a ${saiu}`);
  }
});
