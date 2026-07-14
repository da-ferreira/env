# O que falta para publicar o `@da-ferreira/env`

> Estado em 2026-07-13: código, testes (61 ✅), lint, typecheck, smoke e tarball
> validados localmente. Falta apenas a infraestrutura externa (GitHub + npm).
> Este arquivo não vai para o pacote publicado (`files` só inclui `dist/`).

## 1. GitHub

- [ ] `git init` + primeiro commit (o `.gitignore` já está pronto)
- [ ] Criar o repositório **github.com/da-ferreira/env** e fazer o push
  - ⚠️ Se o slug for outro, ajustar `repository`, `bugs` e `homepage` no
    `package.json` — **o provenance falha se o `repository` não bater com o
    repo real que roda o workflow**
- [ ] Conferir se os workflows aparecem em Actions após o push
  (`ci.yml` roda em push/PR na `main`; `publish.yml` roda em release)

## 2. npm

- [ ] Garantir acesso ao escopo `@da-ferreira` (usuário npm com esse nome ou
  organização criada em npmjs.com — sem isso o publish falha com 403)
- [ ] Habilitar **2FA** na conta npm (mínimo "auth-and-writes")
- [ ] Criar um **granular access token** com permissão de publish restrita a
  este pacote/escopo
- [ ] Salvar o token como secret **`NPM_TOKEN`** no repositório GitHub
  (Settings → Secrets and variables → Actions)

## 3. Publicar

- [ ] Criar uma release no GitHub com a tag `v0.1.0` — o `publish.yml` roda
  audit + lint + typecheck + testes + smoke e publica com
  `npm publish --provenance --access public`
- [ ] Nota: `publishConfig.provenance: true` faz o publish **local** falhar de
  propósito (sem OIDC) — publicar sempre via CI. Se um dia precisar publicar
  da máquina, remova essa chave temporariamente.

## 4. Pós-publicação

- [ ] Conferir a página do pacote no npm (badge de provenance visível)
- [ ] Teste rápido de fumaça: `npm install @da-ferreira/env` num projeto vazio
  e conferir `require('@da-ferreira/env').get` e o import ESM

## Lembretes de manutenção

- **Não adicionar named exports em `src/index.ts`** — o `require()` retornar o
  proxy diretamente depende de existir só o default export (cjsInterop do
  tsup). O teste `test/interop.test.ts` quebra se isso regredir.
- **TypeScript preso na série 5.x** (`^5.9.3`): o TS 6 quebra o build de
  declarações do tsup (depreciação de `baseUrl` → erro TS5101).
- `npm audit` acusa 1 advisory **low** no esbuild (transitivo, só afeta o dev
  server do esbuild no Windows). Sem fix nos ranges do tsup/vite; o CI usa
  `--audit-level=high` e não bloqueia. Reavaliar quando tsup/vite atualizarem.
