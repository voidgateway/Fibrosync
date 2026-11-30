// Padrões (protótipo aprovado em 18/11/2026: redesign/revisao/telas/padroes/02-prototipo.html).
// Precisa de movimento.js, aviso.js e corpo-regioes.js antes.
//
// Os dados vêm de GET /api/padroes (o servidor calcula os achados e os números do período).
// Sem sessão ainda: ?paciente= escolhe o paciente (padrão 1). ?periodo=7|30|90 ou
// ?periodo=mes&ano=AAAA&mes=M abre num período.
// O 👍/👎 fica no navegador, na mesma chave do Início (o que foi dispensado lá some aqui também).
// "Registrar hoje" abre o Registro com ?volta=padroes (e o período): ao salvar, ele volta para cá,
// no mesmo período (29/11/2026).
(function () {
  var parametros = new URLSearchParams(window.location.search);
  var pacienteId = Number(parametros.get('paciente')) || 1;

  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var SEM3 = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var maiuscula = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
  var virgula = function (v) { return String(Math.round(v * 10) / 10).replace('.', ','); };
  function paraData(texto) {
    var p = texto.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  var curta = function (texto) { var d = paraData(texto); return d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3); };
  function icone(nome, classe) {
    return '<span class="icone' + (classe ? ' ' + classe : '') + '" style="--icone: url(../../assets/icones/' + nome + '.svg)" aria-hidden="true"></span>';
  }

  // mantém o ?paciente= nos links
  function endereco(caminho, extras) {
    var url = new URL(caminho, window.location.href);
    if (parametros.has('paciente')) url.searchParams.set('paciente', parametros.get('paciente'));
    Object.keys(extras || {}).forEach(function (k) { url.searchParams.set(k, extras[k]); });
    return url.pathname + url.search;
  }
  $$('[data-paciente]').forEach(function (a) { a.href = endereco(a.getAttribute('href')); });

  // armazenamento que pode faltar: a tela continua funcionando
  var guardado = {
    ler: function (chave) { try { return JSON.parse(localStorage.getItem(chave)); } catch (e) { return null; } },
    gravar: function (chave, valor) { try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* sem armazenamento */ } },
  };
  var CHAVE_ACHADOS = 'fibrosync:achados:' + pacienteId; // a mesma do Início
  var avaliacoes = guardado.ler(CHAVE_ACHADOS) || { gostei: [], dispensados: [] };
  var gostou = function (id) { return avaliacoes.gostei.indexOf(id) !== -1; };
  var dispensado = function (id) { return avaliacoes.dispensados.indexOf(id) !== -1; };
  function salvarAvaliacoes() { guardado.gravar(CHAVE_ACHADOS, avaliacoes); }

  // ---------- período ----------
  var periodo = { tipo: '30' };
  if (['7', '30', '90'].indexOf(parametros.get('periodo')) !== -1) periodo = { tipo: parametros.get('periodo') };
  if (parametros.get('periodo') === 'mes' && Number(parametros.get('ano')) && Number(parametros.get('mes'))) {
    periodo = { tipo: 'mes', ano: Number(parametros.get('ano')), mes: Number(parametros.get('mes')) };
  }
  var D = null; // a resposta de /api/padroes

  function consulta() {
    return 'pacienteId=' + pacienteId + '&periodo=' + periodo.tipo + (periodo.tipo === 'mes' ? '&ano=' + periodo.ano + '&mes=' + periodo.mes : '');
  }

  // ---------- topo: registrar hoje e o segmento do período ----------
  function topo() {
    var botao = $('#registrar-hoje');
    botao.hidden = D.registroDeHoje;
    // leva o período: ao salvar, o Registro volta a Padrões no mesmo período
    var extras = { volta: 'padroes' };
    if (periodo.tipo !== '30') extras.periodo = periodo.tipo;
    if (periodo.tipo === 'mes') { extras.ano = periodo.ano; extras.mes = periodo.mes; }
    botao.href = endereco('../registro-diario/', extras);

    var opcoes = [['7', '7 dias'], ['30', '30 dias'], ['90', '90 dias']];
    var mesEscolhido = periodo.tipo === 'mes';
    $('#periodo').innerHTML = opcoes.map(function (o) {
      return '<button type="button" role="radio" aria-checked="' + (periodo.tipo === o[0]) + '" data-periodo="' + o[0] + '">' + o[1] + '</button>';
    }).join('')
      + '<button type="button" role="radio" aria-checked="' + mesEscolhido + '" aria-haspopup="menu" aria-expanded="false" id="mes-botao">'
      + (mesEscolhido ? maiuscula(MESES[periodo.mes - 1]) : 'Escolher mês') + icone('chevron-baixo') + '</button>'
      + '<div class="menu-meses" id="mes-menu" role="menu" hidden>' + D.meses.map(function (m) {
        var atual = mesEscolhido && periodo.ano === m.ano && periodo.mes === m.mes;
        var deHoje = m.ano === paraData(D.hoje).getFullYear() && m.mes === paraData(D.hoje).getMonth() + 1;
        return '<button type="button" role="menuitemradio" aria-checked="' + atual + '" data-ano="' + m.ano + '" data-mes="' + m.mes + '">'
          + '<span>' + maiuscula(MESES[m.mes - 1]) + '</span><span class="nota">' + (deHoje ? 'até hoje' : m.ano) + '</span></button>';
      }).join('') + '</div>';

    $$('[data-periodo]').forEach(function (b) {
      b.addEventListener('click', function () { trocar({ tipo: b.dataset.periodo }, b.dataset.periodo); });
    });
    var mesBotao = $('#mes-botao');
    var menu = $('#mes-menu');
    mesBotao.addEventListener('click', function (e) {
      e.stopPropagation();
      var abrir = menu.hidden;
      menu.hidden = !abrir;
      mesBotao.setAttribute('aria-expanded', String(abrir));
      if (abrir) (menu.querySelector('[aria-checked="true"]') || menu.querySelector('button')).focus();
    });
    // setas, Home e End andam entre os meses; Tab fecha o menu
    menu.addEventListener('keydown', function (e) {
      var itens = Array.prototype.slice.call(menu.querySelectorAll('button'));
      var i = itens.indexOf(document.activeElement);
      var alvo = null;
      if (e.key === 'ArrowDown') alvo = itens[(i + 1) % itens.length];
      else if (e.key === 'ArrowUp') alvo = itens[(i - 1 + itens.length) % itens.length];
      else if (e.key === 'Home') alvo = itens[0];
      else if (e.key === 'End') alvo = itens[itens.length - 1];
      else if (e.key === 'Tab') fecharMenu(false);
      if (alvo) { e.preventDefault(); alvo.focus(); }
    });
    menu.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        trocar({ tipo: 'mes', ano: Number(b.dataset.ano), mes: Number(b.dataset.mes) }, 'mes');
      });
    });
  }
  function fecharMenu(devolverFoco) {
    var menu = $('#mes-menu');
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    $('#mes-botao').setAttribute('aria-expanded', 'false');
    if (devolverFoco) $('#mes-botao').focus();
  }
  document.addEventListener('click', function (e) {
    var menu = $('#mes-menu');
    if (menu && !menu.hidden && !menu.contains(e.target)) fecharMenu(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') fecharMenu(true);
  });

  // ---------- linha do período: no máximo 2 fatos (Padrões, 18/11/2026) ----------
  function linha() {
    var p = D.periodo;
    var cortou = p.inicio > p.de;
    var rotulo = p.tipo === 'mes' ? maiuscula(MESES[p.mes - 1]) + ' de ' + p.ano : curta(p.inicio) + ' – ' + curta(p.ate);
    $('#linha').textContent = rotulo + (cortou && p.tipo === 'mes' ? ' (desde ' + curta(p.inicio) + ')' : '')
      + ' · ' + p.registrados + ' de ' + p.dias + ' dias registrados';
  }

  // ---------- achados ----------
  function cartaoAchado(a, eDispensado) {
    var largura = function (v) { return (v / 10 * 100).toFixed(1) + '%'; };
    var cond = maiuscula(a.condicao);
    var el = document.createElement('article');
    el.className = 'card achado';
    el.dataset.id = a.id;
    el.innerHTML = '<p class="achado-frase">' + a.frase + '</p>'
      + '<div class="comparacao" role="img" aria-label="Dor média ' + virgula(a.com.dorMedia) + ' nos ' + a.com.dias + ' dias ' + a.condicao + '; ' + virgula(a.sem.dorMedia) + ' nos outros ' + a.sem.dias + ' dias">'
      + '<p class="rotulo">' + cond + ' · ' + a.com.dias + ' dias</p><div class="trilho"><i style="width:' + largura(a.com.dorMedia) + '"></i></div><span class="valor">' + virgula(a.com.dorMedia) + '</span>'
      + '<p class="rotulo">Nos outros dias · ' + a.sem.dias + ' dias</p><div class="trilho outros"><i style="width:' + largura(a.sem.dorMedia) + '"></i></div><span class="valor outros">' + virgula(a.sem.dorMedia) + '</span></div>'
      + '<div class="achado-meta">' + (eDispensado
        ? '<button type="button" class="btn btn-quiet" data-volta>' + icone('desfazer') + 'Trazer de volta</button>'
        : '<span class="nota" data-pergunta id="pergunta-' + a.id + '">' + (gostou(a.id) ? 'Anotado.' : 'Fez sentido?') + '</span>'
          + '<span class="polegares" role="group" aria-labelledby="pergunta-' + a.id + '">'
          + '<button type="button" aria-pressed="' + gostou(a.id) + '" aria-label="Fez sentido" title="Fez sentido" data-sim>' + icone('fez-sentido') + '</button>'
          + '<button type="button" aria-pressed="false" data-nao>' + icone('nao-fez-sentido') + 'Não fez sentido</button></span>')
      + '</div>';

    var sim = el.querySelector('[data-sim]');
    if (sim) sim.addEventListener('click', function () {
      var i = avaliacoes.gostei.indexOf(a.id);
      if (i === -1) avaliacoes.gostei.push(a.id); else avaliacoes.gostei.splice(i, 1);
      salvarAvaliacoes();
      sim.setAttribute('aria-pressed', String(i === -1));
      el.querySelector('[data-pergunta]').textContent = i === -1 ? 'Anotado.' : 'Fez sentido?';
    });
    var nao = el.querySelector('[data-nao]');
    if (nao) nao.addEventListener('click', function () {
      function dispensar() {
        if (!dispensado(a.id)) avaliacoes.dispensados.push(a.id);
        avaliacoes.gostei = avaliacoes.gostei.filter(function (id) { return id !== a.id; });
        salvarAvaliacoes();
        desenharAchados();
        window.aviso.mostrar('Achado dispensado.', {
          desfazer: function () {
            avaliacoes.dispensados = avaliacoes.dispensados.filter(function (id) { return id !== a.id; });
            salvarAvaliacoes();
            desenharAchados(a.id);
          },
        });
      }
      if (window.movimento.reduzido()) return dispensar();
      el.classList.add('saindo');
      el.addEventListener('transitionend', function fim(e) {
        if (e.target !== el || e.propertyName !== 'opacity') return;
        el.removeEventListener('transitionend', fim);
        dispensar();
      });
    });
    var volta = el.querySelector('[data-volta]');
    if (volta) volta.addEventListener('click', function () {
      avaliacoes.dispensados = avaliacoes.dispensados.filter(function (id) { return id !== a.id; });
      salvarAvaliacoes();
      desenharAchados(a.id);
      window.aviso.mostrar('Achado de volta à lista.');
    });
    return el;
  }

  // "poucos dados" uma vez, ao lado do primeiro título; a escala ("dor média dos dias, de 0 a 10") também
  function cabecalhoDosAchados(poucos) {
    var topoPiora = $('#piora-t').parentElement;
    topoPiora.querySelectorAll('.info, .escala').forEach(function (n) { n.remove(); });
    if (poucos) {
      var info = document.createElement('span');
      info.className = 'info';
      info.innerHTML = '<button type="button" aria-label="Sobre estes achados" aria-describedby="poucos-dica" aria-expanded="false">' + icone('informacao') + '</button>'
        + '<span class="balao-dica" role="tooltip" id="poucos-dica" hidden>Baseado em poucos dados: ' + D.periodo.registrados + ' dias registrados. Com 14 dias ou mais, os achados ficam mais firmes.</span>';
      $('#piora-t').after(info);
      var botao = info.querySelector('button');
      var balao = info.querySelector('.balao-dica');
      var mostrar = function (sim) {
        if (sim === !balao.hidden) return;
        botao.setAttribute('aria-expanded', String(sim));
        if (sim) { balao.hidden = false; window.movimento.mostrarCamada(balao); } else window.movimento.esconderCamada(balao);
      };
      botao.addEventListener('mouseenter', function () { mostrar(true); });
      botao.addEventListener('mouseleave', function () { mostrar(false); });
      botao.addEventListener('focus', function () { mostrar(true); });
      botao.addEventListener('blur', function () { mostrar(false); });
      botao.addEventListener('click', function () { mostrar(balao.hidden); });
      botao.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); mostrar(false); } });
    }
    var escala = document.createElement('span');
    escala.className = 'nota escala';
    escala.textContent = 'dor média dos dias, de 0 a 10';
    topoPiora.appendChild(escala);
  }

  function desenharAchados(focar) {
    var piora = $('#piora');
    var melhora = $('#melhora');
    var lista = $('#dispensados');
    piora.innerHTML = '';
    melhora.innerHTML = '';
    lista.innerHTML = '';
    var n = D.periodo.registrados;

    if (D.faltam > 0) {
      $('#piora-t').parentElement.querySelectorAll('.info, .escala').forEach(function (x) { x.remove(); });
      piora.innerHTML = '<div class="card"><p class="achado-frase">' + (D.faltam === 1 ? 'Falta 1 dia registrado' : 'Faltam ' + D.faltam + ' dias registrados')
        + ' neste período para ver o que anda junto com a sua dor. Não precisam ser seguidos.</p>'
        + '<div class="progresso" role="img" aria-label="' + n + ' de 7 dias">' + Array.from({ length: 7 }, function (_, i) { return '<i class="' + (i < n ? 'feito' : '') + '"></i>'; }).join('') + '</div></div>'
        + '<div class="exemplo"><p class="nota-2">Assim vão aparecer os achados (exemplo):</p>'
        + '<div class="card" aria-hidden="true"><p class="achado-frase">Nos dias com cansaço 7 ou mais, a dor foi maior.</p>'
        + '<div class="comparacao"><p class="rotulo">Com cansaço 7 ou mais · 9 dias</p><div class="trilho"><i style="width:78%"></i></div><span class="valor">7,8</span>'
        + '<p class="rotulo">Nos outros dias · 15 dias</p><div class="trilho outros"><i style="width:44%"></i></div><span class="valor outros">4,4</span></div></div></div>';
      $('#melhora-secao').hidden = true;
      $('#dispensados-secao').hidden = true;
      $('#aviso-causa').hidden = true;
      return;
    }

    $('#aviso-causa').hidden = false;
    cabecalhoDosAchados(D.achados.length && D.achados[0].poucosDados);
    var visiveis = D.achados.filter(function (a) { return !dispensado(a.id); });
    var dePiora = visiveis.filter(function (a) { return a.lado === 'piora'; });
    var deMelhora = visiveis.filter(function (a) { return a.lado === 'melhora'; });
    var fora = D.achados.filter(function (a) { return dispensado(a.id); });

    if (dePiora.length) dePiora.forEach(function (a) { piora.appendChild(cartaoAchado(a)); });
    else piora.innerHTML = '<p class="vazio">Nada andou junto com dor maior neste período. Com mais dias registrados, isso pode mudar.</p>';
    $('#melhora-secao').hidden = !deMelhora.length;
    deMelhora.forEach(function (a) { melhora.appendChild(cartaoAchado(a)); });

    $('#dispensados-secao').hidden = !fora.length;
    var botao = $('#dispensados-botao');
    botao.innerHTML = (fora.length === 1 ? 'Ver o achado que você dispensou' : 'Ver os ' + fora.length + ' achados que você dispensou') + icone('chevron-baixo');
    fora.forEach(function (a) { lista.appendChild(cartaoAchado(a, true)); });
    lista.hidden = botao.getAttribute('aria-expanded') !== 'true';

    if (focar) {
      var volta = $('#esquerda .achado[data-id="' + focar + '"]:not(.dispensados .achado)');
      if (volta) {
        volta.classList.add('fs-entra');
        volta.querySelector('button').focus();
      }
    }
  }
  $('#dispensados-botao').addEventListener('click', function () {
    var abrir = this.getAttribute('aria-expanded') !== 'true';
    this.setAttribute('aria-expanded', String(abrir));
    $('#dispensados').hidden = !abrir;
  });

  // ---------- como foi o período: cada número com o do período anterior em cinza ----------
  function numeros() {
    var agora = D.numeros;
    var antes = D.numerosAntes;
    var fraco = D.periodo.registrados < 7;
    var linhas = [
      ['Dor média', 'dorMedia', ''],
      ['Dias com dor 7 ou mais', 'diasComDor7', ''],
      ['Sono médio', 'sonoMedio', 'h'],
      ['Cansaço médio', 'cansacoMedio', ''],
    ];
    var valor = function (n, k) {
      if (!n || n[k] === null || n[k] === undefined) return '—';
      return k === 'diasComDor7' ? String(n[k]) : virgula(n[k]);
    };
    $('#numeros').classList.toggle('fraco', fraco);
    $('#numeros').innerHTML = linhas.map(function (l) {
      var v = valor(agora, l[1]);
      return '<div><p class="numero-rotulo">' + l[0] + '</p><p class="numero-valor">' + v + (l[2] && v !== '—' ? '<small>' + l[2] + '</small>' : '') + '</p>'
        + (antes ? '<p class="numero-antes">' + valor(antes, l[1]) + (l[2] && valor(antes, l[1]) !== '—' ? ' ' + l[2] : '') + ' antes</p>' : '') + '</div>';
    }).join('');

    // o cinza é o período anterior, nos números e na linha do gráfico
    var p = D.periodo;
    var a = D.anterior;
    var anterior = p.tipo === 'mes'
      ? 'Em cinza, ' + MESES[(p.mes + 10) % 12]
      : 'Em cinza, os ' + p.tipo + ' dias anteriores (' + curta(a.inicio) + ' – ' + curta(a.ate) + ')';
    var n = p.registrados;
    $('#periodo-nota').textContent = fraco
      ? 'com ' + n + (n === 1 ? ' dia registrado' : ' dias registrados') + (antes ? ' · ' + anterior : '')
      : antes ? anterior : 'sem período anterior para comparar';
  }

  // ---------- gráfico: dor ao longo do período, o anterior atrás em cinza ----------
  function grafico() {
    var host = $('#grafico');
    var serie = D.serie;
    var antes = D.serieAntes;
    var n = serie.length;
    if (!n) { host.innerHTML = ''; return; }
    var W = Math.round(host.clientWidth) || 330;
    var H = 150;
    var PL = 24;
    var PB = 22; // medidas do protótipo
    var x = function (i) { return PL + (W - PL - 6) * (n === 1 ? 0.5 : i / (n - 1)); };
    var y = function (v) { return 8 + (H - PB - 16) * (1 - v / 10); };
    // 30 e 90 dias com mais de 14 dias: média de cada semana; senão, dia a dia
    var semanal = (D.periodo.tipo === '30' || D.periodo.tipo === '90') && n > 14;
    function agrupar(lista) {
      var pares = lista.map(function (d, i) { return [i, d.dor]; });
      if (!semanal) return pares;
      var out = [];
      for (var b = 0; b * 7 < n; b++) {
        var fatia = pares.slice(b * 7, b * 7 + 7);
        var vs = fatia.filter(function (p) { return p[1] !== null; }).map(function (p) { return p[1]; });
        out.push([b * 7 + (fatia.length - 1) / 2, vs.length ? vs.reduce(function (s, v) { return s + v; }, 0) / vs.length : null]);
      }
      return out;
    }
    var atual = agrupar(serie);
    var anterior = agrupar(antes);
    var temAntes = antes.some(function (d) { return d.dor !== null; });

    function trechos(lista, classe) {
      var out = [];
      var cur = [];
      lista.forEach(function (p) {
        if (p[1] === null) { if (cur.length) out.push(cur); cur = []; } else cur.push(x(p[0]) + ',' + y(p[1]));
      });
      if (cur.length) out.push(cur);
      return out.map(function (t) { return t.length > 1 ? '<polyline class="' + classe + '" points="' + t.join(' ') + '"/>' : ''; }).join('');
    }
    var g = '<g class="grade">' + [0, 5, 10].map(function (v) {
      return '<line x1="' + PL + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '"' + (v === 0 ? ' class="base"' : '') + '/>';
    }).join('') + '</g>' + [0, 5, 10].map(function (v) {
      return '<text class="eixo" x="' + (PL - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>';
    }).join('');
    // sem registro: tracejado do último ponto com dado ao próximo, nos dois períodos
    var vaos = '';
    var temVao = false;
    [[anterior, 'vao antes-vao'], [atual, 'vao']].forEach(function (par) {
      var ultimo = -1;
      par[0].forEach(function (p, j) {
        if (p[1] === null) return;
        if (ultimo >= 0 && j - ultimo > 1) {
          temVao = true;
          var q = par[0][ultimo];
          vaos += '<line class="' + par[1] + '" x1="' + x(q[0]) + '" y1="' + y(q[1]) + '" x2="' + x(p[0]) + '" y2="' + y(p[1]) + '"/>';
        }
        ultimo = j;
      });
    });
    g += trechos(anterior, 'antes') + vaos + trechos(atual, 'atual');
    if (semanal || n <= 31) atual.forEach(function (p) { if (p[1] !== null) g += '<circle class="ponto" cx="' + x(p[0]) + '" cy="' + y(p[1]) + '" r="' + (semanal ? 3.5 : 2.5) + '"/>'; });
    var marcas = n <= 7 ? serie.map(function (_, i) { return i; }) : [0, Math.round((n - 1) / 2), n - 1];
    marcas.forEach(function (i) {
      var data = serie[i].data;
      var ancora = n <= 7 ? 'middle' : i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle';
      g += '<text class="eixo" x="' + x(i) + '" y="' + (H - 4) + '" text-anchor="' + ancora + '">' + (data === D.hoje ? 'hoje' : n <= 7 ? SEM3[paraData(data).getDay()] : curta(data)) + '</text>';
    });
    var p = D.periodo;
    host.innerHTML = '<p class="numero-rotulo">' + (semanal ? 'Dor média por semana' : 'Dor de cada dia') + '</p>'
      + '<svg viewBox="0 0 ' + W + ' ' + H + '" style="height:' + H + 'px" role="img" aria-label="' + (semanal ? 'Dor média de cada semana' : 'Dor de cada dia') + ' no período' + (temAntes ? ', com o período anterior atrás' : '') + '. Ver os valores no Histórico.">' + g + '</svg>'
      + '<div class="legenda nota"><span><i></i>este período</span>'
      + (temAntes ? '<span><i class="antes"></i>' + (p.tipo === 'mes' ? maiuscula(MESES[(p.mes + 10) % 12]) : 'período anterior') + '</span>' : '')
      + (temVao ? '<span><i class="vao"></i>sem registro</span>' : '') + '</div>';
  }
  var redimensionar;
  window.addEventListener('resize', function () {
    clearTimeout(redimensionar);
    redimensionar = setTimeout(function () { if (D) grafico(); }, 120);
  });

  // ---------- onde mais doeu ----------
  function onde() {
    var p = D.periodo;
    $('#onde-nota').textContent = p.tipo === 'mes' ? 'em ' + MESES[p.mes - 1] : 'nos últimos ' + p.tipo + ' dias';
    var lista = D.ondeMaisDoeu;
    if (!lista.length) { $('#onde').innerHTML = '<p class="vazio">Nenhuma região marcada neste período.</p>'; return; }
    var R = window.REGIOES;
    var mais = lista[0].dias;
    var dias = {};
    lista.forEach(function (r) { dias[r.regiao] = r.dias; });
    function vista(lado) {
      var todas = R.passivo.map(function (f) { return [''].concat(f); }).concat(R[lado]);
      var formas = todas.map(function (f) { return window.formaSVG(f); }).join('');
      return '<svg viewBox="0 0 200 420"><g class="corpo-contorno">' + formas + '</g><g class="corpo-fundo">' + formas + '</g><g>'
        + R[lado].map(function (f) {
          var v = dias[f[0]];
          return window.formaSVG(f, 'class="regiao' + (v ? ' marcada' : '') + '" style="--intensidade:' + (v ? (0.3 + 0.7 * v / mais).toFixed(2) : 0) + '"');
        }).join('') + '</g></svg>';
    }
    $('#onde').innerHTML = '<div class="onde-vistas" aria-hidden="true">' + vista('frente') + vista('costas') + '</div>'
      + '<ol>' + lista.map(function (r) { return '<li><span>' + r.nome + '</span><span>' + r.dias + (r.dias > 1 ? ' dias' : ' dia') + '</span></li>'; }).join('') + '</ol>';
  }

  // ---------- desenhar e trocar de período ----------
  function desenhar(animar) {
    topo();
    linha();
    desenharAchados();
    numeros();
    grafico();
    onde();
    // trocar de período é resultado de uma ação: o conteúdo novo entra (padrão 4 do movimento)
    if (animar) {
      $$('#esquerda .card, .padroes-lado > .card').forEach(function (el) {
        el.classList.remove('fs-entra');
        void el.offsetWidth;
        el.classList.add('fs-entra');
      });
    }
  }

  function carregar(animar, focar) {
    var pedido = fetch('/api/padroes?' + consulta()).then(function (r) {
      if (!r.ok) throw new Error();
      return r.json();
    });
    return window.movimento.esperar(pedido, function () { /* sem esqueleto: a tela anterior fica até chegar */ })
      .then(function (dados) {
        D = dados;
        desenhar(animar);
        if (focar) {
          var alvo = focar === 'mes' ? $('#mes-botao') : $('[data-periodo="' + focar + '"]');
          if (alvo) alvo.focus();
        }
      })
      .catch(function () {
        window.aviso.mostrar('Não deu para carregar os padrões. Tente de novo em instantes.');
      });
  }

  function trocar(novo, focar) {
    periodo = novo;
    // o endereço guarda o período (voltar do Registro abre no mesmo)
    var url = new URL(window.location.href);
    ['periodo', 'ano', 'mes'].forEach(function (k) { url.searchParams.delete(k); });
    if (novo.tipo !== '30') url.searchParams.set('periodo', novo.tipo);
    if (novo.tipo === 'mes') { url.searchParams.set('ano', novo.ano); url.searchParams.set('mes', novo.mes); }
    history.replaceState(null, '', url.pathname + url.search);
    carregar(true, focar);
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

  carregar(false).then(avisoDeChegada);
})();
