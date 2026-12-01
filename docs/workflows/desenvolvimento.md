# Fluxo de desenvolvimento

Este documento descreve como trabalhar no código do Fibrosync no dia a dia: rodar o projeto, criar e editar páginas, adicionar rotas e dependências e validar antes do Pull Request. O fluxo de branches, commits e PRs está no [Git Workflow](git.flow.md), e a instalação do ambiente em [Configuração do ambiente](../development/setup.md).

## 1. Visão geral

O Fibrosync é um site em HTML, CSS e JavaScript puro, servido por um servidor **Node.js + Express**. As dependências são gerenciadas com **pnpm** ([ADR 0002](../decisions/0002-pnpm-como-gerenciador-de-pacotes.md)).

```text
git checkout -b FIB-XXX-tipo/descricao   (Git Workflow)
  ↓
pnpm install                              (só se o package.json mudou)
  ↓
pnpm dev                                  (servidor em http://localhost:3000)
  ↓
editar public/views/... ou src/...
  ↓
validar no navegador
  ↓
pnpm test                                 (smoke test, o mesmo do CI)
  ↓
commit + Pull Request                     (Git Workflow)
  ↓
check do CI verde no PR
```

## 2. Rodando o projeto

```bash
pnpm install   # após clonar ou quando o package.json / pnpm-lock.yaml mudar
pnpm dev       # servidor com recarga automática ao salvar arquivos em src/
```

Alterações em `public/` (HTML, CSS, JS das páginas) não precisam reiniciar o servidor: basta recarregar a página no navegador. Alterações em `src/` reiniciam o servidor automaticamente com `pnpm dev`.

## 3. Estrutura

```text
public/                          # tudo que o navegador recebe
├── assets/                      # recursos compartilhados entre páginas
│   ├── css/                     # tokens, base e componentes do design system
│   ├── js/                      # tema, movimento e componentes
│   ├── icones/                  # ícones em SVG
│   └── marca/                   # símbolo, nome e favicon
└── views/                       # uma pasta por página
    ├── <pagina>/
    │   ├── index.html
    │   ├── style.css
    │   └── script.js            # opcional
    └── 404/                     # página de erro (ver seção 6)

src/                             # servidor
├── server.js                    # inicia o servidor (porta)
├── app.js                       # configura o Express: assets, rotas, 404, erros
├── config/                      # variáveis de ambiente e caminhos
├── routes/
│   ├── index.js                 # junta todos os routers (API antes das páginas)
│   ├── pages.routes.js          # serve as páginas de public/views
│   └── *.routes.js              # uma rota de /api por assunto
├── controllers/                 # lê a requisição e monta a resposta
├── services/                    # regras de negócio
├── repositories/                # único lugar que lê e grava os dados
├── middlewares/                 # sessão, 404 e tratamento de erros
└── mocks/                       # dados mockados (ver src/mocks/estrutura.txt)

tests/
├── smoke.test.js                # smoke test das páginas
├── *.test.js                    # testes da API, um por assunto
└── apoio/                       # ajudantes dos testes (entrar com sessão)

.github/workflows/
└── ci.yml                       # CI: roda em todo PR para a main
```

### Como o servidor responde

| Requisição | Resposta |
|---|---|
| `/` | A landing (`public/views/landing/`, com os arquivos dela servidos na raiz) |
| `/<pagina>/` | `public/views/<pagina>/index.html`; as telas do app (`inicio`, `registro`, `historico`, `padroes`, `perfil`, `configuracoes`) só com sessão, senão vão para `/entrar/?volta=…` |
| Endereços antigos (`/dashboard/`, `/cadastro/`…) | Redirecionam com `301` para os novos ([`pages.routes.js`](../../src/routes/pages.routes.js)) |
| `/sair/` | Encerra a sessão e vai para `/entrar/` |
| `/<pagina>/style.css`, `/<pagina>/script.js` | Arquivos da pasta da página |
| `/assets/...` | `public/assets/...` |
| `/404/` acessada diretamente | Página de erro com status `404` |
| Qualquer outra URL | Página de erro com status `404` (ou JSON, para chamadas de API) |

## 4. Criando uma página

1. Crie a pasta em `public/views/` com nome em português, minúsculas e separado por `-`, como nas branches: `public/views/recuperar-senha/`.
2. Adicione `index.html` e `style.css` (e `script.js`, se precisar).
3. Pronto: a página já está disponível em `http://localhost:3000/recuperar-senha/`. Não é preciso registrar rota no servidor, e ela também entra no smoke test sozinha.
4. Adicione o responsável pela pasta no [`CODEOWNERS`](../../.github/CODEOWNERS).

Modelo mínimo:

```html
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Recuperar senha | Fibrosync</title>
    <script src="../../assets/js/tema.js"></script>
    <link rel="stylesheet" href="../../assets/css/fibrosync-tokens.css">
    <link rel="stylesheet" href="../../assets/css/base.css">
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <span class="marca-nome" role="img" aria-label="Fibrosync"></span>
    <a href="../entrar/index.html">Voltar para Entrar</a>
    <script src="script.js"></script>
</body>
</html>
```

## 5. Caminhos nas páginas

Todos os caminhos dentro das páginas (`href`, `src` e `window.location`) são **relativos à pasta da página**, como se o arquivo fosse aberto direto do disco.

| De `public/views/<pagina>/index.html` para | Use |
|---|---|
| CSS/JS da própria página | `style.css`, `script.js` |
| Outra página | `../criar-conta/index.html` |
| CSS, JS e ícones compartilhados | `../../assets/css/base.css`, `../../assets/icones/inicio.svg` |

Assim os caminhos funcionam tanto pelo servidor (`/criar-conta/`) quanto abrindo o arquivo pelo Live Server ou direto no navegador.

Evite:

```html
<link rel="stylesheet" href="/public/views/criar-conta/style.css">
<script src="/public/assets/js/tema.js"></script>
```

Prefira:

```html
<link rel="stylesheet" href="style.css">
<script src="../../assets/js/tema.js"></script>
```

Em `script.js`, o caminho de `window.location.href` é relativo à **página** que carregou o script, não ao arquivo `.js`. Como o script fica na mesma pasta da página, as regras da tabela acima valem igualmente:

```js
window.location.href = "../inicio/index.html";
```

## 6. Página de erro (404)

A pasta `public/views/404/` contém a página mostrada quando uma URL não existe. Ela tem duas diferenças em relação às outras páginas:

- **Usa `<base href="/">`.** A página pode aparecer em qualquer URL (ex.: `/a/b/c`), então os caminhos relativos dela partem sempre da raiz do site: `assets/css/fibrosync-tokens.css`, `404/style.css` e `./` (a landing).
- **Não é uma página navegável.** Acessar `/404/` diretamente responde com status `404`, e não `200`. Isso é feito em [`pages.routes.js`](../../src/routes/pages.routes.js). Não crie links para ela.

## 7. Adicionando rotas de API

As rotas de API seguem a estrutura em camadas abaixo (as rotas que já existem estão em [Arquitetura](../architecture/overview.md#fluxo-de-dados)):

```text
src/
├── routes/        # pacientes.routes.js  → define URLs e chama o controller
├── controllers/   # pacientes.controller.js → lê a requisição e monta a resposta
├── services/      # pacientes.service.js → regras de negócio
└── repositories/  # pacientes.repository.js → acesso aos dados
```

Registre o novo router em [`src/routes/index.js`](../../src/routes/index.js), **antes** das páginas e sob o prefixo `/api`:

```js
router.use('/api/pacientes', require('./pacientes.routes'));                        // aberta
router.use('/api/registros', exigirSessaoNaApi, require('./registros.routes'));     // só com login
router.use(pagesRoutes);
```

Rotas que dependem do paciente passam pelo `exigirSessaoNaApi` ([`sessao.middleware.js`](../../src/middlewares/sessao.middleware.js)): sem sessão respondem `401`, e com sessão o controller usa `req.pacienteId`, nunca um id vindo da requisição. Crie também um `tests/<assunto>.test.js` para a rota nova.

Rotas de API inexistentes respondem `404` em JSON (`{ "error": "Recurso não encontrado" }`). Ver [API](../api/overview.md).

## 8. Variáveis de ambiente

Novas variáveis devem ser:

1. lidas somente em [`src/config/env.js`](../../src/config/env.js), com valor padrão quando fizer sentido;
2. adicionadas ao `.env.example` com um valor seguro (nunca um segredo real);
3. documentadas na tabela de [Configuração do ambiente](../development/setup.md#variáveis-de-ambiente).

O arquivo `.env` não é versionado.

## 9. Dependências

Use sempre o pnpm:

```bash
pnpm add <pacote>       # dependência da aplicação
pnpm add -D <pacote>    # dependência de desenvolvimento
pnpm remove <pacote>
```

Commite o `package.json` e o `pnpm-lock.yaml` juntos, no mesmo commit, com o tipo `chore`:

```text
FIB-XXX chore: adicionar <pacote>
```

Não commite `package-lock.json` nem `yarn.lock` (eles já estão no `.gitignore`).

## 10. Validação antes do Pull Request

Rode os testes, os mesmos que o CI roda em cada PR:

```bash
pnpm test
```

O smoke test confere automaticamente que cada página de `public/views` abre (as do app, com sessão), que seus CSS, scripts e imagens carregam, que nenhum caminho começa com `/public/` e que a página 404 funciona. Os testes da API conferem as rotas de `/api`. Se um teste falhar, a mensagem mostra qual arquivo e qual página.

Os testes não veem a tela. Para mudanças de interface, valide também manualmente ([Estratégia de testes](../testing/strategy.md)):

- [ ] `pnpm dev` sobe sem erros no terminal;
- [ ] as páginas alteradas abrem pelo servidor (`http://localhost:3000/<pagina>/`);
- [ ] CSS, imagens e scripts carregam (aba **Network** do DevTools sem respostas `404`);
- [ ] links e redirecionamentos levam para as páginas certas;
- [ ] o console do navegador não mostra erros;
- [ ] nenhum caminho começa com `/public/`.

Registre essas verificações na seção **Como testar** do Pull Request. Depois do `push`, confira se o check **CI / Instala e testa** ficou verde no PR ([Git Workflow](git.flow.md#ci)).
