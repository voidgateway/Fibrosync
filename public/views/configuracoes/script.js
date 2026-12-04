// Configurações (protótipo aprovado em 18/11/2026: redesign/revisao/telas/perfil/02-prototipo.html, tela "config").
// Precisa de movimento.js, lembrete.js, aviso.js e corpo-regioes.js antes.
//
// - Lembrete e clima: na conta (PATCH /api/pacientes/:id/preferencias), com efeito na hora.
//   O lembrete é uma notificação do navegador, só com o app aberto (lembrete.js).
// - Tema e reduzir movimento: no navegador (tema.js).
// - Relatório: montado aqui com os registros (GET /api/historico) e mandado para a impressão
//   ("Salvar como PDF"). CSV com todos os registros.
// - Apagar registros e conta: DELETE na API, depois de escrever "apagar".
// A conta é a da sessão (cookie); sem sessão, o servidor manda para Entrar.
(function () {
  var parametros = new URLSearchParams(window.location.search);
  var pacienteId = Number((document.cookie.match(/(?:^|; )fibrosync_paciente=(\d+)/) || [])[1]) || 0; // só nomeia o que fica no navegador; a API usa a sessão

  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var maiuscula = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
  var virgula = function (v) { return String(Math.round(v * 10) / 10).replace('.', ','); };
  function texto(t) {
    var span = document.createElement('span');
    span.textContent = t === null || t === undefined ? '' : String(t);
    return span.innerHTML;
  }
  function iso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function paraData(t) { var p = t.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function somar(t, dias) { var d = paraData(t); d.setDate(d.getDate() + dias); return iso(d); }
  var curta = function (t) { var d = paraData(t); return d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3); };
  var horaCurta = function (h) { var p = h.split(':'); return Number(p[0]) + 'h' + (p[1] === '00' ? '' : p[1]); };
  function endereco(caminho) {
    var url = new URL(caminho, window.location.href);
    return url.pathname + url.search;
  }
  var guardado = {
    gravar: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } },
    tirar: function (k) { try { localStorage.removeItem(k); } catch (e) { /* sem armazenamento */ } },
  };
  var SEM_CONEXAO = 'Não deu para conectar. Tente de novo em instantes.';

  var P = null;       // o paciente
  var prefs = null;   // { lembrete, clima }
  var H = null;       // GET /api/historico: { hoje, primeiroRegistro, registros }

  function pedir(metodo, caminho, corpo) {
    return fetch(caminho, {
      method: metodo,
      headers: { 'Content-Type': 'application/json' },
      body: corpo ? JSON.stringify(corpo) : undefined,
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (c) {
        if (!r.ok) throw new Error(c.error || SEM_CONEXAO);
        return c;
      });
    }, function () { throw new Error(SEM_CONEXAO); });
  }
  function salvarPreferencias(mudancas) {
    return pedir('PATCH', '/api/conta/preferencias', mudancas).then(function (c) {
      prefs = c.preferencias;
      // as outras telas leem o lembrete daqui, sem perguntar ao servidor (lembrete.js)
      guardado.gravar('fibrosync:lembrete:' + pacienteId, prefs.lembrete);
      if (window.lembrete) window.lembrete.agendar();
      return prefs;
    });
  }

  // ---------- índice: marca a seção visível ----------
  // Vale a última seção cujo topo já passou da linha a 30% da janela. No fim da página vale a última
  // seção: "Apagar" é curta e nunca chega à linha (03/12/2026, antes ficava "Seus dados" marcado).
  var secoes = $$('.secao');
  function marcarIndice() {
    var linha = window.innerHeight * 0.3;
    var atual = secoes[0];
    secoes.forEach(function (s) { if (s.getBoundingClientRect().top <= linha) atual = s; });
    var noFim = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    if (noFim) atual = secoes[secoes.length - 1];
    $$('[data-indice]').forEach(function (a) { a.setAttribute('aria-current', String(a.dataset.indice === atual.id)); });
  }
  // Clicar num item marca esse item até a rolagem que o clique causou terminar: no fim da página,
  // "Seus dados" não tem para onde rolar e a regra acima marcaria "Apagar".
  // "Fim da rolagem" = 150 ms sem evento de scroll (o scrollend nativo não existe em todo navegador).
  var clicado = false;
  var parou = 0;
  function soltarDepois() {
    clearTimeout(parou);
    parou = setTimeout(function () { clicado = false; }, 150);
  }
  $$('[data-indice]').forEach(function (a) {
    a.addEventListener('click', function () {
      clicado = true;
      $$('[data-indice]').forEach(function (b) { b.setAttribute('aria-current', String(b === a)); });
      soltarDepois(); // sem nada para rolar, solta sozinho; rolando, cada scroll adia
    });
  });
  var quadro = 0;
  function aoRolar() {
    if (clicado) { soltarDepois(); return; }
    if (quadro) return;
    quadro = requestAnimationFrame(function () { quadro = 0; marcarIndice(); });
  }
  window.addEventListener('scroll', aoRolar, { passive: true });
  window.addEventListener('resize', aoRolar);
  marcarIndice();

  // ---------- lembrete ----------
  var lembrete = $('#lembrete-ligado');
  var hora = $('#lembrete-hora');
  function desenharLembrete() {
    lembrete.checked = prefs.lembrete.ligado;
    hora.value = prefs.lembrete.hora;
    $('#lembrete-hora-linha').hidden = !prefs.lembrete.ligado;
  }
  lembrete.addEventListener('change', function () {
    var ligar = lembrete.checked;
    // ligar pede a permissão do navegador para mostrar o aviso
    var permissao = !ligar || !('Notification' in window) || Notification.permission === 'granted'
      ? Promise.resolve('granted')
      : Notification.requestPermission();
    permissao.then(function (estado) {
      if (ligar && (!('Notification' in window) || estado !== 'granted')) {
        lembrete.checked = false;
        window.aviso.mostrar(!('Notification' in window)
          ? 'Este navegador não mostra avisos. O lembrete não funciona aqui.'
          : 'O navegador bloqueou os avisos. Para ligar o lembrete, libere as notificações deste site no navegador.');
        return;
      }
      return salvarPreferencias({ lembrete: { ligado: ligar } }).then(function () {
        desenharLembrete();
        window.aviso.mostrar(ligar ? 'Lembrete ligado, às ' + horaCurta(prefs.lembrete.hora) + '.' : 'Lembrete desligado.');
      });
    }).catch(function (e) {
      lembrete.checked = !ligar;
      window.aviso.mostrar(e.message);
    });
  });
  hora.addEventListener('change', function () {
    if (!hora.value) return;
    salvarPreferencias({ lembrete: { hora: hora.value } })
      .then(function () { window.aviso.mostrar('Lembrete às ' + horaCurta(prefs.lembrete.hora) + '.'); })
      .catch(function (e) { window.aviso.mostrar(e.message); });
  });

  // ---------- clima ----------
  var clima = $('#clima-ligado');
  var cidade = $('#clima-cidade');
  function desenharClima() {
    clima.checked = prefs.clima.ligado;
    cidade.value = prefs.clima.cidade;
    $('#clima-cidade-linha').hidden = !prefs.clima.ligado;
  }
  clima.addEventListener('change', function () {
    var ligar = clima.checked;
    salvarPreferencias({ clima: { ligado: ligar } }).then(function () {
      desenharClima();
      window.aviso.mostrar(ligar ? 'Clima ligado no histórico.' : 'Clima desligado.');
      if (ligar && !prefs.clima.cidade) cidade.focus();
    }).catch(function (e) {
      clima.checked = !ligar;
      window.aviso.mostrar(e.message);
    });
  });
  cidade.addEventListener('change', function () {
    var nome = cidade.value.trim();
    if (!nome) return;
    salvarPreferencias({ clima: { cidade: nome } })
      .then(function () { window.aviso.mostrar('Clima de ' + prefs.clima.cidade + '.'); })
      .catch(function (e) { window.aviso.mostrar(e.message); });
  });
  // a lista só sugere: dá para escrever qualquer cidade (Configurações, 18/11/2026)
  fetch('/api/clima/cidades').then(function (r) { return r.ok ? r.json() : null; }).then(function (c) {
    var lista = c && (c.cidades || c);
    if (!Array.isArray(lista)) return;
    $('#clima-cidades').innerHTML = lista.map(function (x) { return '<option value="' + texto(x.cidade) + '">' + texto(x.uf) + '</option>'; }).join('');
  }).catch(function () { /* sem sugestões */ });

  // ---------- segmentos (aparência e período) ----------
  function marcar(grupo, valor) {
    grupo.querySelectorAll('[role="radio"]').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.valor === valor)); });
  }
  function ligarSegmento(grupo, aoEscolher) {
    grupo.addEventListener('click', function (e) {
      var b = e.target.closest('[role="radio"]');
      if (!b) return;
      marcar(grupo, b.dataset.valor);
      aoEscolher(b.dataset.valor);
    });
  }
  var grupoTema = $('[data-segmento="tema"]');
  var grupoMovimento = $('[data-segmento="movimento"]');
  marcar(grupoTema, window.tema.atual());
  marcar(grupoMovimento, window.tema.movimento());
  ligarSegmento(grupoTema, function (v) { window.tema.escolher(v); });
  ligarSegmento(grupoMovimento, function (v) { window.tema.escolherMovimento(v); });

  // ---------- relatório: período e o que entra ----------
  var INCLUI = [
    ['dor', 'Dor de cada dia', true], ['onde', 'Onde doeu', true], ['sono', 'Sono', true], ['cansaco', 'Cansaço', true],
    ['humor', 'Humor', false], ['obs', 'Observações', false], ['corpo', 'Gênero, idade, peso e altura (do seu Perfil)', false],
  ];
  $('#inclui').innerHTML = INCLUI.map(function (i) {
    return '<label class="caixa"><input type="checkbox" data-inclui="' + i[0] + '"' + (i[2] ? ' checked' : '') + '>'
      + '<span class="caixa-marca" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span>' + i[1] + '</span></label>';
  }).join('');
  var periodo = '90';

  function desenharPeriodo() {
    var h = paraData(H.hoje);
    var meses = [1, 2].map(function (n) { return new Date(h.getFullYear(), h.getMonth() - n, 1); });
    var opcoes = [['30', '30 dias'], ['90', '90 dias']]
      .concat(meses.map(function (d) { return ['mes-' + iso(d).slice(0, 7), maiuscula(MESES[d.getMonth()]) + ' de ' + d.getFullYear()]; }))
      .concat([['datas', 'Escolher datas']]);
    var grupo = $('#periodo');
    grupo.innerHTML = opcoes.map(function (o) { return '<button type="button" role="radio" data-valor="' + o[0] + '">' + o[1] + '</button>'; }).join('');
    marcar(grupo, periodo);
    var minimo = H.primeiroRegistro || H.hoje;
    ['#data-de', '#data-ate'].forEach(function (s) { $(s).min = minimo; $(s).max = H.hoje; });
    if (!$('#data-de').value) $('#data-de').value = maior(somar(H.hoje, -44), minimo);
    if (!$('#data-ate').value) $('#data-ate').value = H.hoje;
  }
  var maior = function (a, b) { return a > b ? a : b; };
  ligarSegmento($('#periodo'), function (v) {
    periodo = v;
    $('#datas').hidden = v !== 'datas';
    if (v === 'datas') { conferirDatas(); $('#data-de').focus(); } else podeGerar();
  });

  // de/até entre o primeiro registro e hoje; "De" não pode vir depois de "Até"
  function conferirDatas() {
    var de = $('#data-de').value;
    var ate = $('#data-ate').value;
    var res = $('#datas-resumo');
    var erro = !de || !ate ? 'Escolha as duas datas.' : de > ate ? 'A data "De" precisa vir antes da data "Até".' : '';
    if (erro) {
      res.className = 'datas-resumo erro';
      res.textContent = erro;
    } else {
      var n = Math.round((paraData(ate) - paraData(de)) / 86400000) + 1;
      res.className = 'datas-resumo';
      res.textContent = curta(de) + ' – ' + curta(ate) + ' · ' + n + (n > 1 ? ' dias' : ' dia') + '.'
        + (H.primeiroRegistro ? ' Dá para escolher a partir de ' + curta(H.primeiroRegistro) + ', o primeiro registro.' : '');
    }
    podeGerar();
    return !erro;
  }
  $('#data-de').addEventListener('change', conferirDatas);
  $('#data-ate').addEventListener('change', conferirDatas);

  var escolhidos = function () {
    var out = {};
    $$('[data-inclui]').forEach(function (c) { out[c.dataset.inclui] = c.checked; });
    return out;
  };
  function podeGerar() {
    var algum = $$('[data-inclui]').some(function (c) { return c.checked; });
    var datasOk = periodo !== 'datas' || ($('#data-de').value && $('#data-ate').value && $('#data-de').value <= $('#data-ate').value);
    $('#gerar-pdf').disabled = !algum || !datasOk;
  }
  $('#inclui').addEventListener('change', podeGerar);

  function intervalo() {
    if (periodo === '30' || periodo === '90') return { de: somar(H.hoje, -(Number(periodo) - 1)), ate: H.hoje };
    if (periodo === 'datas') return { de: $('#data-de').value, ate: $('#data-ate').value };
    var p = periodo.slice(4).split('-').map(Number);
    return { de: iso(new Date(p[0], p[1] - 1, 1)), ate: iso(new Date(p[0], p[1], 0)) };
  }

  // ---------- o relatório impresso ----------
  var dorDe = function (r) { return Math.max.apply(null, r.dor.map(function (m) { return m.valor; })); };
  var media = function (v) { return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null; };
  var ACORDOU = { 'bem': 'bem', 'mais-ou-menos': 'mais ou menos', 'mal': 'mal' };
  function idade(nasc, hoje) {
    var n = paraData(nasc);
    var h = paraData(hoje);
    var a = h.getFullYear() - n.getFullYear();
    if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) a--;
    return a;
  }
  function montarRelatorio() {
    var I = intervalo();
    var inc = escolhidos();
    var regs = H.registros.filter(function (r) { return r.data >= I.de && r.data <= I.ate; });
    var dias = Math.round((paraData(I.ate) - paraData(I.de)) / 86400000) + 1;
    var nomes = window.REGIOES.nomes;
    var html = '<h1>Relatório para a consulta</h1>'
      + '<p class="rel-sub">' + texto(P.nome) + ' · ' + curta(I.de) + ' – ' + curta(I.ate) + ' de ' + paraData(I.ate).getFullYear() + ' · ' + regs.length + ' de ' + dias + ' dias registrados</p>';
    if (inc.corpo) {
      // gênero junto da idade (03/12/2026); "Prefiro não dizer" não entra
      var corpo = [P.genero && P.genero !== 'Prefiro não dizer' ? texto(P.genero) : '', P.nascimento ? idade(P.nascimento, H.hoje) + ' anos' : '', P.peso ? virgula(P.peso) + ' kg' : '', P.altura ? (P.altura / 100).toFixed(2).replace('.', ',') + ' m' : ''].filter(Boolean);
      if (corpo.length) html += '<p class="rel-sub">' + corpo.join(' · ') + '</p>';
    }
    if (!regs.length) {
      html += '<p class="rel-sub">Nenhum registro neste período.</p>';
    } else {
      var numeros = [];
      if (inc.dor) {
        numeros.push(['Dor média', virgula(media(regs.map(dorDe)))]);
        numeros.push(['Dias com dor 7 ou mais', String(regs.filter(function (r) { return dorDe(r) >= 7; }).length)]);
      }
      var sonos = regs.filter(function (r) { return r.sono && r.sono.horas !== null && r.sono.horas !== undefined; }).map(function (r) { return r.sono.horas; });
      if (inc.sono && sonos.length) numeros.push(['Sono médio', virgula(media(sonos)) + ' h']);
      var cansacos = regs.filter(function (r) { return r.cansaco !== null && r.cansaco !== undefined; }).map(function (r) { return r.cansaco; });
      if (inc.cansaco && cansacos.length) numeros.push(['Cansaço médio', virgula(media(cansacos))]);
      if (numeros.length) html += '<h2>No período</h2><div class="rel-numeros">' + numeros.map(function (n) { return '<div>' + n[0] + '<b>' + n[1] + '</b></div>'; }).join('') + '</div>';

      if (inc.onde) {
        var contagem = {};
        regs.forEach(function (r) { Object.keys(r.regioes || {}).forEach(function (id) { contagem[id] = (contagem[id] || 0) + 1; }); });
        var top = Object.keys(contagem).sort(function (a, b) { return contagem[b] - contagem[a]; }).slice(0, 6);
        if (top.length) html += '<h2>Onde mais doeu</h2><p>' + top.map(function (id) { return nomes[id] + ' (' + contagem[id] + (contagem[id] > 1 ? ' dias' : ' dia') + ')'; }).join(' · ') + '</p>';
      }

      var colunas = [['Dia', function (r) { return curta(r.data); }]];
      if (inc.dor) colunas.push(['Dor', function (r) { return dorDe(r) + (r.dor.length > 1 ? ' (' + r.dor.map(function (m) { return m.valor + (m.hora ? ' às ' + horaCurta(m.hora) : ''); }).join(', ') + ')' : ''); }]);
      if (inc.onde) colunas.push(['Onde', function (r) { return Object.keys(r.regioes || {}).map(function (id) { return nomes[id] + ' ' + r.regioes[id]; }).join(', '); }]);
      if (inc.sono) colunas.push(['Sono', function (r) { return r.sono ? [r.sono.horas !== null && r.sono.horas !== undefined ? virgula(r.sono.horas) + ' h' : '', r.sono.acordou ? 'acordou ' + ACORDOU[r.sono.acordou] : ''].filter(Boolean).join(', ') : ''; }]);
      if (inc.cansaco) colunas.push(['Cansaço', function (r) { return r.cansaco === null || r.cansaco === undefined ? '' : String(r.cansaco); }]);
      if (inc.humor) colunas.push(['Humor', function (r) { return (r.humor || []).join(', ').toLowerCase(); }]);
      if (inc.obs) colunas.push(['Observação', function (r) { return r.observacao || ''; }]);
      html += '<h2>Dia a dia</h2><table><thead><tr>' + colunas.map(function (c) { return '<th scope="col">' + c[0] + '</th>'; }).join('') + '</tr></thead><tbody>'
        + regs.map(function (r) { return '<tr>' + colunas.map(function (c) { return '<td>' + texto(c[1](r)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
    }
    var h = paraData(H.hoje);
    html += '<p class="rel-rodape">Gerado em ' + h.getDate() + ' de ' + MESES[h.getMonth()] + ' de ' + h.getFullYear() + '. Os dados foram anotados pela própria pessoa. O app mostra o que andou junto com a dor e não diz o que causou.</p>';
    $('#relatorio').innerHTML = html;
  }
  function gerarPdf() {
    montarRelatorio();
    window.print();
  }
  $('#gerar-pdf').addEventListener('click', gerarPdf);

  // ---------- CSV com todos os registros ----------
  function baixarCsv() {
    var campos = ['data', 'dor_do_dia', 'medidas', 'regioes', 'humor', 'sono_horas', 'acordou', 'cansaco', 'clima', 'observacao'];
    var aspas = function (v) { v = v === null || v === undefined ? '' : String(v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var linhas = H.registros.map(function (r) {
      return [
        r.data, dorDe(r), r.dor.map(function (m) { return m.valor + (m.hora ? ' ' + m.hora : ''); }).join(' | '),
        Object.keys(r.regioes || {}).map(function (id) { return window.REGIOES.nomes[id] + ' ' + r.regioes[id]; }).join(' | '),
        (r.humor || []).join(' | '),
        r.sono && r.sono.horas !== null && r.sono.horas !== undefined ? String(r.sono.horas).replace('.', ',') : '',
        r.sono && r.sono.acordou ? ACORDOU[r.sono.acordou] : '',
        r.cansaco === null || r.cansaco === undefined ? '' : r.cansaco,
        r.clima ? r.clima.condicao + ' ' + r.clima.temperatura + '°' : '',
        r.observacao || '',
      ].map(aspas).join(';');
    });
    // ; e BOM: abre certo no Excel em português
    var arquivo = new Blob(['﻿' + [campos.join(';')].concat(linhas).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(arquivo);
    a.download = 'registros-' + H.hoje + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  $('#baixar-csv').addEventListener('click', baixarCsv);

  // ---------- apagar: confirmação digitando "apagar" ----------
  var dialogo = $('#confirmar');
  var origem = null;
  var tipo = null;
  function abrirConfirmacao(qual, botao) {
    tipo = qual;
    origem = botao;
    var n = H.registros.length;
    var registros = n === 1 ? 'O dia de registro some' : 'Os ' + n + ' dias de registros somem';
    $('#confirmar-t').textContent = qual === 'conta' ? 'Apagar a conta?' : 'Apagar todos os registros?';
    $('#confirmar-d').textContent = qual === 'conta'
      ? (n ? 'A conta e os ' + (n === 1 ? 'registros somem' : n + ' dias de registros somem') : 'A conta some') + ' para sempre. Não dá para desfazer. Depois, você volta para a tela de Entrar.'
      : registros + ' para sempre. Não dá para desfazer. A conta continua, e Início, Histórico e Padrões ficam vazios até o próximo registro.';
    $('.confirmar-copia').hidden = !n;
    $('#confirmar-ok').textContent = qual === 'conta' ? 'Apagar a conta' : 'Apagar registros';
    $('#confirmar-ok').disabled = true;
    $('#confirmar-texto').value = '';
    dialogo.showModal();
    window.movimento.mostrarCamada(dialogo);
    $('#confirmar-t').focus();
  }
  function fecharConfirmacao() {
    return window.movimento.esconderCamada(dialogo).then(function () {
      dialogo.close();
      dialogo.hidden = false;
      if (origem) origem.focus();
    });
  }
  $$('[data-apagar]').forEach(function (b) {
    b.addEventListener('click', function () { abrirConfirmacao(b.dataset.apagar, b); });
  });
  $('#confirmar-texto').addEventListener('input', function () {
    $('#confirmar-ok').disabled = this.value.trim().toLowerCase() !== 'apagar';
  });
  $('[data-voltar]').addEventListener('click', fecharConfirmacao);
  dialogo.addEventListener('cancel', function (e) { e.preventDefault(); fecharConfirmacao(); }); // Esc = Voltar, com a saída animada
  dialogo.addEventListener('click', function (e) { if (e.target === dialogo) fecharConfirmacao(); }); // clique no véu
  $('[data-copia="csv"]').addEventListener('click', baixarCsv);
  $('[data-copia="pdf"]').addEventListener('click', function () {
    if ($('#gerar-pdf').disabled) { window.aviso.mostrar('Escolha o que entra no relatório em Seus dados.'); return; }
    gerarPdf();
  });

  // apaga o que este navegador guardou do paciente (rascunhos, achados, lembrete…)
  function limparNavegador(tudo) {
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (k.indexOf('fibrosync:') !== 0) return;
        var doPaciente = k.indexOf(':' + pacienteId + ':') !== -1 || k.slice(-(':' + pacienteId).length) === ':' + pacienteId;
        if (!doPaciente) return;
        if (!tudo && k.indexOf('fibrosync:lembrete') === 0) return; // apagar registros mantém as preferências
        localStorage.removeItem(k);
      });
    } catch (e) { /* sem armazenamento */ }
  }

  $('#confirmar-form').addEventListener('submit', function (e) {
    e.preventDefault();
    if ($('#confirmar-ok').disabled) return;
    var botao = $('#confirmar-ok');
    botao.disabled = true;
    botao.setAttribute('aria-busy', 'true');
    var conta = tipo === 'conta';
    var pedido = pedir('DELETE', conta ? '/api/conta' : '/api/conta/registros');
    window.movimento.esperar(pedido, function () { botao.textContent = 'Apagando…'; })
      .then(function () {
        limparNavegador(conta);
        if (conta) {
          try { sessionStorage.setItem('fibrosync:aviso', 'Conta apagada.'); } catch (erro) { /* sem armazenamento */ }
          window.location.href = '../entrar/';
          return;
        }
        H.registros = [];
        H.primeiroRegistro = null;
        botao.removeAttribute('aria-busy');
        fecharConfirmacao().then(function () { window.aviso.mostrar('Registros apagados. A conta continua.'); });
      })
      .catch(function (erro) {
        botao.disabled = false;
        botao.removeAttribute('aria-busy');
        botao.textContent = conta ? 'Apagar a conta' : 'Apagar registros';
        window.aviso.mostrar(erro.message);
      });
  });

  // ---------- carregar ----------
  Promise.all([
    pedir('GET', '/api/conta'),
    pedir('GET', '/api/conta/preferencias'),
    pedir('GET', '/api/historico'),
  ]).then(function (r) {
    P = r[0].paciente;
    prefs = r[1].preferencias;
    H = r[2];
    guardado.gravar('fibrosync:lembrete:' + pacienteId, prefs.lembrete);
    desenharLembrete();
    desenharClima();
    desenharPeriodo();
    podeGerar();
    // vindo de uma sugestão do Início ou de um link para uma seção
    if (location.hash) { var s = document.getElementById(location.hash.slice(1)); if (s) s.scrollIntoView(); }
  }).catch(function () {
    window.aviso.mostrar('Não deu para carregar as configurações. Tente de novo em instantes.');
  });
})();
