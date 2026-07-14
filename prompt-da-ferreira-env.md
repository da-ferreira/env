# Prompt para Claude Code — Construção do pacote `@da-ferreira/env`

Cole o conteúdo abaixo diretamente no Claude Code para iniciar o projeto.

---

## Contexto

Você vai construir do zero uma biblioteca npm chamada **`@da-ferreira/env`**, publicada com escopo no registro público do npm. O objetivo é oferecer acesso "mágico" a variáveis de ambiente em Node.js — similar ao helper `env()` do Laravel — através de uma API baseada em `Proxy`, permitindo `env.ALGUMA_VAR` ou `env['ALGUMA_VAR']` em vez de `process.env.ALGUMA_VAR`.

A biblioteca precisa ser **compatível universalmente** (ESM, CommonJS, TypeScript, JavaScript puro, Node antigo e moderno) e **extremamente segura**, já que qualquer aplicação que a use vai carregar segredos (chaves de API, credenciais de banco, tokens) através dela.

Trabalhe de forma incremental: mostre a estrutura de pastas proposta antes de escrever código, peça confirmação apenas se algo estiver genuinamente ambíguo, e ao final rode os testes para confirmar que tudo passa antes de considerar a tarefa concluída.

---

## 1. Identidade do pacote

- Nome: `@da-ferreira/env`
- Licença: MIT
- Zero dependências de runtime (ver seção de segurança — o parser do `.env` deve ser implementado internamente, não delegado a uma lib de terceiros)
- `engines` no `package.json` declarando honestamente a versão mínima de Node suportada (defina com base nas features usadas — evite qualquer sintaxe que exija Node muito recente no código publicado)

## 2. Compatibilidade exigida (não negociável)

A biblioteca precisa funcionar, sem nenhuma configuração extra do consumidor, nos quatro cenários abaixo:

```js
// 1. ESM padrão
import env from '@da-ferreira/env';

// 2. CommonJS (require) — deve retornar o objeto diretamente, 
//    sem exigir `.default`
const env = require('@da-ferreira/env');

// 3. TypeScript — com tipagem completa, autocomplete e strict mode
import env from '@da-ferreira/env';
const port: number = env.PORT;

// 4. Projeto com "type": "module" no package.json
import env from '@da-ferreira/env';
```

Requisitos técnicos para isso funcionar:

- **Build dual** (CJS + ESM) usando `tsup` (ou `unbuild`), gerando `dist/index.mjs`, `dist/index.cjs` e as declarações de tipo correspondentes (`.d.ts`, e se necessário `.d.mts`/`.d.cts` para tipagem correta por sistema de módulo).
- **`exports` map** no `package.json` com condições `import`, `require` e `types`, além de `main`/`module`/`types` como fallback para bundlers antigos que não leem `exports`.
- Verificar explicitamente (via teste automatizado) que `require('@da-ferreira/env')` retorna o proxy diretamente, e **não** `{ default: proxy }` — isso costuma quebrar silenciosamente dependendo de como o `tsup` interopera CJS/ESM.
- `sideEffects: true` no `package.json`, já que o carregamento do `.env` é um efeito colateral no import — sem isso, bundlers podem fazer tree-shaking incorreto e remover o carregamento.

## 3. API pública

### Acesso mágico (export default)

```ts
import env from '@da-ferreira/env';

env.DATABASE_URL   // string
env.PORT           // number (cast automático)
env.APP_DEBUG       // boolean (cast automático)
env['ALGUMA_VAR']   // idêntico a env.ALGUMA_VAR
```

Regras de cast automático (mesmo espírito do `Env::getOption()` do Laravel):

| Valor bruto no `.env` | Retorno |
|---|---|
| `true` / `(true)` | `boolean true` |
| `false` / `(false)` | `boolean false` |
| `null` / `(null)` | `undefined` |
| `empty` / `(empty)` | `''` |
| valor numérico puro | `number` |
| entre aspas simples/duplas | aspas removidas, string |
| qualquer outro | string, sem transformação |

### Métodos helpers (funções de apoio nomeadas)

```ts
env.get(key: string, defaultValue?: unknown): unknown
// retorna o valor com cast, ou o default se não existir. Nunca lança erro.

env.required(key: string): unknown
// retorna o valor com cast, ou lança erro descritivo (contendo só o nome
// da chave, nunca o valor) se a variável não existir ou estiver vazia.

env.has(key: string): boolean
// true se a variável existe e não é vazia.

env.getString(key: string, defaultValue?: string): string
env.getNumber(key: string, defaultValue?: number): number
env.getBoolean(key: string, defaultValue?: boolean): boolean
// getters explicitamente tipados, para quando o cast automático
// não é suficiente ou o consumidor quer forçar o tipo esperado.

env.reload(): void
// invalida o cache interno e força releitura do(s) arquivo(s) .env.
// Útil em testes.
```

### Comportamento de carregamento

- Procurar `.env` em `process.cwd()` por padrão.
- Suportar cascata opcional: `.env`, `.env.local`, `.env.[NODE_ENV]` — com precedência clara e documentada.
- **Variáveis já definidas no ambiente do processo sempre vencem** as do arquivo `.env` (mesma convenção do Laravel/dotenv/Node nativo) — nunca sobrescrever `process.env` já existente.
- Se o arquivo `.env` não existir, não deve lançar erro — apenas seguir sem carregar nada (comportamento configurável se quiser um modo estrito).
- Cache interno do resultado do parse, para não reler/reprocessar o arquivo a cada acesso de propriedade.

## 4. Requisitos de segurança (crítico)

Essa lib vai lidar com segredos. Trate os itens abaixo como requisitos obrigatórios, não sugestões:

- **Zero dependências de runtime.** Escreva o parser do `.env` internamente (é um formato simples — chave=valor, comentários com `#`, suporte a aspas). Isso elimina risco de supply-chain via dependências de terceiros comprometidas.
- **Nunca usar `eval` ou `new Function()`** em nenhuma parte do parsing ou do acesso.
- **Proteção contra prototype pollution:** o armazenamento interno das variáveis deve usar `Object.create(null)` (sem protótipo), e as traps do `Proxy` devem bloquear explicitamente chaves como `__proto__`, `constructor` e `prototype`.
- **Proxy somente leitura:** implementar a trap `set` para bloquear (lançar erro ou ser no-op) qualquer tentativa de escrever em `env.ALGO = X` através da lib — evita mutação acidental e inconsistência com o `process.env` real.
- **Erros nunca vazam valores.** Mensagens de erro (ex: do `required()`) devem conter apenas o **nome da chave**, nunca o valor da variável — para não vazar segredos em logs, stack traces ou ferramentas de monitoramento de erro (Sentry, etc).
- **Nenhum `console.log`/output de debug** imprimindo valores de variáveis em nenhum caminho de código, nem em modo de desenvolvimento.
- **Validação de path:** se a lib permitir customizar o caminho do arquivo `.env` (ex: `env.reload('/caminho/custom.env')`), validar/normalizar esse caminho para não permitir path traversal inesperado.
- **Publicação com proveniência:** documentar no README o uso de `npm publish --provenance --access public` (transparência de supply chain / SLSA) e recomendar 2FA obrigatório na conta npm para publish.
- **`files` no `package.json`** (ou `.npmignore`) restringindo o pacote publicado só ao `dist/`, `README.md` e `LICENSE` — nunca publicar código-fonte `.ts`, testes, ou o próprio `.env` de desenvolvimento do repositório.
- **Auditoria de dependências de desenvolvimento** — mesmo sendo zero-dependency em runtime, rodar `npm audit` no CI para as devDependencies (build tools, test runner).

## 5. Testes

Usar `vitest` (ou `jest`, se preferir manter consistência com outros projetos seus). Cobertura mínima:

- Cast automático de cada tipo (`true`/`false`/`null`/`empty`/número/string entre aspas).
- `required()` lançando erro quando a variável não existe — e o erro **não** contém nenhum valor sensível.
- `has()` retornando `false` corretamente para variável ausente ou vazia.
- `get()` retornando o `defaultValue` quando a chave não existe.
- Precedência: variável já setada em `process.env` vence o valor do arquivo `.env`.
- Bloqueio de prototype pollution (`env.__proto__`, `env.constructor` não expõem nada perigoso).
- Trap `set` bloqueando escrita via `env.X = 'y'`.
- `require()` retorna o proxy diretamente (teste específico de interop CJS).
- `reload()` de fato reprocessa o arquivo após uma mudança.

## 6. CI/CD

- GitHub Actions com matriz de versões de Node cobrindo desde a mínima declarada em `engines` até a LTS mais recente, garantindo compatibilidade real e não apenas alegada.
- Rodar `npm audit`, lint e testes em cada PR.
- Workflow de publish automatizado via tag/release, usando `--provenance`.

## 7. Documentação (README)

Deve incluir, no mínimo:

- Instalação (`npm install @da-ferreira/env`).
- Exemplo de uso nos 4 cenários da seção 2 (ESM, CJS, TS, `"type": "module"`).
- Tabela de cast automático (seção 3).
- Referência de todos os métodos helpers com assinatura e exemplo.
- Seção de segurança explicando as garantias da lib (zero deps, proxy read-only, erros sem vazamento de valor).
- Convenção de precedência `.env` vs `process.env` já existente.

---

## Entregável final esperado

1. Estrutura de pastas do projeto.
2. `package.json` completo, pronto para `npm publish`.
3. Código-fonte TypeScript (`src/`) implementando parser + Proxy + helpers.
4. Suíte de testes cobrindo a seção 5.
5. `README.md` conforme seção 7.
6. Workflow de CI (`.github/workflows/`).
7. Confirmação de que os testes passam localmente antes de finalizar.
