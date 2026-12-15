# Site evaplace.pt — instruções para o Claude

Lê isto antes de mexer em qualquer coisa. Responde e escreve em português de Portugal.

## O que é

- Site público da Evaplace (casas em aço leve/LSF e madeira): **https://www.evaplace.pt**
- Next.js (App Router) com `output: "export"` — o build gera HTML estático em `out/`.
- Artigos do blog, casas e alguns textos vêm do **Sanity** (projeto `onxd36ek`, dataset `production`).
  Os artigos escrevem-se no backoffice do site (`/backoffice/`), não no código.
- Os textos de algumas páginas são descarregados antes do build (`prebuild` → `scripts/fetch-copy.mjs`).

## Comandos

```bash
npm install --legacy-peer-deps
npm run dev        # http://localhost:3000
npm run build      # gera out/ (corre o prebuild antes)
npm run serve      # serve out/ em http://localhost:3001
npm test
```

O PC onde isto corre pode ter pouca memória: corre **um** build de cada vez e não deixes dois `next dev` abertos.

## Como se trabalha (obrigatório)

1. **Nunca** faças push direto para `master`. Cria um ramo (`git checkout -b <tema-curto>`),
   faz commits pequenos e abre um **pull request** para `master`. O dono revê e aprova.
2. Antes de abrir o PR: `npm run build` tem de passar e tens de ver a página alterada
   no browser (telemóvel 375 px **e** desktop).
3. Commits e textos em português, a dizer o que muda para quem visita o site.
4. Mudanças pequenas e focadas no que foi pedido. Se vires outra coisa a melhorar, propõe — não faças.

## Publicar (deploy)

- O deploy **não** é automático ao fazer merge. É o workflow do GitHub **"Deploy to Server"**
  (`.github/workflows/deploy.yml`), lançado à mão ou pelo botão **Publicar** do backoffice.
  Faz build e envia `out/` por FTP para o servidor (keymachine).
- Só o dono decide quando se publica. Não lances o workflow sem ordem dele.
- O build ID é o commit (`next.config.ts`): o primeiro deploy depois de uma mudança de código
  envia o site todo (~10 min); publicar só um artigo demora ~1–2 min.

## Coisas que NÃO se fazem

- **Não enviar o formulário de contacto a sério.** O formulário (`app/components/LeadForm.tsx`)
  manda os dados para um webhook do Make que cria leads reais no CRM (Pipedrive).
  Para testar, bloqueia o pedido ou testa só até ao último passo.
- Não apagar nem renomear páginas existentes sem ordem: mudar URLs estraga o Google e anúncios.
- Não pôr passwords, tokens ou chaves no código nem nos commits — este repositório é **público**.
- Não mexer em `.github/workflows/`, `public/api/*.php` nem nos segredos do GitHub sem ordem do dono.
- Não mexer no Sanity (apagar/alterar artigos) a partir de scripts.
- Não mudar o DNS nem o servidor.

## Onde estão as coisas

| O quê | Onde |
|---|---|
| Página inicial | `app/page.tsx` |
| Componentes (cabeçalho, rodapé, formulários…) | `app/components/` |
| Artigos do blog (template) | `app/[slug]/`, `app/blog/` |
| Landing da campanha Evaplace × Esquadro | `app/campanha-projeto/` |
| Backoffice (artigos, casas, textos, Publicar) | `app/backoffice/` |
| Login e acesso ao Sanity do backoffice (servidor, PHP) | `public/api/backoffice.php` — segredos `.sanity_write_token` e `.backoffice_password` ficam no servidor, nunca no código |
| Atribuição de campanhas (UTM) | `app/lib/attribution.ts` |
| Configuração do Sanity | `sanity.config.ts`, `sanity/` |
| Como publicar (para pessoas) | `README-PUBLICAR.md` |

## Marca

- Cores e tipos de letra: segue o que já existe nos `.module.css` vizinhos; não inventes paleta nova.
- Textos: concretos, sem slogans vagos, tratamento formal ("o seu projeto"), PT-PT.
