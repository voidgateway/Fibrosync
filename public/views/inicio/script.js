// Início (protótipo aprovado em 17/11/2026: redesign/revisao/telas/inicio/02-prototipo.html).
// Precisa de movimento.js, aviso.js e corpo-regioes.js antes.
//
// Os dados vêm de GET /api/inicio. A conta é a da sessão.
// O que é só deste navegador fica no localStorage: o rascunho do Registro, o 👍/👎 dos achados,
// a sugestão da vez e se a dica de "poucos dados" já apareceu.
(function () {
  var parametros = new URLSearchParams(window.location.search);
  var pacienteId = Number((document.cookie.match(/(?:^|; )fibrosync_paciente=(\d+)/) || [])[1]) || 0; // só nomeia o que fica no navegador; a API usa a sessão

  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  var SEM3 = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  var $ = function (s) { return document.querySelector(s); };
  var maiuscula = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
  var virgula = function (v) { return String(Math.round(v * 10) / 10).replace('.', ','); };
  function paraData(texto) {
    var p = texto.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function icone(nome, classe) {
    return '<span class="icone' + (classe ? ' ' + classe : '') + '" style="--icone: url(../../assets/icones/' + nome + '.svg)" aria-hidden="true"></span>';
  }
  function texto(t) {
    var span = document.createElement('span');
    span.textContent = t;
    return span.innerHTML;
  }

  // monta o endereço de outra tela (com busca e #seção, se houver)
  function endereco(caminho, extras) {
    var url = new URL(caminho, window.location.href);
    Object.keys(extras || {}).forEach(function (k) { url.searchParams.set(k, extras[k]); });
    return url.pathname + url.search + url.hash;
  }

  // armazenamento que pode faltar (aba anônima, bloqueio): a tela continua funcionando
  var guardado = {
    ler: function (chave, area) {
      try { return JSON.parse((area || localStorage).getItem(chave)); } catch (e) { return null; }
    },
    gravar: function (chave, valor, area) {
      try { (area || localStorage).setItem(chave, JSON.stringify(valor)); } catch (e) { /* sem armazenamento */ }
    },
    tirar: function (chave, area) {
      try { (area || localStorage).removeItem(chave); } catch (e) { /* sem armazenamento */ }
    },
  };

  var D = null;        // a resposta de /api/inicio
  var rascunho = null; // o rascunho de hoje, guardado pelo Registro

  // ---------- hoje ----------
  function itensDoRegistro(r) {
    var itens = [];
    if (r.dor !== null && r.dor !== undefined) itens.push(['Dor', r.dor]);
    if (r.humor && r.humor.length) itens.push(['Humor', r.humor.map(function (h) { return h.toLowerCase(); }).join(', ')]);
    if (r.sono !== null && r.sono !== undefined && r.sono !== '') itens.push(['Sono', virgula(r.sono) + ' h']);
    if (r.cansaco !== null && r.cansaco !== undefined) itens.push(['Cansaço', r.cansaco]);
    return '<ul class="hoje-itens" role="list">' + itens.map(function (i) { return '<li>' + i[0] + ' <b>' + texto(String(i[1])) + '</b></li>'; }).join('') + '</ul>';
  }

  function desenharHoje() {
    var caixa = $('#hoje');
    var feito = D.registroDeHoje;
    caixa.classList.toggle('feito', !!feito);
    if (feito) {
      var quando = feito.salvoEm ? new Date(feito.salvoEm) : null;
      var titulo = quando ? 'Salvo às ' + quando.getHours() + 'h' + (quando.getMinutes() ? String(quando.getMinutes()).padStart(2, '0') : '') : 'Registrado hoje';
      caixa.innerHTML = '<div><h2><span class="hoje-ok">' + icone('confirmar') + '</span>' + titulo + '</h2>'
        + itensDoRegistro({
          dor: Math.max.apply(null, feito.dor.map(function (m) { return m.valor; })),
          humor: feito.humor,
          sono: feito.sono ? feito.sono.horas : null,
          cansaco: feito.cansaco,
        }).replace('role="list"', 'role="list" aria-label="Registro de hoje"')
        + '</div><div class="hoje-acoes">'
        + '<a class="btn btn-secondary" href="' + endereco('../registro/') + '">Ver o registro de hoje</a>'
        + '<a class="btn btn-quiet" href="' + endereco('../registro/', { nova: 1 }) + '">Nova medida de dor</a></div>';
      return;
    }
    if (rascunho) {
      caixa.innerHTML = '<div><h2>O registro de hoje ficou pela metade</h2>'
        + itensDoRegistro({ dor: rascunho.dor, humor: rascunho.humor, sono: rascunho.horas === '' ? null : Number(String(rascunho.horas).replace(',', '.')), cansaco: rascunho.cansaco })
          .replace('role="list"', 'role="list" aria-label="Já preenchido"')
        + '</div><div class="hoje-acoes"><a class="btn btn-primary" href="' + endereco('../registro/') + '">' + icone('registrar') + 'Continuar o registro</a></div>';
      return;
    }
    caixa.innerHTML = '<div><h2>Você ainda não registrou hoje</h2><p class="hoje-sub">Leva menos de um minuto. Só a dor é obrigatória.</p></div>'
      + '<div class="hoje-acoes"><a class="btn btn-primary" href="' + endereco('../registro/') + '">' + icone('registrar') + 'Registrar hoje</a></div>';
  }

  // ---------- a semana: dois gráficos com os mesmos dias, um eixo cada ----------
  var EIXO = 48;
  function desenharSemana() {
    var dias = D.semana;
    var comeco = D.primeiroRegistro;
    var dorRascunho = rascunho && rascunho.dor !== null ? rascunho.dor : null;
    var sonoRascunho = rascunho && rascunho.horas !== '' ? Number(String(rascunho.horas).replace(',', '.')) : null;
    var host = $('#grafico-dor');
    // o mesmo --grafico-eixo do CSS (--space-7; --space-6 no celular)
    EIXO = parseFloat(getComputedStyle(host).getPropertyValue('--grafico-eixo')) || 48;
    var L = Math.round(host.clientWidth) || 1000;
    var COL = (L - EIXO) / 7;
    var cx = function (i) { return EIXO + COL * i + COL / 2; };
    var largura = Math.min(56, COL * 0.46);

    // dor do dia
    var A1 = 170;
    var y1 = function (v) { return A1 - 8 - (A1 - 16) * v / 10; };
    var g = [0, 5, 10].map(function (v) {
      return '<line class="linha-guia" x1="' + EIXO + '" x2="' + L + '" y1="' + y1(v) + '" y2="' + y1(v) + '"/>'
        + '<text class="eixo" x="' + (EIXO - 10) + '" y="' + (y1(v) + 4) + '" text-anchor="end">' + v + '</text>';
    }).join('');
    dias.forEach(function (d, i) {
      var hoje = i === 6;
      if (!comeco || d.data < comeco) {
        // antes do primeiro registro: nada (sem tracejado); hoje sem nada ainda diz "ainda não"
        if (hoje && dorRascunho === null) g += '<text class="rotulo" x="' + cx(i) + '" y="' + (y1(0) - 8) + '" text-anchor="middle">ainda não</text>';
        else if (!hoje) return;
      }
      if (d.dor === null && hoje && dorRascunho !== null) {
        var topoR = y1(dorRascunho);
        g += '<rect class="barra-rascunho" x="' + (cx(i) - largura / 2) + '" y="' + topoR + '" width="' + largura + '" height="' + (y1(0) - topoR) + '" rx="4"/>'
          + '<text class="rotulo" x="' + cx(i) + '" y="' + (topoR - 8) + '" text-anchor="middle">rascunho</text>';
        return;
      }
      if (d.dor === null && hoje) {
        if (comeco && d.data >= comeco) g += '<text class="rotulo" x="' + cx(i) + '" y="' + (y1(0) - 8) + '" text-anchor="middle">ainda não</text>';
        return;
      }
      if (d.dor === null) {
        g += '<rect class="barra-vazia" x="' + (cx(i) - largura / 2) + '" y="' + (y1(0) - 6) + '" width="' + largura + '" height="6" rx="2"/>';
        return;
      }
      var topo = y1(d.dor);
      g += '<path class="barra-dor" d="M' + (cx(i) - largura / 2) + ' ' + y1(0) + 'V' + (topo + 4) + 'q0-4 4-4h' + (largura - 8) + 'q4 0 4 4V' + y1(0) + 'Z"/>'
        + '<text class="valor" x="' + cx(i) + '" y="' + (topo - 8) + '" text-anchor="middle">' + d.dor + '</text>';
    });
    var nomes = dias.map(function (d, i) {
      var data = paraData(d.data);
      return i === 6 ? 'Hoje, ' + data.getDate() : maiuscula(SEMANA[data.getDay()]) + ', ' + data.getDate();
    });
    host.innerHTML = '<svg viewBox="0 0 ' + L + ' ' + A1 + '" style="height:' + A1 + 'px" aria-hidden="true">' + g + '</svg>'
      + '<div class="grafico-colunas"><span></span>' + dias.map(function (d, i) {
        var sono = d.sono === null ? '' : ', sono ' + virgula(d.sono) + ' h';
        var rotulo = nomes[i] + ': ' + (d.dor === null ? 'sem registro' : 'dor ' + d.dor + sono);
        return '<a href="' + endereco('../historico/', { dia: d.data }) + '" data-i="' + i + '" aria-label="' + rotulo + '"></a>';
      }).join('') + '</div>';

    // sono, de 0 a 10 h (Início, 2ª checagem)
    var A2 = 110;
    var y2 = function (v) { return A2 - 8 - (A2 - 16) * Math.min(10, v) / 10; };
    var s = [0, 4, 8].map(function (v) { // linhas do protótipo; a escala vai a 10 h
      return '<line class="linha-guia" x1="' + EIXO + '" x2="' + L + '" y1="' + y2(v) + '" y2="' + y2(v) + '"/>'
        + '<text class="eixo" x="' + (EIXO - 10) + '" y="' + (y2(v) + 4) + '" text-anchor="end">' + v + ' h</text>';
    }).join('');
    var trechos = [];
    var trecho = [];
    dias.forEach(function (d, i) {
      if (d.sono === null) { if (trecho.length) trechos.push(trecho); trecho = []; } else trecho.push(cx(i) + ',' + y2(d.sono));
    });
    if (trecho.length) trechos.push(trecho);
    trechos.forEach(function (t) { if (t.length > 1) s += '<polyline class="linha-sono" points="' + t.join(' ') + '"/>'; });
    dias.forEach(function (d, i) { if (d.sono !== null) s += '<circle class="ponto-sono" cx="' + cx(i) + '" cy="' + y2(d.sono) + '" r="5"/>'; });
    if (dias[6].sono === null && sonoRascunho !== null) s += '<circle class="ponto-sono vazado" cx="' + cx(6) + '" cy="' + y2(sonoRascunho) + '" r="5"/>';
    $('#grafico-sono').innerHTML = '<svg viewBox="0 0 ' + L + ' ' + A2 + '" style="height:' + A2 + 'px" aria-hidden="true">' + s + '</svg>';

    $('#dias').innerHTML = '<span></span>' + dias.map(function (d, i) {
      return i === 6 ? '<span class="agora">hoje</span>' : '<span>' + SEM3[paraData(d.data).getDay()] + '</span>';
    }).join('');

    // dica ao passar ou focar
    host.querySelectorAll('.grafico-colunas a').forEach(function (a) {
      var i = Number(a.dataset.i);
      var d = dias[i];
      function mostrar() {
        esconderDica();
        var dica = document.createElement('div');
        dica.className = 'dica';
        var corpo = d.dor !== null ? 'Dor ' + d.dor + (d.sono === null ? '' : ' · Sono ' + virgula(d.sono) + ' h')
          : i === 6 && dorRascunho !== null ? 'Rascunho: dor ' + dorRascunho + (sonoRascunho === null ? '' : ' · sono ' + virgula(sonoRascunho) + ' h')
            : 'Sem registro';
        dica.innerHTML = '<b>' + nomes[i] + '</b><br>' + corpo;
        host.appendChild(dica);
        var r = a.getBoundingClientRect();
        var h = host.getBoundingClientRect();
        dica.style.left = (r.left - h.left + r.width / 2) + 'px';
        dica.style.top = (d.dor === null ? A1 - 12 : y1(d.dor)) + 'px';
      }
      a.addEventListener('mouseenter', mostrar);
      a.addEventListener('focus', mostrar);
      a.addEventListener('mouseleave', esconderDica);
      a.addEventListener('blur', esconderDica);
    });

    // linha do cabeçalho: dias registrados e a comparação com a semana passada
    var comDor = dias.filter(function (d) { return d.dor !== null; });
    $('#semana-dias').textContent = comDor.length + ' de 7 dias registrados' + (dias[6].dor === null && dorRascunho !== null ? ' · hoje em rascunho' : '') + ' ·';
    var media = comDor.length ? comDor.reduce(function (s2, d) { return s2 + d.dor; }, 0) / comDor.length : null;
    var cmp = '';
    if (media !== null && D.dorMediaSemanaPassada !== null) {
      var dif = Math.round((media - D.dorMediaSemanaPassada) * 10) / 10;
      cmp = 'Dor média ' + virgula(media) + ', ' + (dif === 0 ? 'igual à semana passada'
        : virgula(Math.abs(dif)) + (Math.abs(dif) === 1 ? ' ponto ' : ' pontos ') + (dif > 0 ? 'acima' : 'abaixo') + ' da semana passada');
    } else if (media !== null) {
      cmp = 'Dor média ' + virgula(media) + ' · ainda sem semana anterior para comparar';
    }
    $('#semana-comparacao').textContent = cmp;
    $('#semana-comparacao').hidden = !cmp;

    // tabela (caminho de teclado e leitor de tela)
    $('#tabela').innerHTML = '<table class="tabela"><caption class="visualmente-oculto">Dor e sono por dia nesta semana</caption>'
      + '<thead><tr><th scope="col">Dia</th><th scope="col">Dor do dia</th><th scope="col">Sono</th></tr></thead><tbody>'
      + dias.map(function (d, i) {
        return '<tr><td>' + nomes[i] + '</td><td>' + (d.dor === null ? 'sem registro' : d.dor) + '</td><td>' + (d.sono === null ? '—' : virgula(d.sono) + ' h') + '</td></tr>';
      }).join('') + '</tbody></table>';
  }
  function esconderDica() {
    document.querySelectorAll('.dica').forEach(function (d) { d.remove(); });
  }
  $('#ver-tabela').addEventListener('click', function () {
    var tabela = $('#tabela');
    tabela.hidden = !tabela.hidden;
    this.setAttribute('aria-expanded', String(!tabela.hidden));
    this.textContent = tabela.hidden ? 'Ver em tabela' : 'Esconder tabela';
    // ao abrir, a tela rola até a tabela (03/12/2026); com "reduzir movimento", salta direto. O foco fica no botão.
    if (!tabela.hidden) tabela.scrollIntoView({ behavior: window.movimento.reduzido() ? 'auto' : 'smooth', block: 'start' });
  });
  var redimensionar;
  window.addEventListener('resize', function () {
    clearTimeout(redimensionar);
    redimensionar = setTimeout(function () { if (D) desenharSemana(); }, 120);
  });

  // ---------- achado ----------
  var CHAVE_ACHADOS = 'fibrosync:achados:' + pacienteId;
  var avaliacoes = guardado.ler(CHAVE_ACHADOS) || { gostei: [], dispensados: [] };
  var mensagemAchado = '';
  var ultimoAchado = null;

  function desenharAchado() {
    var caixa = $('#achado');
    var a = D.achados;
    if (a.faltam > 0) {
      var n = a.diasNoPeriodo;
      caixa.hidden = false;
      caixa.innerHTML = '<div class="card-topo"><h2 id="achado-t">O que andou junto com a dor</h2></div>'
        + '<p class="achado-frase">' + (a.faltam === 1 ? 'Falta 1 dia registrado' : 'Faltam ' + a.faltam + ' dias registrados') + ' para ver o que anda junto com a sua dor. Não precisam ser seguidos.</p>'
        + '<div class="achado-progresso" role="img" aria-label="' + n + ' de 7 dias">' + Array.from({ length: 7 }, function (_, i) { return '<i class="' + (i < n ? 'feito' : '') + '"></i>'; }).join('') + '</div>';
      return;
    }
    var restantes = a.lista.filter(function (x) { return avaliacoes.dispensados.indexOf(x.id) === -1; });
    var achado = restantes[0] || (mensagemAchado ? ultimoAchado : null);
    caixa.hidden = !achado; // sem achado, o card some e "Onde mais doeu" ocupa a linha
    if (!achado) return;
    ultimoAchado = achado;
    var gostei = avaliacoes.gostei.indexOf(achado.id) !== -1;
    caixa.innerHTML = '<div class="card-topo"><div class="achado-titulo"><h2 id="achado-t">O que andou junto com a dor</h2>'
      + (achado.poucosDados ? '<span class="info"><button type="button" aria-label="Sobre este achado" aria-describedby="achado-dica" aria-expanded="false" data-info>' + icone('informacao') + '</button>'
        + '<span class="balao-dica" role="tooltip" id="achado-dica" hidden>Baseado em poucos dados: ' + achado.diasRegistrados + ' dias registrados. Com 14 dias ou mais, o achado fica mais firme.</span></span>' : '')
      + '</div></div>'
      + '<p class="achado-frase">' + texto(achado.frase) + '</p>'
      + '<div class="achado-meta"><span class="nota" id="achado-pergunta">' + (mensagemAchado || (gostei ? 'Anotado.' : 'Fez sentido?')) + '</span>'
      + '<span class="achado-polegares" role="group" aria-labelledby="achado-pergunta">'
      + '<button type="button" aria-pressed="' + gostei + '" aria-label="Fez sentido" title="Fez sentido" data-sim>' + icone('fez-sentido') + '</button>'
      + '<button type="button" class="com-texto" aria-pressed="false" data-nao>' + icone('nao-fez-sentido') + 'Não fez · mostrar outro</button></span>'
      + (restantes.length > 1 ? '<span class="achado-espaco"></span><a class="achado-mais" href="' + endereco('../padroes/') + '">Mais ' + (restantes.length - 1) + (restantes.length - 1 === 1 ? ' achado' : ' achados') + ' em Padrões</a>' : '')
      + '</div>';
    mensagemAchado = '';

    caixa.querySelector('[data-sim]').addEventListener('click', function () {
      var i = avaliacoes.gostei.indexOf(achado.id);
      if (i === -1) avaliacoes.gostei.push(achado.id); else avaliacoes.gostei.splice(i, 1);
      guardado.gravar(CHAVE_ACHADOS, avaliacoes);
      this.setAttribute('aria-pressed', String(i === -1));
      $('#achado-pergunta').textContent = i === -1 ? 'Anotado.' : 'Fez sentido?';
    });
    caixa.querySelector('[data-nao]').addEventListener('click', function () {
      if (avaliacoes.dispensados.indexOf(achado.id) === -1) avaliacoes.dispensados.push(achado.id);
      avaliacoes.gostei = avaliacoes.gostei.filter(function (id) { return id !== achado.id; });
      guardado.gravar(CHAVE_ACHADOS, avaliacoes);
      mensagemAchado = restantes.length > 1 ? 'Anotado. Este é o próximo achado.' : 'Anotado. Não há outro achado agora.';
      desenharAchado();
      var botao = $('#achado [data-nao]');
      if (botao) botao.focus();
    });
    ligarDica(caixa);
  }

  // dica de "poucos dados": hover, foco ou clique; aparece sozinha uma vez, no primeiro scroll até o card
  var CHAVE_DICA = 'fibrosync:dica-poucos-dados:' + pacienteId;
  function ligarDica(caixa) {
    var botao = caixa.querySelector('[data-info]');
    if (!botao) return;
    var balao = caixa.querySelector('.balao-dica');
    var relogio;
    function mostrar(sim) {
      if (sim === !balao.hidden) return;
      botao.setAttribute('aria-expanded', String(sim));
      if (sim) {
        balao.hidden = false;
        window.movimento.mostrarCamada(balao);
      } else {
        window.movimento.esconderCamada(balao);
      }
    }
    botao.addEventListener('mouseenter', function () { clearTimeout(relogio); mostrar(true); });
    botao.addEventListener('mouseleave', function () { mostrar(false); });
    botao.addEventListener('focus', function () { mostrar(true); });
    botao.addEventListener('blur', function () { mostrar(false); });
    botao.addEventListener('click', function () { mostrar(balao.hidden); });
    botao.addEventListener('keydown', function (e) { if (e.key === 'Escape') mostrar(false); });
    if (guardado.ler(CHAVE_DICA)) return;
    var olhar = new IntersectionObserver(function (entradas) {
      if (!entradas.some(function (e) { return e.isIntersecting; }) || window.scrollY === 0) return;
      olhar.disconnect();
      guardado.gravar(CHAVE_DICA, true);
      mostrar(true);
      relogio = setTimeout(function () { mostrar(false); }, 4000);
    }, { threshold: 0.6 });
    window.addEventListener('scroll', function () { olhar.observe(caixa); }, { passive: true, once: true });
  }

  // ---------- onde mais doeu ----------
  function desenharOnde() {
    var caixa = $('#onde');
    var lista = D.ondeMaisDoeu;
    caixa.hidden = !lista.length;
    if (!lista.length) return;
    var R = window.REGIOES;
    var mais = lista[0].dias;
    var dias = {};
    lista.forEach(function (x) { dias[x.regiao] = x.dias; });
    function vista(lado) {
      var todas = R.passivo.map(function (f) { return [''].concat(f); }).concat(R[lado]);
      var formas = todas.map(function (f) { return window.formaSVG(f); }).join('');
      return '<svg viewBox="0 0 200 420"><g class="corpo-contorno">' + formas + '</g><g class="corpo-fundo">' + formas + '</g><g>'
        + R[lado].map(function (f) {
          var v = dias[f[0]];
          return window.formaSVG(f, 'class="regiao' + (v ? ' marcada' : '') + '" style="--intensidade:' + (v ? (0.3 + 0.7 * v / mais).toFixed(2) : 0) + '"');
        }).join('') + '</g></svg>';
    }
    $('#onde-corpo').innerHTML = '<div class="onde-vistas" aria-hidden="true">' + vista('frente') + vista('costas') + '</div>'
      + '<ol>' + lista.map(function (x) { return '<li><span>' + x.nome + '</span><span>' + x.dias + (x.dias > 1 ? ' dias' : ' dia') + '</span></li>'; }).join('') + '</ol>';
  }

  // ---------- o que você anotou ----------
  function desenharNotas() {
    var lista = D.notas;
    $('#notas-lista').innerHTML = lista.length
      ? '<ol class="notas">' + lista.map(function (n) {
        var d = paraData(n.data);
        return '<li><time datetime="' + n.data + '">' + maiuscula(SEM3[d.getDay()]) + ', ' + d.getDate() + '</time><span>' + texto(n.texto) + '</span></li>';
      }).join('') + '</ol>'
      : '<p class="nota-2">As observações que você escrever no registro aparecem aqui.</p>';
  }

  // ---------- sugestões aos poucos: uma por vez, a partir do 3º registro ----------
  var SUGESTOES = [
    { t: 'Quer um lembrete por dia?', d: 'Um aviso curto no horário que você escolher. Dá para desligar quando quiser.', b: 'Escolher horário', ir: '../configuracoes/#lembrete' },
    { t: 'Ligar o clima no histórico?', d: 'Usa só a sua cidade, sem localização exata, para mostrar o tempo ao lado de cada dia.', b: 'Escolher cidade', ir: '../configuracoes/#clima' },
    { t: 'Peso e altura no perfil?', d: 'Ficam só no perfil, para ter à mão na consulta. São opcionais.', b: 'Preencher no perfil', ir: '../perfil/' },
  ];
  var CHAVE_SUGESTAO = 'fibrosync:sugestao:' + pacienteId;
  function desenharSugestao() {
    var caixa = $('#sugestao');
    var vez = guardado.ler(CHAVE_SUGESTAO) || 0;
    var s = SUGESTOES[vez];
    caixa.hidden = !s || D.diasRegistrados < 3;
    if (caixa.hidden) return;
    caixa.innerHTML = '<h2 id="sugestao-t">' + s.t + '</h2><p>' + s.d + '</p>'
      + '<div class="sugestao-acoes"><a class="btn btn-secondary" href="' + endereco(s.ir) + '">' + s.b + '</a>'
      + '<button type="button" class="btn btn-quiet">Agora não</button></div>';
    function proxima() { guardado.gravar(CHAVE_SUGESTAO, vez + 1); }
    caixa.querySelector('a').addEventListener('click', proxima);
    caixa.querySelector('button').addEventListener('click', function () {
      proxima();
      desenharSugestao();
      var seguinte = $('#sugestao a');
      if (seguinte) seguinte.focus();
    });
  }

  // ---------- confirmar o e-mail ----------
  var CHAVE_FECHOU_EMAIL = 'fibrosync:email-fechado:' + pacienteId;
  function desenharEmail() {
    var faixa = $('#email');
    faixa.hidden = D.paciente.emailConfirmado || !!guardado.ler(CHAVE_FECHOU_EMAIL, sessionStorage);
    if (faixa.hidden) return;
    $('#email-texto').textContent = 'Enviamos um link para ' + D.paciente.email + '. Sem a confirmação, não dá para recuperar a senha.';
  }
  $('#email-reenviar').addEventListener('click', function () {
    var botao = this;
    botao.disabled = true;
    fetch('/api/conta/email/link', { method: 'POST' }).then(function (r) {
      if (!r.ok && r.status !== 409) throw new Error();
      $('#email-texto').textContent = 'Enviamos de novo para ' + D.paciente.email + '. Pode levar alguns minutos; veja também o spam.';
      botao.textContent = 'Enviado';
    }).catch(function () {
      botao.disabled = false;
      window.aviso.mostrar('Não deu para reenviar. Tente de novo em instantes.');
    });
  });
  $('#email-fechar').addEventListener('click', function () {
    guardado.gravar(CHAVE_FECHOU_EMAIL, true, sessionStorage);
    $('#email').hidden = true;
    var acao = $('#hoje .btn');
    if (acao) acao.focus();
  });

  // ---------- avisos que chegam de outras telas ----------
  function avisosDeChegada() {
    // o Registro guarda "Registro salvo." / "Alterações salvas." antes de voltar
    var msg = guardado.ler('fibrosync:aviso', sessionStorage);
    if (msg === null) {
      try { msg = sessionStorage.getItem('fibrosync:aviso'); } catch (e) { msg = null; }
    }
    guardado.tirar('fibrosync:aviso', sessionStorage);

    // rascunho descartado no aviso de rascunho: dá para desfazer daqui (8 s)
    var chave = 'fibrosync:rascunho:' + pacienteId + ':' + D.hoje;
    var descartado = guardado.ler(chave + ':descartado');
    guardado.tirar(chave + ':descartado');
    if (descartado) {
      window.aviso.mostrar('Rascunho descartado.', {
        desfazer: function () {
          guardado.gravar(chave, descartado);
          rascunho = descartado;
          desenharHoje();
          desenharSemana();
        },
      });
    } else if (msg) {
      window.aviso.mostrar(msg);
    }

    // link de confirmar o e-mail (sai no terminal do servidor)
    var token = parametros.get('confirmar');
    if (!token) return;
    parametros.delete('confirmar');
    history.replaceState(null, '', window.location.pathname + (parametros.toString() ? '?' + parametros : ''));
    fetch('/api/pacientes/email/confirmar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: token }),
    }).then(function (r) {
      if (r.ok) {
        D.paciente.emailConfirmado = true;
        desenharEmail();
        window.aviso.mostrar('E-mail confirmado.');
      } else {
        window.aviso.mostrar('Este link de confirmação não vale mais. Peça outro no aviso do Início.');
      }
    });
  }

  // ---------- carregar ----------
  fetch('/api/inicio')
    .then(function (r) {
      if (!r.ok) throw new Error();
      return r.json();
    })
    .then(function (dados) {
      D = dados;
      var d = paraData(D.hoje);
      $('#titulo').textContent = maiuscula(SEMANA[d.getDay()]) + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()];
      var r = guardado.ler('fibrosync:rascunho:' + pacienteId + ':' + D.hoje);
      rascunho = !D.registroDeHoje && r && (r.dor !== null || (r.antes && r.antes.length) || Object.keys(r.regioes || {}).length || (r.humor || []).length || r.horas || r.acordou || r.cansaco !== null || (r.obs || '').trim()) ? r : null;
      desenharEmail();
      desenharHoje();
      desenharSemana();
      desenharAchado();
      desenharOnde();
      desenharNotas();
      desenharSugestao();
      avisosDeChegada();
    })
    .catch(function () {
      window.aviso.mostrar('Não deu para carregar o Início. Tente de novo em instantes.');
    });
})();
