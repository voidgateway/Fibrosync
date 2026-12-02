# Estratégia de testes

Este documento descreve a estratégia de testes adotadas no projeto

## Níveis de teste

| Nível | Objetivo | Ferramenta | Status |
|---|---|---|---|
| Smoke | Servidor sobe; páginas, arquivos e 404 respondem; caminhos relativos | `node:test` (nativo do Node.js) | Implementado em `tests/smoke.test.js` |
| Unitário | Validar unidades isoladas | A definir | Planejado |
| Integração (API) | Rotas de `/api` de ponta a ponta no servidor: sessão, validação, regras dos `services` e gravação nos mocks | `node:test` (nativo do Node.js) | Implementado em `tests/*.test.js` (clima, conta, histórico, início, pacientes, padrões, registros) |
| Ponta a ponta | Validar fluxos principais do usuário | A definir | Planejado |

## Critérios por alteração

| Tipo de alteração | Validação esperada |
|---|---|
| Regra de negócio | Testes unitários e de integração aplicáveis |
| Integração externa | Cenários de sucesso, erro e indisponibilidade |
| Interface | Estados, responsividade e acessibilidade |
| Correção de bug | Teste que reproduza a falha corrigida |

## Execução

```bash
pnpm test   # smoke test e testes da API (tests/*.test.js)
```

`pnpm test` roda `node --test`, que encontra sozinho os arquivos `*.test.js` do projeto. Testes novos com esse sufixo entram no mesmo comando e no CI sem configuração extra.

Os testes da API nunca mexem nos mocks de verdade: antes de carregar o app, apontam `PACIENTES_ARQUIVO` e `REGISTROS_ARQUIVO` para cópias temporárias. Para entrar com sessão, use os ajudantes de [`tests/apoio/sessao.js`](../../tests/apoio/sessao.js).

## Integração contínua

O smoke test e os testes da API já rodam no CI com GitHub Actions em todo Pull Request para a `main` ([ADR 0003](../decisions/0003-ci-com-github-actions.md)). Os testes unitários e de ponta a ponta entrarão no mesmo workflow quando _(se)_ as ferramentas forem escolhidas. O `src/app.js` exporta o app sem abrir porta, o que permite testá-lo diretamente, como o smoke test já faz.

Nenhum desses testes verifica aparência, responsividade nem o comportamento das telas no navegador. Para mudanças de interface, a validação continua manual: ver [Fluxo de desenvolvimento](../workflows/desenvolvimento.md#10-validação-antes-do-pull-request).
