// Perfil (protótipo aprovado em 18/11/2026: redesign/revisao/telas/perfil/02-prototipo.html).
// Precisa de movimento.js, aviso.js e campo.js antes.
//
// Leitura com "Editar" por bloco, um bloco editando por vez. Os dados vêm de GET /api/pacientes/:id
// e são salvos em PATCH /api/pacientes/:id; a senha, em POST /api/pacientes/:id/senha (com a atual).
// Sem sessão ainda: ?paciente= escolhe o paciente (padrão 1).
(function () {
  var parametros = new URLSearchParams(window.location.search);
  var pacienteId = Number(parametros.get('paciente')) || 1;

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
    if (parametros.has('paciente')) url.searchParams.set('paciente', parametros.get('paciente'));
    return url.pathname + url.search;
  }
  document.querySelectorAll('[data-paciente]').forEach(function (a) { a.href = endereco(a.getAttribute('href')); });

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
  function desenharVoce() {
    var caixa = $('#voce');
    var corpo;
    if (editando === 'voce') {
      corpo = '<form data-form="voce" novalidate><div class="campos dois">'
        + campo('nome', 'Nome', { valor: P.nome, atributos: ' autocomplete="name"' })
        + campo('email', 'E-mail', { valor: P.email, atributos: ' type="email" autocomplete="email"', dica: 'Se trocar, mandamos um link para confirmar o e-mail novo.' })
        + '</div>' + acoes() + '</form>';
    } else if (editando === 'senha') {
      corpo = '<form data-form="senha" novalidate><div class="campos dois">'
        + campo('senha-atual', 'Senha atual', { atributos: ' type="password" autocomplete="current-password"', senha: true })
        + campo('senha-nova', 'Senha nova', { atributos: ' type="password" autocomplete="new-password"', senha: true, regras: true })
        + '</div>' + acoes('Salvar senha nova') + '</form>';
    } else {
      corpo = '<div class="linhas">' + linha('Nome', P.nome) + linha('E-mail', P.email)
        + linha('Senha', '••••••••', editando ? '<span></span>' : '<button type="button" class="btn btn-quiet" data-editar="senha">Trocar senha</button>') + '</div>';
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

    if (bloco === 'voce') {
      window.campo.validarAoSair($('#nome'), function (v) { return v ? '' : MSG.nomeVazio; });
      window.campo.validarAoSair($('#email'), function (v) { return !v ? MSG.emailVazio : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : MSG.emailRuim; });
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
    var dados = { nome: P.nome, email: P.email, nascimento: P.nascimento || '', peso: P.peso === null || P.peso === undefined ? '' : P.peso, altura: P.altura === null || P.altura === undefined ? '' : P.altura };
    if (bloco === 'voce') {
      dados.nome = $('#nome').value.trim();
      dados.email = $('#email').value.trim();
    } else {
      dados.nascimento = $('#nascimento').value.trim() ? paraIso($('#nascimento').value) : '';
      dados.peso = $('#peso').value.trim() ? Number($('#peso').value.replace(',', '.')) : '';
      dados.altura = $('#altura').value.trim() ? Number($('#altura').value) : '';
    }
    return pedir('PATCH', '/api/pacientes/' + pacienteId, dados).then(function (r) {
      if (r.status === 409) { var e = new Error('Este e-mail já tem uma conta. Confira se está escrito certo.'); e.campo = $('#email'); throw e; }
      if (r.status !== 200) throw new Error(r.corpo.error || MSG.semConexao);
      P = r.corpo.paciente;
      return r.corpo.emailMudou ? 'Salvo. Mandamos um link para confirmar o e-mail novo.' : 'Salvo.';
    });
  }

  function salvarSenha() {
    return pedir('POST', '/api/pacientes/' + pacienteId + '/senha', { atual: $('#senha-atual').value, nova: $('#senha-nova').value }).then(function (r) {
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
    fetch('/api/pacientes/' + pacienteId).then(function (r) { if (!r.ok) throw new Error(); return r.json(); }),
    fetch('/api/historico?pacienteId=' + pacienteId).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
  ]).then(function (resp) {
    P = resp[0].paciente;
    linhaDoTitulo(resp[1]);
    desenhar();
  }).catch(function () {
    window.aviso.mostrar('Não deu para carregar o perfil. Tente de novo em instantes.');
  });
})();
