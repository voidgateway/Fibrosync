// Perfil (protótipo aprovado em 18/11/2026: redesign/revisao/telas/perfil/02-prototipo.html).
// Precisa de movimento.js, aviso.js e campo.js antes.
//
// Leitura com "Editar" por bloco, um bloco editando por vez. Os dados vêm de GET /api/pacientes/:id
// e são salvos em PATCH /api/pacientes/:id; a senha, em POST /api/pacientes/:id/senha (com a atual).
// A conta é a da sessão (cookie); sem sessão, o servidor manda para Entrar.
(function () {
  var parametros = new URLSearchParams(window.location.search);
  var pacienteId = Number((document.cookie.match(/(?:^|; )fibrosync_paciente=(\d+)/) || [])[1]) || 0; // só nomeia o que fica no navegador; a API usa a sessão

  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var $ = function (s) { return document.querySelector(s); };
  function texto(t) {
    var span = document.createElement('span');
    span.textContent = t === null || t === undefined ? '' : String(t);
    return span.innerHTML.replace(/"/g, '&quot;');
  }
  function icone(nome, classe) {
    return '<span class="icone' + (classe ? ' ' + classe : '') + '" style="--icone: url(../../assets/icones/' + nome + '.svg)" aria-hidden="true"></span>';
  }
  function endereco(caminho) {
    var url = new URL(caminho, window.location.href);
    return url.pathname + url.search;
  }

  // as mesmas mensagens e regras da Entrada (public/assets/js/entrada.js)
  var MSG = {
    nomeVazio: 'Escreva como quer ser chamada ou chamado no app.',
    emailVazio: 'Escreva o seu e-mail.',
    emailRuim: 'Confira o e-mail: ele precisa ter @ e um domínio, como nome@email.com.',
    semConexao: 'Não deu para conectar. Tente de novo em instantes.',
  };
  var REGRAS = [
    { texto: '8 caracteres ou mais', falta: 'pelo menos 8 caracteres', ok: function (s) { return s.length >= 8; } },
    { texto: 'uma letra maiúscula', falta: 'uma letra maiúscula', ok: function (s) { return /[A-ZÀ-Ý]/.test(s); } },
    { texto: 'um número', falta: 'um número', ok: function (s) { return /\d/.test(s); } },
    { texto: 'um símbolo, como ! ? @ #', falta: 'um símbolo', ok: function (s) { return /[^A-Za-zÀ-ÿ0-9\s]/.test(s); } },
  ];
  function faltaNaSenha(senha) {
    var f = REGRAS.filter(function (r) { return !r.ok(senha); }).map(function (r) { return r.falta; });
    if (!f.length) return '';
    return 'Falta ' + (f.length > 1 ? f.slice(0, -1).join(', ') + ' e ' + f[f.length - 1] : f[0]) + '.';
  }

  var P = null;          // o paciente
  var editando = null;   // 'voce' | 'senha' | 'consulta' | null

  // ---------- formatos ----------
  // 'AAAA-MM-DD' <-> 'dd/mm/aaaa'
  var paraTela = function (iso) { if (!iso) return ''; var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; };
  function paraIso(tela) {
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(tela.trim());
    if (!m) return null;
    var iso = m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    var d = new Date(iso + 'T00:00:00');
    return isNaN(d) || d.getDate() !== Number(m[1]) ? null : iso;
  }
  // Máscara da data (03/12/2026): a pessoa digita só os números e as barras entram sozinhas (14031988 -> 14/03/1988).
  // A barra só aparece quando vem número depois dela, então apagar não trava numa barra. O cursor fica
  // depois do mesmo número de dígitos em que estava, para editar no meio também funcionar.
  function formatarData(digitos) {
    return digitos.slice(0, 2) + (digitos.length > 2 ? '/' + digitos.slice(2, 4) : '') + (digitos.length > 4 ? '/' + digitos.slice(4, 8) : '');
  }
  function mascaraDeData(input) {
    input.addEventListener('input', function () {
      var antes = input.value.slice(0, input.selectionStart).replace(/\D/g, '').length;
      var novo = formatarData(input.value.replace(/\D/g, '').slice(0, 8));
      if (novo === input.value) return;
      input.value = novo;
      var pos = 0;
      for (var vistos = 0; pos < novo.length && vistos < antes; pos++) if (/\d/.test(novo[pos])) vistos++;
      input.setSelectionRange(pos, pos);
    });
  }
  var virgula = function (v) { return String(v).replace('.', ','); };
  var altura = function (cm) { return (cm / 100).toFixed(2).replace('.', ',') + ' m'; };

  // ---------- peças ----------
  function linha(rotulo, valor, extra) {
    return '<div class="linha"><span class="linha-rotulo">' + rotulo + '</span>'
      + '<span class="linha-valor' + (valor ? '' : ' vazio') + '">' + (valor ? texto(valor) : 'Não informado') + '</span>' + (extra || '<span></span>') + '</div>';
  }
  function campo(id, rotulo, opcoes) {
    opcoes = opcoes || {};
    var desc = [opcoes.dica ? id + '-dica' : '', opcoes.unidade ? id + '-unidade' : '', id + '-erro', opcoes.regras ? id + '-regras' : ''].filter(Boolean).join(' ');
    return '<div class="campo"><label class="campo-rotulo" for="' + id + '">' + rotulo + '</label>'
      + '<div class="campo-caixa"><input id="' + id + '"' + (opcoes.atributos || '') + ' value="' + texto(opcoes.valor) + '" aria-describedby="' + desc + '">'
      + (opcoes.unidade ? '<span class="campo-unidade" id="' + id + '-unidade">' + opcoes.unidade + '</span>' : '')
      + (opcoes.senha ? '<button type="button" class="campo-acao" aria-label="Mostrar senha" aria-pressed="false" data-mostrar-senha data-icone-mostrar="../../assets/icones/mostrar-senha.svg" data-icone-ocultar="../../assets/icones/ocultar-senha.svg">' + icone('mostrar-senha') + '</button>' : '')
      + '</div>'
      + '<p class="campo-erro" id="' + id + '-erro" aria-live="polite">' + icone('atencao', 'icone-sm') + '<span></span></p>'
      + (opcoes.dica ? '<p class="campo-dica embaixo" id="' + id + '-dica">' + opcoes.dica + '</p>' : '')
      + (opcoes.regras ? '<ul class="regras" id="' + id + '-regras" aria-label="A senha precisa ter">' + REGRAS.map(function (r) {
        return '<li><i><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i><span>' + r.texto + '</span></li>';
      }).join('') + '</ul>' : '')
      + '</div>';
  }
  var acoes = function (rotulo) {
    return '<div class="acoes"><button type="button" class="btn btn-quiet" data-cancelar>Cancelar</button><button class="btn btn-primary">' + (rotulo || 'Salvar') + '</button></div>';
  };
  var botaoEditar = function (bloco) {
    return editando ? '' : '<button type="button" class="btn btn-quiet" data-editar="' + bloco + '">' + icone('editar') + 'Editar</button>';
  };

  // ---------- os blocos ----------
  // Foto e nome (03/12/2026): o card abre a página com a foto e o nome, sem título; "Editar" abre o nome
  // e o botão de foto. Escolher uma foto ainda não existe e avisa; a foto só vem dos mocks.
  // Sem foto (ou se ela não carregar), o ícone de perfil no círculo.
  var fotoDe = function (p) { return p && typeof p.foto === 'string' && /^https?:\/\/\S+$/i.test(p.foto.trim()) ? p.foto.trim() : ''; };
  function circulo() {
    var url = fotoDe(P);
    return '<span class="foto-circulo">' + icone('perfil', 'foto-icone') + (url ? '<img src="' + texto(url) + '" alt="Sua foto">' : '') + '</span>';
  }
  function desenharFoto() {
    var caixa = $('#foto');
    if (editando === 'foto') {
      caixa.innerHTML = '<h2 class="visualmente-oculto" id="foto-t">Foto e nome</h2>'
        + '<form data-form="foto" novalidate><div class="foto-corpo">' + circulo()
        + '<button type="button" class="btn btn-secondary" data-escolher-foto>' + (fotoDe(P) ? 'Trocar foto' : 'Escolher foto') + '</button></div>'
        + '<div class="campos dois">' + campo('nome', 'Nome', { valor: P.nome, atributos: ' autocomplete="name"' }) + '</div>'
        + acoes() + '</form>';
      $('[data-escolher-foto]').addEventListener('click', function () { window.aviso.mostrar('Em breve dá para escolher uma foto.'); });
    } else {
      caixa.innerHTML = '<div class="foto-corpo">' + circulo() + '<h2 class="foto-nome" id="foto-t">' + texto(P.nome) + '</h2>' + botaoEditar('foto') + '</div>';
    }
    var img = caixa.querySelector('img');
    if (img) img.addEventListener('error', function () { img.remove(); });
  }

  // Gênero (03/12/2026): opções + "Outro" com campo para escrever; opcional, toque de novo para desmarcar.
  var GENEROS = ['Mulher', 'Homem', 'Não binário', 'Prefiro não dizer'];
  function segmentoGenero() {
    var g = P.genero || '';
    var outro = g && GENEROS.indexOf(g) === -1;
    var opcoes = GENEROS.slice(0, 3).concat('Outro', GENEROS[3]);
    return '<div class="campo"><span class="campo-rotulo" id="genero-t">Gênero</span>'
      + '<div class="segmento" role="radiogroup" aria-labelledby="genero-t" data-genero>'
      + opcoes.map(function (o) {
        var marcado = o === 'Outro' ? outro : o === g;
        return '<button type="button" role="radio" aria-checked="' + marcado + '" data-valor="' + texto(o) + '">' + texto(o) + '</button>';
      }).join('')
      + '</div></div>'
      + '<div class="genero-outro"' + (outro ? '' : ' hidden') + '>' + campo('genero-outro', 'Como você se descreve', { valor: outro ? g : '', atributos: ' maxlength="40"' }) + '</div>';
  }

  function desenharVoce() {
    var caixa = $('#voce');
    var corpo;
    if (editando === 'voce') {
      corpo = '<form data-form="voce" novalidate><div class="campos dois">'
        + campo('email', 'E-mail', { valor: P.email, atributos: ' type="email" autocomplete="email"', dica: 'Se trocar, mandamos um link para confirmar o e-mail novo.' })
        + '</div><div class="campos">' + segmentoGenero()
        + '</div>' + acoes() + '</form>';
    } else if (editando === 'senha') {
      corpo = '<form data-form="senha" novalidate><div class="campos dois">'
        + campo('senha-atual', 'Senha atual', { atributos: ' type="password" autocomplete="current-password"', senha: true })
        + campo('senha-nova', 'Senha nova', { atributos: ' type="password" autocomplete="new-password"', senha: true, regras: true })
        + '</div>' + acoes('Salvar senha nova') + '</form>';
    } else {
      corpo = '<div class="linhas">' + linha('E-mail', P.email)
        + linha('Senha', '••••••••', editando ? '<span></span>' : '<button type="button" class="btn btn-quiet" data-editar="senha">Trocar senha</button>')
        + linha('Gênero', P.genero || '') + '</div>';
    }
    caixa.innerHTML = '<div class="bloco-topo"><h2 id="voce-t">Você</h2>' + (editando === 'voce' || editando === 'senha' ? '' : botaoEditar('voce')) + '</div>' + corpo;
  }

  function desenharConsulta() {
    var caixa = $('#consulta');
    var corpo = editando === 'consulta'
      ? '<form data-form="consulta" novalidate><div class="campos tres">'
        + campo('nascimento', 'Data de nascimento', { valor: paraTela(P.nascimento), atributos: ' inputmode="numeric" autocomplete="bday" placeholder="dd/mm/aaaa"' })
        + campo('peso', 'Peso', { valor: P.peso === null || P.peso === undefined ? '' : virgula(P.peso), atributos: ' inputmode="decimal"', unidade: 'kg' })
        + campo('altura', 'Altura', { valor: P.altura === null || P.altura === undefined ? '' : P.altura, atributos: ' inputmode="numeric"', unidade: 'cm' })
        + '</div>' + acoes() + '</form>'
      : '<div class="linhas">' + linha('Data de nascimento', paraTela(P.nascimento))
        + linha('Peso', P.peso ? virgula(P.peso) + ' kg' : '') + linha('Altura', P.altura ? altura(P.altura) : '') + '</div>';
    caixa.innerHTML = '<div class="bloco-topo"><h2 id="consulta-t">Para a consulta</h2>' + (editando === 'consulta' ? '' : botaoEditar('consulta')) + '</div>'
      + '<p class="bloco-sub">Tudo opcional. Só entra no relatório se você escolher.</p>' + corpo;
  }

  function desenhar() {
    desenharFoto();
    desenharVoce();
    desenharConsulta();
    ligar();
  }

  // ---------- editar, cancelar, salvar ----------
  function abrir(bloco) {
    editando = bloco;
    desenhar();
    var form = document.querySelector('[data-form="' + bloco + '"]');
    form.classList.add('fs-entra'); // o bloco que abre para editar
    form.querySelector('input').focus();
  }
  function fechar(focarEm) {
    editando = null;
    desenhar();
    var alvo = document.querySelector('[data-editar="' + focarEm + '"]');
    if (alvo) alvo.focus();
  }

  function ligar() {
    document.querySelectorAll('[data-editar]').forEach(function (b) {
      b.addEventListener('click', function () { abrir(b.dataset.editar); });
    });
    var form = document.querySelector('[data-form]');
    if (!form) return;
    var bloco = form.dataset.form;
    form.querySelector('[data-cancelar]').addEventListener('click', function () { fechar(bloco); });
    form.addEventListener('keydown', function (e) { if (e.key === 'Escape') fechar(bloco); });

    if (bloco === 'foto') {
      window.campo.validarAoSair($('#nome'), function (v) { return v ? '' : MSG.nomeVazio; });
    }
    if (bloco === 'voce') {
      window.campo.validarAoSair($('#email'), function (v) { return !v ? MSG.emailVazio : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : MSG.emailRuim; });
      // gênero: um toque marca, outro toque na mesma opção desmarca; "Outro" abre o campo para escrever
      var grupo = form.querySelector('[data-genero]');
      grupo.addEventListener('click', function (e) {
        var b = e.target.closest('[role="radio"]');
        if (!b) return;
        var marcar = b.getAttribute('aria-checked') !== 'true';
        grupo.querySelectorAll('[role="radio"]').forEach(function (x) { x.setAttribute('aria-checked', String(marcar && x === b)); });
        var outro = form.querySelector('.genero-outro');
        outro.hidden = !(marcar && b.dataset.valor === 'Outro');
        if (!outro.hidden) $('#genero-outro').focus();
      });
    }
    if (bloco === 'senha') {
      var nova = $('#senha-nova');
      var pintar = function () {
        nova.closest('.campo').querySelectorAll('.regras li').forEach(function (li, i) {
          var ok = REGRAS[i].ok(nova.value);
          li.classList.toggle('ok', ok);
          li.setAttribute('aria-label', REGRAS[i].texto + ': ' + (ok ? 'cumprido' : 'falta'));
        });
      };
      nova.addEventListener('input', pintar);
      pintar();
      window.campo.validarAoSair($('#senha-atual'), function (v) { return v ? '' : 'Escreva a sua senha atual.'; });
      window.campo.validarAoSair(nova, function (v, input) { return faltaNaSenha(input.value); });
    }
    if (bloco === 'consulta') {
      mascaraDeData($('#nascimento'));
      // o erro diz o que está errado: o formato, uma data que não existe ou uma data depois de hoje
      window.campo.validarAoSair($('#nascimento'), function (v) {
        if (!v) return '';
        if (!/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(v)) return 'Escreva a data como dd/mm/aaaa.';
        var data = paraIso(v);
        if (!data) return 'Esta data não existe. Confira o dia e o mês.';
        var hoje = new Date();
        if (data > hoje.getFullYear() + '-' + String(hoje.getMonth() + 1).padStart(2, '0') + '-' + String(hoje.getDate()).padStart(2, '0')) return 'A data de nascimento precisa ser antes de hoje.';
        return data < '1900-01-01' ? 'Confira o ano.' : '';
      });
      window.campo.validarAoSair($('#peso'), function (v) { var n = Number(v.replace(',', '.')); return !v || (n >= 20 && n <= 400) ? '' : 'Escreva o peso em kg, como 64,5.'; });
      window.campo.validarAoSair($('#altura'), function (v) { var n = Number(v); return !v || (Number.isInteger(n) && n >= 50 && n <= 250) ? '' : 'Escreva a altura em cm, como 163.'; });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!window.campo.validarFormulario(form)) return;
      var botao = form.querySelector('.btn-primary');
      botao.disabled = true;
      botao.setAttribute('aria-busy', 'true');
      var pedido = bloco === 'senha' ? salvarSenha() : salvarPerfil(bloco);
      window.movimento.esperar(pedido, function () { botao.textContent = 'Salvando…'; })
        .then(function (msg) {
          fechar(bloco === 'senha' ? 'voce' : bloco);
          window.aviso.mostrar(msg);
        })
        .catch(function (erro) {
          botao.disabled = false;
          botao.removeAttribute('aria-busy');
          botao.textContent = bloco === 'senha' ? 'Salvar senha nova' : 'Salvar';
          if (erro.campo) {
            window.campo.marcarErro(erro.campo, erro.message);
            erro.campo.focus();
          } else {
            window.aviso.mostrar(erro.message || MSG.semConexao);
          }
        });
    });
  }

  function pedir(metodo, caminho, corpo) {
    return fetch(caminho, {
      method: metodo,
      headers: { 'Content-Type': 'application/json' },
      body: corpo ? JSON.stringify(corpo) : undefined,
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (c) { return { status: r.status, corpo: c }; });
    }, function () { throw new Error(MSG.semConexao); });
  }

  function salvarPerfil(bloco) {
    var dados = { nome: P.nome, email: P.email, nascimento: P.nascimento || '', peso: P.peso === null || P.peso === undefined ? '' : P.peso, altura: P.altura === null || P.altura === undefined ? '' : P.altura, genero: P.genero || '' };
    if (bloco === 'foto') {
      dados.nome = $('#nome').value.trim();
    } else if (bloco === 'voce') {
      dados.email = $('#email').value.trim();
      var marcado = document.querySelector('[data-genero] [aria-checked="true"]');
      dados.genero = !marcado ? '' : marcado.dataset.valor === 'Outro' ? $('#genero-outro').value.trim() : marcado.dataset.valor;
      if (marcado && marcado.dataset.valor === 'Outro' && !dados.genero) {
        var vazio = new Error('Escreva como você se descreve, ou escolha outra opção.');
        vazio.campo = $('#genero-outro');
        return Promise.reject(vazio);
      }
    } else {
      dados.nascimento = $('#nascimento').value.trim() ? paraIso($('#nascimento').value) : '';
      dados.peso = $('#peso').value.trim() ? Number($('#peso').value.replace(',', '.')) : '';
      dados.altura = $('#altura').value.trim() ? Number($('#altura').value) : '';
    }
    return pedir('PATCH', '/api/conta', dados).then(function (r) {
      if (r.status === 409) { var e = new Error('Este e-mail já tem uma conta. Confira se está escrito certo.'); e.campo = $('#email'); throw e; }
      if (r.status !== 200) throw new Error(r.corpo.error || MSG.semConexao);
      P = r.corpo.paciente;
      return r.corpo.emailMudou ? 'Salvo. Mandamos um link para confirmar o e-mail novo.' : 'Salvo.';
    });
  }

  function salvarSenha() {
    return pedir('POST', '/api/conta/senha', { atual: $('#senha-atual').value, nova: $('#senha-nova').value }).then(function (r) {
      if (r.status === 403) { var e = new Error('A senha atual não confere.'); e.campo = $('#senha-atual'); throw e; }
      if (r.status === 400) { var e2 = new Error(faltaNaSenha($('#senha-nova').value) || r.corpo.error); e2.campo = $('#senha-nova'); throw e2; }
      if (r.status !== 204) throw new Error(r.corpo.error || MSG.semConexao);
      return 'Senha trocada.';
    });
  }

  // ---------- a linha com dado real: desde quando registra e quantos dias ----------
  function linhaDoTitulo(historico) {
    var el = $('#linha');
    if (!historico || !historico.primeiroRegistro) { el.hidden = true; return; }
    var p = historico.primeiroRegistro.split('-').map(Number);
    var n = historico.registros.length;
    el.textContent = 'Registrando desde ' + p[2] + ' de ' + MESES[p[1] - 1] + (p[0] !== new Date().getFullYear() ? ' de ' + p[0] : '')
      + ' · ' + n + (n === 1 ? ' dia registrado' : ' dias registrados');
    el.hidden = false;
  }

  // ---------- carregar ----------
  Promise.all([
    fetch('/api/conta').then(function (r) { if (!r.ok) throw new Error(); return r.json(); }),
    fetch('/api/historico').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
  ]).then(function (resp) {
    P = resp[0].paciente;
    linhaDoTitulo(resp[1]);
    desenhar();
  }).catch(function () {
    window.aviso.mostrar('Não deu para carregar o perfil. Tente de novo em instantes.');
  });
})();
