<!-- esqueleto de arquivo, ainda tem que definir com o a prof como será a entrega de dados -->
# API

// A definir

## Contrato

| Recurso | Referência | Status |
|---|---|---|
| Especificação da API | A definir | Pendente |
| Rotas atuais | [Arquitetura › Rotas da API](../architecture/overview.md#fluxo-de-dados) | Implementadas sobre os mocks |

## Ambientes

| Ambiente | Finalidade | URL |
|---|---|---|
| Desenvolvimento | Execução local (`pnpm dev`) | `http://localhost:3000` |
| Homologação | A definir | A definir |
| Produção | A definir | A definir |

## Autenticação

<!-- Referenciar a documentação funcional ou técnica correspondente. -->

Sessão por cookie `HttpOnly` (`fibrosync_sessao`), aberta ao entrar, criar a conta ou salvar uma senha nova. `/api/pacientes` e `/api/clima` são abertas; `/api/conta`, `/api/registros`, `/api/inicio`, `/api/historico` e `/api/padroes` respondem `401` sem sessão. Detalhes e limites em [Arquitetura](../architecture/overview.md#fluxo-de-dados).

## Tratamento de erros

<!-- Registrar o formato dos erros e o comportamento esperado da aplicação. -->

O servidor já diferencia navegador e chamadas de API pelo cabeçalho `Accept`:

| Situação | Navegador (`Accept: text/html`) | API (`Accept: application/json`) |
|---|---|---|
| Rota do app sem sessão | Redireciona para `/entrar/?volta=…` | Status `401` |
| Rota inexistente | Página 404 (`public/views/404`), status `404` | `{ "error": "Recurso não encontrado" }`, status `404` |
| Erro inesperado | Texto do erro, status `500` | Texto do erro, status `500` |

Em `NODE_ENV=production`, erros `5xx` respondem apenas `Erro interno do servidor`, sem expor detalhes. As rotas de API ficam sob o prefixo `/api` ([Fluxo de desenvolvimento](../workflows/desenvolvimento.md#7-adicionando-rotas-de-api)).

<!-- Quando a API existir: padronizar o corpo de erro 500 em JSON e registrar códigos de erro de negócio. -->

## Compatibilidade

<!-- Registrar a estratégia de versionamento e compatibilidade da API. -->
