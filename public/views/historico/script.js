// Histórico (protótipo aprovado em 18/11/2026: redesign/revisao/telas/historico/02-prototipo.html).
// Precisa de movimento.js, aviso.js, calendario.js, humor.js e corpo-regioes.js antes.
//
// Os dados vêm de GET /api/historico (todos os registros até hoje). Sem sessão ainda: ?paciente=
// escolhe o paciente (padrão 1). ?dia=AAAA-MM-DD abre um dia; ?ver=tabela abre na tabela.
// Editar ou registrar um dia abre o Registro com ?volta=historico: ao salvar, ele volta para cá,
// com o mesmo dia aberto e o aviso "Alterações salvas." / "Registro salvo.".
(function () {
  var parametros = new URLSearchParams(window.location.search);
  var pacienteId = Number(parametros.get('paciente')) || 1;

  var MESES = window.calendario.MESES;
  var SEMANA = window.calendario.SEMANA;
  var SEM3 = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  var ACORDOU = { 'bem': 'bem', 'mais-ou-menos': 'mais ou menos', 'mal': 'mal' };
  var iso = window.calendario.iso;
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var maiuscula = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
  var virgula = function (v) { return String(Math.round(v * 10) / 10).replace('.', ','); };
  function paraData(texto) {
    var p = texto.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function somar(texto, dias) {
    var d = paraData(texto);
    d.setDate(d.getDate() + dias);
    return iso(d);
  }
  function diasEntre(de, ate) {
    return Math.round((paraData(ate) - paraData(de)) / 86400000);
  }
  function icone(nome, classe) {
    return '<span class="icone' + (classe ? ' ' + classe : '') + '" style="--icone: url(../../assets/icones/' + nome + '.svg)" aria-hidden="true"></span>';
  }
  function texto(t) {
    var span = document.createElement('span');
    span.textContent = t;
    return span.innerHTML;
  }
  // dentro de atributo (aria-label): também as aspas
  var atributo = function (t) { return texto(t).replace(/"/g, '&quot;'); };
  // '09:00' -> '9h' · '15:02' -> '15h02'
  function horaCurta(hora) {
    var p = hora.split(':');
    return Number(p[0]) + 'h' + (p[1] === '00' ? '' : p[1]);
  }

  // mantém o ?paciente= nos links
  function endereco(caminho, extras) {
    var url = new URL(caminho, window.location.href);
    if (parametros.has('paciente')) url.searchParams.set('paciente', parametros.get('paciente'));
    Object.keys(extras || {}).forEach(function (k) { url.searchParams.set(k, extras[k]); });
    return url.pathname + url.search;
  }
  $$('[data-paciente]').forEach(function (a) { a.href = endereco(a.getAttribute('href')); });

  // ---------- dados ----------
  var HOJE = null;       // 'AAAA-MM-DD', do servidor
  var COMECO = null;     // primeiro registro (sem registros: hoje)
  var EDITAVEIS = 7;
  var CLIMA_LIGADO = false; // Configurações › Clima
  var CLIMA = { sol: 'sol', nuvem: 'nublado', chuva: 'chuva' };
  var registros = {};    // 'AAAA-MM-DD' -> registro

  var reg = function (dia) { return registros[dia] || null; };
  var dorDe = function (r) { return r ? Math.max.apply(null, r.dor.map(function (m) { return m.valor; })) : null; };
  var editavel = function (dia) { return diasEntre(dia, HOJE) <= EDITAVEIS; };

  // "Hoje, sábado 14 de novembro" · "Terça, 10 de novembro"
  function longo(dia) {
    var d = paraData(dia);
    return dia === HOJE ? 'Hoje, ' + SEMANA[d.getDay()] + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()]
      : maiuscula(SEMANA[d.getDay()]) + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()];
  }
  // "Ter, 10" · "Sáb, 31 out" (outro mês que não o de hoje)
  function curto(dia) {
    var d = paraData(dia);
    return SEM3[d.getDay()] + ', ' + d.getDate() + (d.getMonth() !== paraData(HOJE).getMonth() ? ' ' + MESES[d.getMonth()].slice(0, 3) : '');
  }

  // ---------- estado da tela ----------
  var sel = null;          // o dia escolhido
  var modo = 'calendario'; // ou 'tabela'
  var termo = '';
  var hitI = -1;           // posição do dia escolhido entre os achados da busca
  var sugI = -1;           // sugestão marcada pelo teclado
  var cal = null;

  // ---------- topo ----------
  function topo() {
    var botao = $('#registrar-hoje');
    botao.hidden = !!reg(HOJE);
    botao.href = endereco('../registro-diario/', { volta: 'historico' });
  }

  // ---------- linha do mês: dias registrados e dor média (hoje conta na contagem) ----------
  function linha() {
    var m = cal.mes();
    var fim = iso(new Date(m.ano, m.mes + 1, 0));
    var base = 0;
    var n = 0;
    var soma = 0;
    for (var d = iso(new Date(m.ano, m.mes, 1)); d <= fim; d = somar(d, 1)) {
      if (d > HOJE || d < COMECO) continue;
      base++;
      if (reg(d)) { n++; soma += dorDe(reg(d)); }
    }
    var c = paraData(COMECO);
    var desde = c.getFullYear() === m.ano && c.getMonth() === m.mes && c.getDate() > 1 ? ' · desde ' + c.getDate() + ' de ' + MESES[m.mes].slice(0, 3) : '';
    $('#linha').textContent = base ? n + ' de ' + base + ' dias registrados' + (n ? ' · dor média ' + virgula(soma / n) : '') + desde : 'Sem registros neste mês';
  }

  // ---------- busca nas anotações ----------
  var norm = function (s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  var buscando = function () { return termo.length >= 2; };
  // dias com o termo na observação, do mais recente para o mais antigo
  function achados() {
    if (!buscando()) return [];
    var t = norm(termo);
    return Object.keys(registros).sort().reverse().filter(function (d) {
      var o = registros[d].observacao;
      return o && norm(o).indexOf(t) !== -1;
    });
  }
  // o texto com o termo marcado (o resto escapado)
  function realce(txt) {
    if (!txt) return '';
    if (!buscando()) return texto(txt);
    var n = norm(txt);
    var t = norm(termo);
    var out = '';
    var ultimo = 0;
    var i = n.indexOf(t);
    while (i >= 0) {
      out += texto(txt.slice(ultimo, i)) + '<mark>' + texto(txt.slice(i, i + t.length)) + '</mark>';
      ultimo = i + t.length;
      i = n.indexOf(t, ultimo);
    }
    return out + texto(txt.slice(ultimo));
  }

  // todos os dias achados (a faixa conta todos; a lista rola se passar da altura)
  function sugestoes(abrir) {
    var lista = achados();
    var ul = $('#sugestoes');
    var campo = $('#busca');
    var mostrar = abrir !== false && buscando();
    ul.hidden = !mostrar;
    campo.setAttribute('aria-expanded', String(mostrar));
    if (!mostrar) return;
    ul.innerHTML = lista.length
      ? lista.map(function (d, i) {
        return '<li role="option" id="sugestao-' + i + '" aria-selected="' + (i === sugI) + '" data-dia="' + d + '"><time datetime="' + d + '">' + curto(d) + '</time><span>' + realce(registros[d].observacao) + '</span></li>';
      }).join('')
      : '<li class="nenhuma nota-2">Nenhuma anotação com “' + texto(termo) + '”.</li>';
    if (sugI >= 0) {
      campo.setAttribute('aria-activedescendant', 'sugestao-' + sugI);
      ul.querySelector('#sugestao-' + sugI).scrollIntoView({ block: 'nearest' });
    }
    else campo.removeAttribute('aria-activedescendant');
    ul.querySelectorAll('[data-dia]').forEach(function (li) {
      li.addEventListener('mousedown', function (e) {
        e.preventDefault(); // não tira o foco do campo antes do clique
        abrirDia(li.dataset.dia);
        fecharSugestoes();
      });
    });
  }
  function fecharSugestoes() {
    sugI = -1;
    $('#sugestoes').hidden = true;
    $('#busca').setAttribute('aria-expanded', 'false');
    $('#busca').removeAttribute('aria-activedescendant');
  }
  function limparBusca() {
    $('#busca').value = '';
    termo = '';
    hitI = -1;
    $('#busca-limpar').hidden = true;
    fecharSugestoes();
    desenhar();
  }

  $('#busca').addEventListener('input', function (e) {
    termo = e.target.value.trim();
    sugI = -1;
    hitI = -1;
    $('#busca-limpar').hidden = !e.target.value;
    sugestoes();
    desenhar();
  });
  $('#busca').addEventListener('focus', function () { sugestoes(); });
  $('#busca').addEventListener('blur', function () { setTimeout(fecharSugestoes, 120); });
  $('#busca').addEventListener('keydown', function (e) {
    var lista = achados();
    if (e.key === 'ArrowDown' && lista.length) { e.preventDefault(); sugI = (sugI + 1) % lista.length; sugestoes(); }
    else if (e.key === 'ArrowUp' && lista.length) { e.preventDefault(); sugI = (sugI - 1 + lista.length) % lista.length; sugestoes(); }
    else if (e.key === 'Enter' && lista.length) { e.preventDefault(); abrirDia(lista[Math.max(0, sugI)]); fecharSugestoes(); }
    else if (e.key === 'Escape') { if (!$('#sugestoes').hidden) fecharSugestoes(); else limparBusca(); }
  });
  $('#busca-limpar').addEventListener('click', function (e) {
    e.preventDefault();
    limparBusca();
    $('#busca').focus();
  });

  // faixa acima do mês: quantos dias, quantos neste mês, nos outros meses, e andar entre eles
  function faixaDaBusca() {
    var faixa = $('#achados');
    var lista = achados();
    $('#calendario').classList.toggle('buscando', buscando());
    faixa.hidden = !buscando();
    if (faixa.hidden) return;
    if (!lista.length) {
      faixa.innerHTML = '<p>Nenhuma anotação com <b>“' + texto(termo) + '”</b>.</p><button type="button" class="btn btn-quiet" data-limpar>Limpar busca</button>';
    } else {
      var m = cal.mes();
      var porMes = {};
      var ordem = [];
      var neste = 0;
      lista.forEach(function (d) {
        var dt = paraData(d);
        if (dt.getFullYear() === m.ano && dt.getMonth() === m.mes) { neste++; return; }
        var nome = MESES[dt.getMonth()];
        if (!porMes[nome]) { porMes[nome] = 0; ordem.push(nome); }
        porMes[nome]++;
      });
      var fora = ordem.map(function (nome) { return porMes[nome] + ' em ' + nome; });
      var t = '“' + texto(termo) + '”';
      var ta = '“' + atributo(termo) + '”';
      faixa.innerHTML = '<p><b>' + lista.length + (lista.length > 1 ? ' dias' : ' dia') + ' com ' + t + '</b>'
        + (neste ? ' · ' + neste + ' neste mês' : '') + (fora.length ? ' · ' + fora.join(' · ') : '') + '</p>'
        + '<button type="button" class="btn btn-quiet btn-icone" data-passo="-1" aria-label="Dia mais recente com ' + ta + '"' + (hitI <= 0 ? ' disabled' : '') + '>' + icone('chevron-cima') + '</button>'
        + '<button type="button" class="btn btn-quiet btn-icone" data-passo="1" aria-label="Dia anterior com ' + ta + '"' + (hitI >= lista.length - 1 ? ' disabled' : '') + '>' + icone('chevron-baixo') + '</button>'
        + '<button type="button" class="btn btn-quiet" data-limpar>Limpar busca</button>';
      faixa.querySelectorAll('[data-passo]').forEach(function (b) {
        b.addEventListener('click', function () {
          hitI = Math.max(0, Math.min(lista.length - 1, hitI + Number(b.dataset.passo)));
          abrirDia(lista[hitI]);
          var mesmo = faixa.querySelector('[data-passo="' + b.dataset.passo + '"]');
          (mesmo && !mesmo.disabled ? mesmo : faixa.querySelector('[data-passo]:not(:disabled)') || faixa.querySelector('[data-limpar]')).focus();
        });
      });
    }
    faixa.querySelector('[data-limpar]').addEventListener('click', function () {
      limparBusca();
      $('#busca').focus();
    });
  }

  // ---------- calendário ----------
  function decorar(dia) {
    var extra = { classe: '', html: '', rotulo: '' };
    if (dia === HOJE && !reg(dia)) extra.html += '<span class="dia-pendente">ainda não</span>';
    var r = reg(dia);
    if (buscando() && r && r.observacao && norm(r.observacao).indexOf(norm(termo)) !== -1) {
      extra.classe = 'achado';
      extra.html += icone('nota', 'dia-marca');
      extra.rotulo = ', anotação com “' + atributo(termo) + '”';
    }
    return extra;
  }

  function ligarCalendario() {
    var dores = {};
    Object.keys(registros).forEach(function (d) { dores[d] = dorDe(registros[d]); });
    cal = window.calendario.ligar($('#calendario'), {
      hoje: HOJE,
      selecionado: sel,
      grande: true,
      minimo: COMECO,
      dores: dores,
      hojeEscolhe: true,
      podeEscolher: function (d) { return d >= COMECO; },
      decorar: decorar,
      aoEscolher: function (d) {
        sel = d;
        hitI = achados().indexOf(d);
        desenharDia();
        faixaDaBusca();
        if (modo === 'tabela') tabela();
      },
      aoMudarMes: function () {
        linha();
        faixaDaBusca();
        if (modo === 'tabela') tabela();
      },
    });
    // a faixa da busca fica entre o nome do mês e a grade (como no protótipo)
    var faixa = document.createElement('div');
    faixa.className = 'achados';
    faixa.id = 'achados';
    faixa.setAttribute('aria-live', 'polite');
    faixa.hidden = true;
    $('#calendario .calendario-topo').after(faixa);
  }

  // abre um dia vindo da busca, da tabela ou do endereço
  function abrirDia(dia) {
    if (dia > HOJE || dia < COMECO) return;
    sel = dia;
    hitI = achados().indexOf(dia);
    cal.mostrar(dia);
    desenhar();
  }

  // ---------- tabela (caminho de teclado e de leitor de tela) ----------
  function tabela() {
    var m = cal.mes();
    var fim = iso(new Date(m.ano, m.mes + 1, 0));
    var marcados = achados();
    var linhas = [];
    for (var d = iso(new Date(m.ano, m.mes, 1)); d <= fim; d = somar(d, 1)) {
      if (d <= HOJE && d >= COMECO) linhas.push(d);
    }
    var caixa = $('#tabela');
    caixa.innerHTML = '<table class="tabela"><caption class="visualmente-oculto">Registros de ' + MESES[m.mes] + ' de ' + m.ano + ', um por dia</caption>'
      + '<thead><tr><th scope="col">Dia</th><th scope="col">Dor</th><th scope="col">Sono</th><th scope="col">Cansaço</th><th scope="col">Humor</th><th scope="col">Observação</th></tr></thead><tbody>'
      + linhas.map(function (dia) {
        var r = reg(dia);
        var escolhido = dia === sel;
        var classes = [!r && 'vazio', escolhido && 'escolhido', buscando() && marcados.indexOf(dia) === -1 && 'apagado'].filter(Boolean).join(' ');
        var botao = '<button type="button" class="tabela-dia" data-dia="' + dia + '" aria-pressed="' + escolhido + '">' + curto(dia) + '</button>';
        if (!r) return '<tr class="' + classes + '"><th scope="row">' + botao + '</th><td colspan="5">' + (dia === HOJE ? 'ainda sem registro' : 'sem registro') + '</td></tr>';
        var horas = r.sono && r.sono.horas !== null && r.sono.horas !== undefined ? virgula(r.sono.horas) + ' h' : '—';
        return '<tr class="' + classes + '"><th scope="row">' + botao + '</th>'
          + '<td class="numero dor">' + dorDe(r) + '</td>'
          + '<td class="numero">' + horas + '</td>'
          + '<td class="numero">' + (r.cansaco === null || r.cansaco === undefined ? '—' : r.cansaco) + '</td>'
          + '<td>' + (r.humor || []).join(', ').toLowerCase() + '</td>'
          + '<td class="tabela-obs">' + realce(r.observacao) + '</td></tr>';
      }).join('') + '</tbody></table>';
    caixa.querySelectorAll('.tabela-dia').forEach(function (b) {
      b.addEventListener('click', function () {
        abrirDia(b.dataset.dia);
        var mesmo = caixa.querySelector('.tabela-dia[data-dia="' + b.dataset.dia + '"]');
        if (mesmo) mesmo.focus({ preventScroll: true });
      });
    });
  }
  $$('[data-ver]').forEach(function (b) {
    b.addEventListener('click', function () { verComo(b.dataset.ver); });
  });
  function verComo(qual) {
    modo = qual;
    $$('[data-ver]').forEach(function (x) { x.setAttribute('aria-checked', String(x.dataset.ver === qual)); });
    $('#mes').classList.toggle('vendo-tabela', qual === 'tabela');
    $('#tabela').hidden = qual !== 'tabela';
    if (qual === 'tabela') tabela();
  }

  // ---------- o dia escolhido ----------
  function corpo(regioes) {
    var R = window.REGIOES;
    function vista(lado) {
      var todas = R.passivo.map(function (f) { return [''].concat(f); }).concat(R[lado]);
      var formas = todas.map(function (f) { return window.formaSVG(f); }).join('');
      return '<svg viewBox="0 0 200 420"><g class="corpo-contorno">' + formas + '</g><g class="corpo-fundo">' + formas + '</g><g>'
        + R[lado].map(function (f) {
          var v = regioes[f[0]];
          return window.formaSVG(f, 'class="regiao' + (v ? ' marcada' : '') + '" style="--intensidade:' + (v ? (0.3 + 0.7 * v / 10).toFixed(2) : 0) + '"');
        }).join('') + '</g></svg>';
    }
    var lista = Object.keys(regioes).map(function (id) { return [id, regioes[id]]; }).sort(function (a, b) { return b[1] - a[1]; });
    return '<div class="onde"><div class="onde-vistas" aria-hidden="true">' + vista('frente') + vista('costas') + '</div>'
      + '<ol>' + lista.map(function (x) { return '<li><span>' + R.nomes[x[0]] + '</span><b>' + x[1] + '</b></li>'; }).join('') + '</ol></div>';
  }

  // sono, cansaço e clima (com o clima ligado) em 3 colunas; o que existe vem primeiro
  function trio(blocos) {
    var cheios = blocos.filter(Boolean);
    if (!cheios.length) return '';
    while (cheios.length < 3) cheios.push('<div></div>');
    return '<div class="dia-secao trio">' + cheios.join('') + '</div>';
  }

  var ultimoDia = '';
  function desenharDia() {
    var caixa = $('#dia');
    if (!sel) { caixa.innerHTML = ''; return; }
    // conteúdo novo só quando o dia muda (a tela que abre já chega pronta)
    var novo = ultimoDia && sel !== ultimoDia;
    ultimoDia = sel;
    var r = reg(sel);
    var limite = paraData(somar(sel, EDITAVEIS));
    var limiteTexto = SEMANA[limite.getDay()] + ', ' + limite.getDate();
    var html;
    if (!r) {
      var d = paraData(sel);
      var hoje = sel === HOJE;
      html = '<div class="dia-cabeca"><h2>' + longo(sel) + '</h2></div>'
        + '<div class="dia-vazio"><p>' + (hoje ? 'Ainda sem registro hoje.' : 'Sem registro neste dia.') + '</p>'
        + (!hoje && editavel(sel)
          ? '<a class="btn btn-secondary" href="' + endereco('../registro-diario/', { data: sel, volta: 'historico' }) + '">' + icone('registrar') + 'Registrar ' + SEMANA[d.getDay()] + ', ' + d.getDate() + '</a>'
            + '<p class="dia-prazo">Dá para registrar até ' + limiteTexto + '.</p>'
          : '') + '</div>';
    } else {
      var dor = dorDe(r);
      var medidas = r.dor.length > 1;
      var salvo = r.salvoEm ? new Date(r.salvoEm) : null;
      var horas = r.sono && r.sono.horas !== null && r.sono.horas !== undefined ? r.sono.horas : null;
      var acordou = r.sono && r.sono.acordou ? ACORDOU[r.sono.acordou] : null;
      var temCansaco = r.cansaco !== null && r.cansaco !== undefined;
      var regioes = Object.keys(r.regioes || {}).length;
      html = '<div class="dia-cabeca"><h2>' + longo(sel) + '</h2>'
        + (salvo ? '<p class="nota-2 dia-salvo">Salvo às ' + salvo.getHours() + 'h' + String(salvo.getMinutes()).padStart(2, '0') + '</p>' : '')
        + '<div class="dia-prazo-linha">' + (editavel(sel)
          ? '<p class="dia-prazo">Editável até ' + limiteTexto + '</p><a class="btn btn-secondary" href="' + endereco('../registro-diario/', { data: sel, volta: 'historico' }) + '">' + icone('editar') + 'Editar</a>'
          : '<p class="dia-prazo">' + icone('cadeado') + 'Só para leitura: passou de 7 dias</p>') + '</div></div>'
        + '<div class="dia-secao"><p class="dia-rotulo">Dor do dia</p><div class="dor-dia">'
        + '<div class="dor-valor"><b>' + dor + '</b><small>de 10' + (medidas ? '<br>a maior' : '') + '</small></div>'
        + (medidas
          ? '<p class="visualmente-oculto">Medidas: ' + r.dor.map(function (m) { return m.valor + (m.hora ? ' às ' + horaCurta(m.hora) : ''); }).join(' · ') + '</p>'
            + '<div class="medidas" aria-hidden="true">' + r.dor.map(function (m) {
              return '<div class="medida' + (m.valor === dor ? ' maior' : '') + '"><b>' + m.valor + '</b><i style="height: calc(var(--space-1) * 1.5 * ' + m.valor + ')"></i><span>' + (m.hora ? horaCurta(m.hora) : '') + '</span></div>';
            }).join('') + '</div>'
          : '') + '</div></div>'
        + (regioes ? '<div class="dia-secao"><p class="dia-rotulo">Onde doeu</p>' + corpo(r.regioes) + '</div>' : '')
        + (r.humor && r.humor.length ? '<div class="dia-secao"><p class="dia-rotulo">Humor</p><ul class="humores">' + r.humor.map(function (h) { return '<li>' + window.humorLista.rosto(h) + h + '</li>'; }).join('') + '</ul></div>' : '')
        + trio([
          horas !== null || acordou ? '<div><p class="dia-rotulo">Sono</p>' + (horas !== null ? '<p class="trio-valor">' + virgula(horas) + '<small>h</small></p>' : '') + (acordou ? '<p class="trio-sub">acordou ' + acordou + '</p>' : '') + '</div>' : '',
          temCansaco ? '<div><p class="dia-rotulo">Cansaço</p><p class="trio-valor">' + r.cansaco + '<small>de 10</small></p></div>' : '',
          CLIMA_LIGADO && r.clima ? '<div><p class="dia-rotulo">Clima</p><p class="trio-clima">' + icone(r.clima.tipo) + '<span class="trio-valor">' + r.clima.temperatura + '°</span></p><p class="trio-sub">' + CLIMA[r.clima.tipo] + '</p></div>' : '',
        ])
        + (r.observacao ? '<div class="dia-secao"><p class="dia-rotulo">Observação</p><p>' + realce(r.observacao) + '</p></div>' : '');
    }
    // .fs-entra: opacidade + 4 px em 240 ms; ao reduzir movimento, os tokens deixam só o fade curto
    caixa.innerHTML = '<div' + (novo ? ' class="fs-entra"' : '') + '>' + html + '</div>';
  }

  function desenhar() {
    topo();
    linha();
    faixaDaBusca();
    cal.redesenhar();
    if (modo === 'tabela') tabela();
    desenharDia();
  }

  // o dia que abre: o pedido no endereço, senão hoje se registrado, senão o último registrado
  function diaInicial() {
    var pedido = parametros.get('dia');
    if (pedido && /^\d{4}-\d{2}-\d{2}$/.test(pedido) && pedido <= HOJE && pedido >= COMECO) return pedido;
    if (reg(HOJE)) return HOJE;
    var datas = Object.keys(registros).sort();
    return datas.length ? datas[datas.length - 1] : HOJE;
  }

  // aviso que o Registro deixa ao voltar para cá
  function avisoDeChegada() {
    var msg = null;
    try {
      msg = sessionStorage.getItem('fibrosync:aviso');
      sessionStorage.removeItem('fibrosync:aviso');
    } catch (e) { msg = null; }
    if (msg) window.aviso.mostrar(msg);
  }

  // ---------- carregar ----------
  fetch('/api/historico?pacienteId=' + pacienteId)
    .then(function (r) {
      if (!r.ok) throw new Error();
      return r.json();
    })
    .then(function (dados) {
      HOJE = dados.hoje;
      EDITAVEIS = dados.diasEditaveis;
      CLIMA_LIGADO = dados.climaLigado;
      COMECO = dados.primeiroRegistro || HOJE;
      dados.registros.forEach(function (r) { registros[r.data] = r; });
      sel = diaInicial();
      ligarCalendario();
      if (parametros.get('ver') === 'tabela') verComo('tabela');
      desenhar();
      avisoDeChegada();
    })
    .catch(function () {
      window.aviso.mostrar('Não deu para carregar o histórico. Tente de novo em instantes.');
    });
})();
