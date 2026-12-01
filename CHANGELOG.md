# Changelog

Todas as alterações relevantes do Fibrosync serão registradas neste arquivo.

O formato é baseado no [Keep a Changelog](https://keepachangelog.com/en/2.0.0/) e o projeto adota o [Versionamento Semântico](https://semver.org/).

## [Não publicado]

### Adicionado

- Estrutura inicial de governança e documentação do projeto.
- Landing page, tela de cadastro (1 e 2) e tela de login.
- Base de roteamento e html da tela de cadastro de paciente.
- Servidor Node.js com Express servindo as páginas de `public/views` ([FIB-74](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-74)).
- Página de erro 404 para endereços inexistentes ([FIB-74](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-74)).
- CI com GitHub Actions: cada Pull Request instala as dependências e roda um smoke test das páginas ([FIB-74](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-74)).

- Confirmação de login: carregamento durante a validação, modal de sucesso com opção de salvar o e-mail no dispositivo e redirecionamento para a próxima tela ([FIB-64](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-64), [#22](https://github.com/voidgateway/Fibrosync/pull/22)).
- Dashboard com dados servidos por uma API sobre os mocks ([FIB-70](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-70), [#23](https://github.com/voidgateway/Fibrosync/pull/23)).
- Tela de trocar a senha ([FIB-66](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-66), [#24](https://github.com/voidgateway/Fibrosync/pull/24)).
- Tela de configurações ([FIB-89](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-89), [#25](https://github.com/voidgateway/Fibrosync/pull/25)).
- Registro diário, com o clima do dia ([FIB-68](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-68), [#26](https://github.com/voidgateway/Fibrosync/pull/26)).
- Tela de perfil ([FIB-72](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-72), [#27](https://github.com/voidgateway/Fibrosync/pull/27)).
- Política de privacidade ([FIB-75](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-75), [#30](https://github.com/voidgateway/Fibrosync/pull/30)).
- Tela de calendário ([FIB-88](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-88), [#31](https://github.com/voidgateway/Fibrosync/pull/31)).
- Início e Padrões: achados sobre o que andou junto com a dor, números do período e onde mais doeu ([FIB-95](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-95), [FIB-97](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-97)).
- Histórico de registros no calendário ([FIB-96](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-96)).
- Lembrete diário por notificação do navegador e preferências de clima nas configurações ([FIB-98](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-98)).
- Sessão por cookie: as telas do app e as rotas de `/api` com dados do paciente exigem login ([FIB-99](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-99)).
- Testes da API rodando junto com o smoke test no CI.

### Alterado

- Dependências passam a ser gerenciadas com pnpm ([FIB-74](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-74), [#20](https://github.com/voidgateway/Fibrosync/pull/20)).
- Novo design em todas as telas: tokens, componentes, ícones, marca, tema claro/escuro e reduzir movimento ([FIB-94](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-94), [#28](https://github.com/voidgateway/Fibrosync/pull/28), [#29](https://github.com/voidgateway/Fibrosync/pull/29); [FIB-74](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-74), [#32](https://github.com/voidgateway/Fibrosync/pull/32); [FIB-85](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-85)).
- **Quebra de compatibilidade:** novos endereços das telas (`/entrar/`, `/criar-conta/`, `/inicio/`, `/registro/`…); os antigos redirecionam com `301` ([FIB-99](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-99)).

### Removido

- Design antigo (`tokens.css`, fontes Inter e Plus Jakarta Sans e Material Symbols) ([FIB-99](https://aluno-team-zylgcwkh.atlassian.net/browse/FIB-99)).
