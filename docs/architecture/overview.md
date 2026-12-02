<!-- esqueleto de arquivo, ainda tem que definir com o a prof como será a entrega de dados -->
# Arquitetura

O Fibrosync é um site em HTML, CSS e JavaScript puro servido por um servidor Node.js com Express. As páginas buscam e gravam dados por uma API JSON no mesmo servidor. Por enquanto, a persistência são arquivos JSON em `src/mocks/` (ver [Fluxo de dados](#fluxo-de-dados)).

## Fontes relacionadas

- [Projeto FIB no Jira](https://aluno-team-zylgcwkh.atlassian.net/jira/software/projects/FIB/summary)
- [Espaço do Fibrosync no Confluence](https://aluno-team-zylgcwkh.atlassian.net/wiki/spaces/F/overview)
- [Decisões de arquitetura](../decisions/overview.md)
- [Fluxo de desenvolvimento](../workflows/desenvolvimento.md)

## Contexto do sistema

<!-- Descrever os usuários, sistemas externos e responsabilidades do Fibrosync. -->

| Ator | Papel |
|---|---|
| Paciente | Usuário final: cria a conta, entra e acompanha a própria condição |
| Médico | A definir |
| Sistemas externos | Clima e envio de e-mail, ainda simulados (ver [Integrações externas](#integrações-externas)) |

## Visão geral

```mermaid
flowchart LR
    nav["Navegador"] --> app["Express<br/>src/app.js"]
    app --> assets["/assets/<br/>public/assets"]
    app --> rotas["Rotas<br/>src/routes"]
    rotas --> api["/api/...<br/>src/controllers"]
    api --> servicos["Regras<br/>src/services"]
    servicos --> repos["Dados<br/>src/repositories"]
    repos --> mocks[("JSON<br/>src/mocks")]
    rotas --> paginas["Páginas<br/>public/views"]
    rotas --> nf["404<br/>public/views/404"]
```

Ordem em que o servidor tenta atender uma requisição:

1. `/assets/...` → arquivos compartilhados em `public/assets`;
2. rotas de API (`/api/...`);
3. páginas: `/` entrega a landing, `/<pagina>/` entrega `public/views/<pagina>/` (as telas do app só com sessão; os endereços antigos redirecionam com `301`);
4. nada encontrado → página 404 (HTML) ou erro JSON (API);
5. qualquer exceção → tratador de erros, que responde `500`.

## Componentes

| Componente | Responsabilidade | Dependências |
|---|---|---|
| `public/views/<pagina>/` | Uma tela: `index.html`, `style.css` e `script.js` | `public/assets` |
| `public/assets/` | Design system compartilhado: tokens, base, componentes, ícones e marca ([Design](../design/overview.md)) | — |
| `src/server.js` | Inicia o servidor na porta configurada | `app.js`, `config/env.js` |
| `src/app.js` | Configura o Express: assets, rotas, 404 e erros | Express |
| `src/routes/index.js` | Junta os routers (API e páginas) | `pages.routes.js` |
| `src/routes/pages.routes.js` | Serve as pastas de `public/views` como páginas | `config/paths.js` |
| `src/middlewares/` | Sessão por cookie, resposta 404 e tratamento de erros | `config/`, `services/` |
| `src/controllers/`, `src/services/`, `src/repositories/` | A API, em três camadas (abaixo) | `src/mocks/` |
| `src/config/` | Variáveis de ambiente e caminhos das pastas | — |

A API tem três camadas: `controllers/` lê a requisição e monta a resposta, `services/` guarda as regras e `repositories/` é o único lugar que lê e grava os dados (ver [Fluxo de desenvolvimento](../workflows/desenvolvimento.md#7-adicionando-rotas-de-api)).

## Fluxo de dados

Nas telas do app, o servidor já põe no HTML as respostas das buscas que a página faz ao abrir ([`dados-iniciais.service.js`](../../src/services/dados-iniciais.service.js)), e o `sessao.js` da página responde essas buscas na hora: a tela nasce cheia. As outras buscas (trocar o período, salvar) usam `fetch` numa rota de `/api/`. O servidor responde em JSON. As regras ficam no servidor, nos `services`: os 7 dias para editar, os achados de Padrões, o clima do dia e a validação dos dados.

```mermaid
sequenceDiagram
    participant P as Página (public/views)
    participant C as Controller
    participant S as Service
    participant R as Repository
    participant J as src/mocks/*.json
    P->>C: fetch /api/... (JSON)
    C->>S: dados validados da requisição
    S->>R: buscar ou salvar
    R->>J: lê ao subir o servidor, grava a cada mudança
    S-->>C: resultado ou erro
    C-->>P: JSON com status (200, 201, 204, 400, 403, 404, 409)
```

**Onde ficam os dados**

| Dado | Onde | Observação |
|---|---|---|
| Pacientes (conta, perfil, preferências de lembrete e clima) | `src/mocks/pacientes.json` | A senha nunca sai do servidor |
| Registros do dia | `src/mocks/registros.json` | Um por dia; o formato está em `src/mocks/estrutura.txt` |
| Clima das cidades | `src/mocks/clima.json` e `clima-cidades.json` | Só leitura |
| Tema, reduzir movimento, rascunho do registro, 👍/👎 dos achados, sugestão da vez no Início, cópia do lembrete | `localStorage` do navegador | Vale só para o aparelho; a tela funciona sem ele |

Os arquivos JSON são lidos uma vez, quando o servidor sobe, e gravados de volta a cada mudança. Os testes usam cópias temporárias (`PACIENTES_ARQUIVO` e `REGISTROS_ARQUIVO`). Para trocar por um banco de dados, só os `repositories` mudam.

**Rotas da API**

| Rota | Usada por | O que faz |
|---|---|---|
| `POST /api/pacientes` | Cadastro | Cria a conta (409 se o e-mail já existe) |
| `POST /api/pacientes/login` | Entrar | Confere e-mail e senha |
| `POST /api/pacientes/senha/link` · `GET /api/pacientes/senha/:token` · `POST /api/pacientes/senha` | Trocar senha | Senha nova por link |
| `POST /api/pacientes/email/confirmar` · `POST /api/conta/email/link` | Início | Confirmar o e-mail e reenviar o link |
| `GET` · `PATCH` · `DELETE /api/conta` | Perfil, Configurações | Ler e editar o perfil; apagar a conta e os registros |
| `POST /api/conta/sair` | — | Encerrar a sessão (as telas usam o link `/sair/`) |
| `POST /api/conta/senha` | Perfil | Trocar a senha informando a atual |
| `GET` · `PATCH /api/conta/preferencias` | Configurações | Lembrete e clima |
| `DELETE /api/conta/registros` | Configurações | Apagar todos os registros (a conta fica) |
| `GET /api/registros?de&ate` · `GET /api/registros/:data` · `POST /api/registros` | Registro do dia | Ler e salvar o registro do dia |
| `GET /api/inicio` | Início | Hoje, a semana, um achado, onde mais doeu e as anotações |
| `GET /api/historico` | Histórico, Perfil, Configurações | Todos os registros até hoje |
| `GET /api/padroes?periodo` | Padrões | Achados, números do período e do anterior, gráfico e onde mais doeu |
| `GET /api/clima/cidades` | Configurações | Sugestões de cidade para o clima |
| `GET /api/clima` · `GET /api/clima/automatica` | Nenhuma tela no momento | Clima atual e clima da cidade "automática" (sobraram do check-in antigo) |

**Limites atuais**

- **Sessão só em memória.** Entrar, criar a conta ou salvar uma senha nova abre uma sessão: um token aleatório num cookie `HttpOnly` (`fibrosync_sessao`), e o paciente fica guardado no servidor ([`sessoes.service.js`](../../src/services/sessoes.service.js)). As rotas de `/api/conta`, registros, Início, Histórico e Padrões usam o paciente da sessão e respondem `401` sem ela; as telas do app mandam para `/entrar/?volta=…`. Um segundo cookie, legível (`fibrosync_paciente`), leva só o id para a página nomear o que guarda no navegador; ele não dá acesso a nada. As sessões duram 30 dias sem uso, mas reiniciar o servidor desloga todo mundo.
- **Sem e-mail.** Os links de senha nova e de confirmar o e-mail são escritos no terminal do servidor e ficam só na memória: reiniciar o servidor invalida os links.
- **Clima simulado.** O clima vem dos mocks, e só as cidades da lista têm clima.
- **Lembrete só com o app aberto.** É uma notificação do navegador, sem servidor de push.

## Integrações externas

| Integração | Finalidade | Referência |
|---|---|---|
| Google Fonts | Fontes Outfit e Urbanist | Carregadas diretamente pelas páginas |
| Clima | Clima do dia no registro (com o clima ligado) | Simulado em `src/mocks/clima*.json` ([`clima.repository.js`](../../src/repositories/clima.repository.js)) |
| E-mail | Links de senha nova e de confirmar o e-mail | Simulado: o link sai no terminal do servidor |
| Notificações do navegador | Lembrete diário | [`lembrete.js`](../../public/assets/js/lembrete.js), só com o app aberto |

## Restrições e requisitos arquiteturais

- Front-end em HTML, CSS e JavaScript puro, sem framework nem etapa de build.
- Caminhos nas páginas sempre relativos à pasta da página, para funcionar pelo servidor e abrindo o arquivo direto.
- Dependências gerenciadas com pnpm ([ADR 0002](../decisions/0002-pnpm-como-gerenciador-de-pacotes.md)).
- Node.js 22.9 ou superior.

## Decisões relacionadas

As decisões e suas ligações com Jira, Confluence, Figma e Pull Requests estão no [mapa de ADRs](../decisions/overview.md).
