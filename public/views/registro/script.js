// Registro do dia (protótipo aprovado em 14/11/2026: redesign/revisao/telas/registro/02-prototipo.html).
// Precisa de movimento.js, aviso.js, campo.js, regua.js, humor.js, corpo-regioes.js, corpo.js e calendario.js.
//
// - Abre o dia de hoje; ?data=AAAA-MM-DD abre outro dia (até 7 dias atrás dá para preencher e
//   editar; antes disso, só leitura). A conta é a da sessão.
// - O rascunho é guardado em silêncio no navegador a cada mudança; sair com algo preenchido
//   abre o aviso de rascunho. Nada expira enquanto a pessoa preenche.
// - Salvar grava em POST /api/registros e volta ao Início. Aberto pelo Histórico (?volta=historico),
//   volta ao Histórico com o mesmo dia aberto; aberto por Padrões (?volta=padroes), volta a Padrões.
(function () {
  var parametros = new URLSearchParams(window.location.search);
  var pacienteId = Number((document.cookie.match(/(?:^|; )fibrosync_paciente=(\d+)/) || [])[1]) || 0; // só nomeia o que fica no navegador; a API usa a sessão
  // aberto pelo Histórico ou por Padrões, volta para lá ao salvar (29/11/2026)
  var volta = ['historico', 'padroes'].indexOf(parametros.get('volta')) !== -1 ? parametros.get('volta') : null;
  // Padrões manda o período em que estava, para voltar nele
  var periodoDePadroes = {};
  if (volta === 'padroes') ['periodo', 'ano', 'mes'].forEach(function (k) { if (parametros.has(k)) periodoDePadroes[k] = parametros.get(k); });
  var DIAS_EDITAVEIS = 7;

  var MESES = window.calendario.MESES;
  var SEMANA = window.calendario.SEMANA;
  var iso = window.calendario.iso;
  var maiuscula = function (texto) { return texto.charAt(0).toUpperCase() + texto.slice(1); };

  // ---------- o dia ----------
  var hoje = iso(new Date());
  var pedida = parametros.get('data');
  var dia = pedida && /^\d{4}-\d{2}-\d{2}$/.test(pedida) && pedida <= hoje ? pedida : hoje;
  var ehHoje = dia === hoje;
  var leitura = diasEntre(dia, hoje) > DIAS_EDITAVEIS;

  function paraData(texto) {
    var p = texto.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function diasEntre(de, ate) {
    return Math.round((paraData(ate) - paraData(de)) / 86400000);
  }
  function horaAgora() {
    var agora = new Date();
    return String(agora.getHours()).padStart(2, '0') + ':' + String(agora.getMinutes()).padStart(2, '0');
  }
  // '09:00' -> '9h' · '15:02' -> '15h02'
  function horaCurta(hora) {
    var p = hora.split(':');
    return Number(p[0]) + 'h' + (p[1] === '00' ? '' : p[1]);
  }

  // monta o endereço de outra tela (com busca, se houver)
  function endereco(caminho, extras) {
    var url = new URL(caminho, window.location.href);
    // trocar de dia aqui dentro não perde para onde voltar
    if (volta && caminho === './') {
      url.searchParams.set('volta', volta);
      Object.keys(periodoDePadroes).forEach(function (k) { url.searchParams.set(k, periodoDePadroes[k]); });
    }
    Object.keys(extras || {}).forEach(function (k) { url.searchParams.set(k, extras[k]); });
    return url.pathname + url.search;
  }

  // ---------- estado ----------
  function vazio() {
    return { dor: null, horaDor: null, antes: [], regioes: {}, humor: [], horas: '', acordou: null, deitou: '', levantou: '', acordes: '', cansaco: null, obs: '' };
  }
  var S = vazio();
  var salvo = false;   // o dia já tem registro no servidor
  var mudou = false;   // há mudança que ainda não foi salva

  var $ = function (s) { return document.querySelector(s); };
  var main = $('.registro');

  // ---------- componentes ----------
  $('[data-segs="dor"]').innerHTML = window.regua.segmentos('dor');
  $('[data-segs="cansaco"]').innerHTML = window.regua.segmentos('cansaco');

  var reguaDor = window.regua.ligar($('#dor'), {
    vazia: 'Escolha um número',
    aoMudar: function (v) {
      S.dor = v;
      S.horaDor = null; // medida nova: a hora é a de quando salvar
      mexeu();
      desenharAntes();
    },
  });
  var reguaCansaco = window.regua.ligar($('#cansaco'), {
    vazia: 'Opcional',
    aoMudar: function (v) { S.cansaco = v; mexeu(); },
  });
  var humor = window.humorLista.ligar($('#humor'), {
    aoMudar: function (lista) { S.humor = lista; mexeu(); limparDoHumor(); },
  });
  // "Limpar" do Humor (03/12/2026), como o da régua: aparece só com algo marcado, no lugar da dica;
  // desmarca tudo sem mola e devolve o foco ao primeiro humor
  function limparDoHumor() {
    var mostra = S.humor.length > 0 && !$('#humor input').disabled;
    $('#humor-limpar').hidden = !mostra;
    $('#humor-nota').hidden = mostra;
  }
  $('#humor-limpar').addEventListener('click', function () {
    S.humor = [];
    humor.definir([]);
    mexeu();
    limparDoHumor();
    $('#humor input').focus();
  });
  var mapa = window.corpo.ligar($('#mapa'), {
    aoMudar: function (regioes) { S.regioes = regioes; mexeu(); },
  });

  // ---------- medidas anteriores do dia ----------
  // "Antes hoje: 4 às 9h" + "Nova medida de dor" (Registro, 2ª checagem de 14/11)
  function desenharAntes() {
    var caixa = $('#antes');
    var mostrar = S.antes.length > 0 || (salvo && S.dor !== null);
    caixa.hidden = !mostrar;
    if (!mostrar) return;
    caixa.innerHTML = '';
    if (S.antes.length) {
      var rotulo = document.createElement('span');
      rotulo.className = 'registro-antes-rotulo';
      rotulo.textContent = 'Antes hoje:';
      caixa.appendChild(rotulo);
    }
    S.antes.forEach(function (medida, i) {
      var item = document.createElement('span');
      item.className = 'registro-medida';
      var texto = medida.hora ? ' às ' + horaCurta(medida.hora) : '';
      item.innerHTML = '<b>' + medida.valor + '</b>' + texto
        + '<button type="button" class="registro-apagar" aria-label="Apagar a medida ' + medida.valor + texto + '">'
        + '<span class="icone icone-sm" style="--icone: url(../../assets/icones/fechar.svg)" aria-hidden="true"></span></button>';
      item.querySelector('button').addEventListener('click', function () {
        var tirada = S.antes.splice(i, 1)[0];
        mexeu();
        desenharAntes();
        window.aviso.mostrar('Medida ' + tirada.valor + texto + ' apagada.', {
          desfazer: function () {
            S.antes.push(tirada);
            S.antes.sort(function (a, b) { return (a.hora || '').localeCompare(b.hora || ''); });
            mexeu();
            desenharAntes();
          },
        });
      });
      caixa.appendChild(item);
    });
    var nova = document.createElement('button');
    nova.type = 'button';
    nova.className = 'btn btn-quiet';
    nova.textContent = 'Nova medida de dor';
    nova.addEventListener('click', novaMedida);
    caixa.appendChild(nova);
  }

  // a medida atual vai para "Antes hoje" e a régua fica livre para a próxima
  function novaMedida() {
    if (S.dor !== null) S.antes.push({ valor: S.dor, hora: S.horaDor || (ehHoje ? horaAgora() : null) });
    S.dor = null;
    S.horaDor = null;
    reguaDor.limpar();
    mexeu();
    desenharAntes();
    $('#dor input').focus();
  }

  // ---------- sono e observação ----------
  var horas = $('#horas');
  var acordes = $('#acordes');
  function numero(texto) {
    return Number(String(texto).replace(',', '.'));
  }
  window.campo.validarAoSair(horas, function (valor) {
    if (!valor) return '';
    var n = numero(valor);
    return Number.isFinite(n) && n >= 0 && n <= 16 && Number.isInteger(n * 2) ? '' : 'Escreva de 0 a 16 horas, de meia em meia (como 6 ou 7,5).';
  });
  window.campo.validarAoSair(acordes, function (valor) {
    if (!valor) return '';
    var n = Number(valor);
    return Number.isInteger(n) && n >= 0 && n <= 20 ? '' : 'Escreva um número inteiro de 0 a 20.';
  });
  [['horas', horas], ['deitou', $('#deitou')], ['levantou', $('#levantou')], ['acordes', acordes], ['obs', $('#obs')]].forEach(function (par) {
    par[1].addEventListener('input', function () { S[par[0]] = par[1].value; mexeu(); });
  });
  document.querySelectorAll('#acordou input').forEach(function (radio) {
    radio.addEventListener('change', function () { S.acordou = radio.value; mexeu(); });
    // clicar de novo no escolhido desmarca (o campo é opcional)
    radio.addEventListener('click', function () {
      if (radio.dataset.estava === 'sim') {
        radio.checked = false;
        S.acordou = null;
        mexeu();
      }
      document.querySelectorAll('#acordou input').forEach(function (r) { r.dataset.estava = r.checked ? 'sim' : ''; });
    });
  });

  // ---------- desenhar tudo a partir do estado ----------
  function desenhar() {
    reguaDor.definir(S.dor);
    reguaCansaco.definir(S.cansaco);
    humor.definir(S.humor);
    limparDoHumor();
    mapa.definir(S.regioes);
    horas.value = S.horas;
    acordes.value = S.acordes;
    $('#deitou').value = S.deitou;
    $('#levantou').value = S.levantou;
    $('#obs').value = S.obs;
    document.querySelectorAll('#acordou input').forEach(function (r) {
      r.checked = r.value === S.acordou;
      r.dataset.estava = r.checked ? 'sim' : '';
    });
    if (S.obs) $('#obs-mais').open = true;
    if (S.deitou || S.levantou || S.acordes) $('#sono-mais').open = true;
    desenharAntes();
    desenharPainel();
  }

  // ---------- painel "Hoje até agora" ----------
  var ITENS = [['dor', 'Dor', 'b-dor'], ['onde', 'Onde dói', 'b-onde'], ['humor', 'Humor', 'b-humor'], ['sono', 'Sono', 'b-sono'], ['cansaco', 'Cansaço', 'b-cansaco'], ['obs', 'Observação', 'b-obs']];
  function feito(k) {
    return {
      dor: S.dor !== null || S.antes.length > 0,
      onde: Object.keys(S.regioes).length > 0,
      humor: S.humor.length > 0,
      sono: S.horas !== '' || S.acordou !== null,
      cansaco: S.cansaco !== null,
      obs: S.obs.trim() !== '',
    }[k];
  }
  var MARCA = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';
  function desenharPainel() {
    var lista = $('#status');
    lista.innerHTML = ITENS.map(function (item) {
      var ok = feito(item[0]);
      return '<li><button type="button" class="' + (ok ? 'feito' : '') + '" data-ir="' + item[2] + '">'
        + '<span class="registro-marca">' + MARCA + '</span><span>' + item[1]
        + '<span class="visualmente-oculto">' + (ok ? ', preenchido' : ', em branco') + '</span></span></button></li>';
    }).join('');
    lista.querySelectorAll('[data-ir]').forEach(function (botao) {
      botao.addEventListener('click', function () { irAoBloco(botao.dataset.ir); });
    });

    var salvar = $('#salvar');
    if (salvar.getAttribute('aria-busy') === 'true') return;
    var temDor = feito('dor');
    salvar.disabled = !temDor || (salvo && !mudou);
    salvar.textContent = salvo && !mudou ? 'Tudo salvo' : salvo ? 'Salvar alterações' : 'Salvar registro';
    $('#porque').hidden = temDor || salvo;
    $('#limpar').hidden = salvo || !ITENS.some(function (item) { return feito(item[0]); });
  }

  function irAoBloco(id) {
    var bloco = document.getElementById(id);
    bloco.scrollIntoView({ behavior: window.movimento.reduzido() ? 'auto' : 'smooth', block: 'start' });
    var detalhes = bloco.querySelector('details');
    if (detalhes) detalhes.open = true;
    var alvo = bloco.querySelector('input:checked, input:not([type="radio"]):not([type="checkbox"]), input, select, textarea, summary');
    if (alvo) alvo.focus({ preventScroll: true });
  }

  // ---------- rascunho (salvo em silêncio no navegador) ----------
  var CHAVE = 'fibrosync:rascunho:' + pacienteId + ':' + dia;
  function algoPreenchido() {
    return ITENS.some(function (item) { return feito(item[0]); });
  }
  function guardarRascunho() {
    try {
      if (algoPreenchido() || salvo) localStorage.setItem(CHAVE, JSON.stringify(S));
      else localStorage.removeItem(CHAVE);
    } catch (e) { /* sem armazenamento: o rascunho só não sobrevive à página */ }
  }
  function lerRascunho() {
    try { return JSON.parse(localStorage.getItem(CHAVE)); } catch (e) { return null; }
  }
  function apagarRascunho() {
    try { localStorage.removeItem(CHAVE); } catch (e) { /* sem armazenamento */ }
  }

  function mexeu() {
    if (leitura) return;
    mudou = true;
    guardarRascunho();
    desenharPainel();
  }

  // ---------- limpar tudo ----------
  $('#limpar').addEventListener('click', function () {
    var antes = JSON.parse(JSON.stringify(S));
    S = vazio();
    mudou = false;
    apagarRascunho();
    desenhar();
    window.aviso.mostrar('Registro limpo.', {
      desfazer: function () {
        S = antes;
        desenhar();
        mexeu();
      },
    });
  });

  // ---------- salvar ----------
  function paraEnviar() {
    var dor = S.antes.slice();
    if (S.dor !== null) dor.push({ valor: S.dor, hora: S.horaDor || (ehHoje ? horaAgora() : null) });
    var temSono = S.horas !== '' || S.acordou !== null || S.deitou || S.levantou || S.acordes !== '';
    return {
      data: dia,
      dor: dor,
      regioes: S.regioes,
      humor: S.humor,
      sono: temSono ? {
        horas: S.horas === '' ? null : numero(S.horas),
        acordou: S.acordou,
        deitou: S.deitou || null,
        levantou: S.levantou || null,
        acordes: S.acordes === '' ? null : Number(S.acordes),
      } : null,
      cansaco: S.cansaco,
      observacao: S.obs,
    };
  }

  $('#registro').addEventListener('submit', function (e) {
    e.preventDefault();
    if (leitura || !feito('dor')) return;
    if (!window.campo.validarFormulario($('#registro'))) {
      $('#sono-mais').open = $('#sono-mais').open || acordes.getAttribute('aria-invalid') === 'true';
      return;
    }
    var botao = $('#salvar');
    var editando = salvo;
    botao.disabled = true;
    botao.setAttribute('aria-busy', 'true');
    var pedido = fetch('/api/registros', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(paraEnviar()),
    }).then(function (resposta) {
      return resposta.json().catch(function () { return {}; }).then(function (corpo) {
        if (!resposta.ok) throw new Error(corpo.error || '');
        return corpo;
      });
    });
    window.movimento.esperar(pedido, function () { botao.textContent = 'Salvando…'; })
      .then(function () {
        apagarRascunho();
        mudou = false;
        // o Início (ou o Histórico) mostra este aviso ao chegar
        try { sessionStorage.setItem('fibrosync:aviso', editando ? 'Alterações salvas.' : 'Registro salvo.'); } catch (erro) { /* sem armazenamento */ }
        window.location.href = volta === 'historico' ? endereco('../historico/', { dia: dia })
          : volta === 'padroes' ? endereco('../padroes/', periodoDePadroes) : endereco('../inicio/');
      })
      .catch(function (erro) {
        botao.removeAttribute('aria-busy');
        desenharPainel();
        window.aviso.mostrar(erro.message || 'Não deu para salvar. Tente de novo em instantes.');
      });
  });

  // ---------- sair com algo preenchido: aviso de rascunho ----------
  var dialogo = $('#sair');
  var destino = null;
  function resumo() {
    var n = Object.keys(S.regioes).length;
    return [
      S.dor !== null && 'Dor ' + S.dor,
      n && n + (n > 1 ? ' regiões' : ' região'),
      S.humor.length && 'Humor',
      (S.horas !== '' || S.acordou) && (S.horas !== '' ? 'Sono · ' + S.horas + ' h' : 'Sono'),
      S.cansaco !== null && 'Cansaço ' + S.cansaco,
      S.obs.trim() && 'Observação',
    ].filter(Boolean);
  }
  function abrirDialogo(para) {
    destino = para;
    var itens = $('#sair-itens');
    itens.innerHTML = '';
    resumo().forEach(function (texto) {
      var li = document.createElement('li');
      li.textContent = texto;
      itens.appendChild(li);
    });
    dialogo.showModal();
    window.movimento.mostrarCamada(dialogo);
  }
  function fecharDialogo() {
    return window.movimento.esconderCamada(dialogo).then(function () {
      dialogo.close();
      dialogo.hidden = false;
    });
  }
  function sair(para) {
    if (mudou && !leitura && algoPreenchido()) abrirDialogo(para);
    else window.location.href = para;
  }
  dialogo.addEventListener('cancel', function (e) {
    e.preventDefault(); // Esc = Voltar, com a saída animada
    fecharDialogo();
  });
  dialogo.addEventListener('click', function (e) {
    var acao = e.target.closest('[data-acao]');
    if (!acao) return;
    var qual = acao.dataset.acao;
    if (qual === 'voltar') return fecharDialogo();
    if (qual === 'descartar') {
      // guardado à parte: o Início novo poderá oferecer "Desfazer" (aviso de rascunho, 14/11)
      try { localStorage.setItem(CHAVE + ':descartado', JSON.stringify(S)); } catch (erro) { /* sem armazenamento */ }
      apagarRascunho();
    }
    // "Guardar rascunho": ele já está guardado; só sai
    mudou = false;
    window.location.href = destino;
  });
  document.querySelectorAll('[data-sair]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return; // abrir em outra aba não sai daqui
      e.preventDefault();
      sair(endereco(link.getAttribute('href')));
    });
  });

  // ---------- trocar dia: calendário menor num balão ----------
  var trocar = $('#trocar');
  var balao = $('#seletor');
  var cal = null;
  function abrirBalao() {
    balao.hidden = false;
    trocar.setAttribute('aria-expanded', 'true');
    window.movimento.mostrarCamada(balao);
    if (!cal) {
      cal = window.calendario.ligar(balao, {
        hoje: hoje,
        selecionado: dia,
        compacto: true,
        podeEscolher: function (d) { return diasEntre(d, hoje) <= DIAS_EDITAVEIS; },
        carregarMes: function (ano, mes) {
          var de = iso(new Date(ano, mes, 1));
          var ate = iso(new Date(ano, mes + 1, 0));
          return fetch('/api/registros?de=' + de + '&ate=' + ate)
            .then(function (r) { return r.ok ? r.json() : { registros: [] }; })
            .then(function (corpo) {
              var mapaDores = {};
              corpo.registros.forEach(function (r) {
                mapaDores[r.data] = Math.max.apply(null, r.dor.map(function (m) { return m.valor; }));
              });
              return mapaDores;
            });
        },
        aoEscolher: function (d) {
          fecharBalao(false);
          if (d !== dia) sair(endereco('./', { data: d }));
        },
      });
    }
    cal.focar();
  }
  function fecharBalao(devolverFoco) {
    if (balao.hidden) return;
    trocar.setAttribute('aria-expanded', 'false');
    window.movimento.esconderCamada(balao);
    if (devolverFoco !== false) trocar.focus();
  }
  trocar.addEventListener('click', function () {
    if (balao.hidden) abrirBalao();
    else fecharBalao();
  });
  balao.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') fecharBalao();
  });
  document.addEventListener('pointerdown', function (e) {
    if (!balao.hidden && !balao.contains(e.target) && e.target !== trocar && !trocar.contains(e.target)) fecharBalao(false);
  });

  // ---------- cabeçalho ----------
  function cabecalho(salvoEm) {
    var d = paraData(dia);
    var semana = SEMANA[d.getDay()];
    $('#titulo').textContent = ehHoje
      ? 'Hoje, ' + semana + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()]
      : maiuscula(semana) + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()];
    var anterior = SEMANA[(d.getDay() + 6) % 7];
    $('#noite').textContent = 'Noite de ' + anterior + ' para ' + semana;

    var sub = $('#sub');
    if (salvoEm) {
      var quando = new Date(salvoEm);
      sub.textContent = 'Salvo às ' + horaCurta(String(quando.getHours()).padStart(2, '0') + ':' + String(quando.getMinutes()).padStart(2, '0'));
    } else if (!ehHoje && !salvo && !leitura) {
      sub.textContent = 'Preenchendo um dia anterior';
    } else {
      sub.textContent = '';
    }
    sub.hidden = !sub.textContent;
    trocar.hidden = ehHoje || leitura; // como no protótipo: só ao preencher outro dia
  }

  function aplicarLeitura() {
    main.classList.add('so-leitura');
    $('#leitura').hidden = false;
    $('#dor').disabled = true;
    $('#cansaco').disabled = true;
    humor.desabilitar(true);
    limparDoHumor();
    mapa.desabilitar(true);
    document.querySelectorAll('#acordou input').forEach(function (r) { r.disabled = true; });
    [horas, acordes, $('#deitou'), $('#levantou'), $('#obs')].forEach(function (campo) { campo.readOnly = true; });
  }

  // ---------- carregar ----------
  function doRegistro(registro) {
    var medidas = registro.dor.slice();
    var atual = medidas.pop();
    var sono = registro.sono || {};
    return {
      dor: atual ? atual.valor : null,
      horaDor: atual ? atual.hora : null,
      antes: medidas,
      regioes: registro.regioes || {},
      humor: registro.humor || [],
      horas: sono.horas === null || sono.horas === undefined ? '' : String(sono.horas).replace('.', ','),
      acordou: sono.acordou || null,
      deitou: sono.deitou || '',
      levantou: sono.levantou || '',
      acordes: sono.acordes === null || sono.acordes === undefined ? '' : String(sono.acordes),
      cansaco: registro.cansaco,
      obs: registro.observacao || '',
    };
  }

  cabecalho(null);
  if (leitura) aplicarLeitura();
  desenhar();

  fetch('/api/registros/' + dia)
    .then(function (resposta) {
      if (!resposta.ok) throw new Error();
      return resposta.json().then(function (corpo) { return corpo.registro; });
    })
    .then(function (registro) {
      if (registro) {
        salvo = true;
        S = doRegistro(registro);
      }
      var rascunho = leitura ? null : lerRascunho();
      if (rascunho) {
        S = Object.assign(vazio(), rascunho);
        mudou = true;
      }
      cabecalho(registro && registro.salvoEm);
      desenhar();
      // "Nova medida de dor" no Início abre o Registro com ?nova=1
      if (parametros.has('nova') && salvo && !leitura && !rascunho) novaMedida();
    })
    .catch(function () {
      var rascunho = leitura ? null : lerRascunho();
      if (rascunho) {
        S = Object.assign(vazio(), rascunho);
        mudou = true;
        desenhar();
      }
      window.aviso.mostrar('Não deu para carregar o registro deste dia. Tente de novo em instantes.');
    });
})();
