<!-- esqueleto de arquivo, ainda tem que definir com o a prof como será a entrega de dados -->
# Design

// A definir

## Fonte principal

[Figma](https://www.figma.com/files/team/1635721117049360128/all-folders?fuid=1635749553250315535)

Documentos e tarefas relacionados a uma interface devem apontar para o arquivo, a página ou o frame do Figma.

## Artefatos

| Área ou fluxo | Figma | Jira | Implementação |
|---|---|---|---|
| — | A definir | — | — |

## Design system

O design novo está em todas as páginas desde 29/11/2026 (a migração foi feita página por página). O design antigo, com o `tokens.css`, as fontes Inter e Plus Jakarta Sans e o Material Symbols, foi removido.

| Elemento | Implementação |
|---|---|
| Cores (claro e escuro), tipografia, espaço, raio, sombra e movimento | [`css/fibrosync-tokens.css`](../../public/assets/css/fibrosync-tokens.css) |
| Tipografia | Outfit para títulos e números, Urbanist para texto (Google Fonts, pesos 400 e 600) |
| Base | [`css/base.css`](../../public/assets/css/base.css) |
| Componentes | [`css/componentes/`](../../public/assets/css/componentes/) e [`js/componentes/`](../../public/assets/js/componentes/) |
| Ícones e marca | [`icones/`](../../public/assets/icones/) e [`marca/`](../../public/assets/marca/) |

| Arquivo | O que é |
|---|---|
| [`css/fibrosync-tokens.css`](../../public/assets/css/fibrosync-tokens.css) | Os tokens. **É uma cópia gerada: não edite à mão.** |
| [`css/base.css`](../../public/assets/css/base.css) | Reset, fundo e texto do tema, foco visível, links, `.icone`, `.marca-simbolo` e `.marca-nome` |
| [`js/tema.js`](../../public/assets/js/tema.js) | Tema claro, escuro ou do sistema (`tema.escolher('escuro')`) e reduzir movimento (`tema.escolherMovimento('reduzir')`). Põe `data-theme` e `data-movimento` no `<html>` |
| [`js/movimento.js`](../../public/assets/js/movimento.js) | Animações em JS que seguem os tokens e o reduzir movimento |
| [`js/lembrete.js`](../../public/assets/js/lembrete.js) | O lembrete diário (notificação do navegador, só com o app aberto) |
| [`js/sessao.js`](../../public/assets/js/sessao.js) | Telas do app: responde na hora as buscas cujos dados vieram no HTML e manda para Entrar se a sessão cair |
| [`js/troca-de-tela.js`](../../public/assets/js/troca-de-tela.js) | Telas do app: marca o sentido da troca (o conteúdo desliza na direção da barra; CSS nos tokens) |
| [`icones/`](../../public/assets/icones/) | Ícones do produto em SVG (traço de 1,75, grade de 24) |
| [`marca/`](../../public/assets/marca/) | Símbolo, nome e favicon |
| [`css/componentes/`](../../public/assets/css/componentes/) | Um arquivo por componente: `botoes`, `campo`, `toggle`, `aviso`, `aviso-rascunho`, `barra-lateral`, `calendario`, `regua`, `humor` e `corpo`. A página importa só os que usa, depois do `base.css`. O HTML de cada um está no comentário do topo do arquivo. |
| [`js/componentes/`](../../public/assets/js/componentes/) | O comportamento que precisa de JS: `aviso.js`, `campo.js`, `calendario.js`, `regua.js`, `humor.js`, `corpo.js` e `corpo-regioes.js` |
| [`css/entrada.css`](../../public/assets/css/entrada.css) e [`js/entrada.js`](../../public/assets/js/entrada.js) | O que as três telas da Entrada (login, cadastro e trocar senha) têm em comum |

O `<head>` de uma página fica assim (os componentes e o `lembrete.js` entram conforme a página):

```html
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script src="../../assets/js/tema.js"></script>
<link rel="icon" href="../../assets/marca/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600&family=Urbanist:wght@400;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../../assets/css/fibrosync-tokens.css">
<link rel="stylesheet" href="../../assets/css/base.css">
<link rel="stylesheet" href="../../assets/css/componentes/botoes.css">
<link rel="stylesheet" href="style.css">
<script src="../../assets/js/movimento.js" defer></script>
```

O `tema.js` vem antes dos CSS e sem `defer`, para a página não piscar no tema errado. O `<html>` não leva `data-theme` escrito à mão.

Regras para o `style.css` da página:
- Use só tokens (`var(--…)`) para cor, tamanho, espaço, raio, sombra e duração. Uma medida que não tem token fica com um comentário no próprio arquivo.
- Use a fonte Outfit para títulos e números, e a Urbanist para texto.
- Teste nos temas claro e escuro, só com o teclado, com "reduzir movimento" ligado e em 390 px de largura.
- Ícone: `<span class="icone" style="--icone: url(../../assets/icones/inicio.svg)" aria-hidden="true"></span>`. O ícone pega a cor do texto.

## Responsividade

<!-- Registrar breakpoints e comportamentos que afetem a implementação. -->

## Estados de interface

<!-- Registrar padrões para loading, vazio, erro, sucesso e indisponibilidade. -->

## Acessibilidade

Os critérios e decisões de acessibilidade estão documentados em [Acessibilidade](../accessibility/overview.md). (_quando for escolhido)
