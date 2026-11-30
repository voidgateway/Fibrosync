// Calendário (componentes/calendario.css). Datas sempre como 'AAAA-MM-DD' (hora local).
//   var cal = calendario.ligar(div, {
//     hoje: '2026-11-24',
//     selecionado: '2026-11-20',
//     compacto: true,                                  // versão menor (seletor do Registro)
//     grande: true,                                    // versão maior (Histórico)
//     minimo: '2026-09-08',                            // não navega para antes do mês deste dia
//     dores: { 'AAAA-MM-DD': dor },                    // dores já conhecidas (no lugar de carregarMes)
//     carregarMes: function (ano, mes) { return Promise<{ 'AAAA-MM-DD': dor }> },
//     podeEscolher: function (data) { return true },   // os outros ficam apagados
//     decorar: function (data) { return { classe, html, rotulo } }, // marcas extras no dia
//     hojeEscolhe: true,                               // "Hoje" também escolhe o dia de hoje
//     aoEscolher: function (data) { … },
//     aoMudarMes: function (ano, mes) { … },
//   });
//   cal.focar()          -> põe o foco no dia escolhido
//   cal.mostrar(data)    -> escolhe o dia e vai ao mês dele (sem chamar aoEscolher)
//   cal.redesenhar()     -> desenha de novo (depois de mudar o que decorar() devolve)
//   cal.mes()            -> { ano, mes } do mês à vista
//
// Teclado (protótipo de 11/11/2026): um dia só na ordem de Tab; setas movem o dia, Home/End vão ao
// começo e ao fim da semana, PageUp/PageDown trocam o mês (Shift = ano). O nome do mês abre meses e
// anos (Esc volta). "Hoje" volta ao mês atual. Cada dia anuncia a data e a dor ("sem registro").
(function () {
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  var SEM3 = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  var ICONES = '../../assets/icones/';

  function iso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function data(texto) {
    var p = texto.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function somar(d, dias) {
    var nova = new Date(d);
    nova.setDate(nova.getDate() + dias);
    return nova;
  }
  function icone(nome) {
    return '<span class="icone" style="--icone: url(' + ICONES + nome + '.svg)" aria-hidden="true"></span>';
  }

  var uid = 0;

  function ligar(raiz, opcoes) {
    var id = 'cal' + (++uid);
    var hoje = data(opcoes.hoje);
    var minimo = opcoes.minimo ? data(opcoes.minimo) : null;
    var escolhido = opcoes.selecionado ? data(opcoes.selecionado) : new Date(hoje);
    var foco = new Date(escolhido);
    var vista = new Date(foco.getFullYear(), foco.getMonth(), 1);
    var anoEscolha = vista.getFullYear();
    var dores = Object.assign({}, opcoes.dores); // 'AAAA-MM-DD' -> dor do dia
    var carregados = {};

    raiz.classList.add('calendario');
    if (opcoes.compacto) raiz.classList.add('calendario-compacto');
    if (opcoes.grande) raiz.classList.add('calendario-grande');
    raiz.innerHTML = '<div class="calendario-topo">'
      + '<button type="button" class="btn btn-quiet btn-icone" data-anterior aria-label="Mês anterior">' + icone('chevron-esquerda') + '</button>'
      + '<button type="button" class="btn btn-quiet calendario-mes" data-mes aria-expanded="false" aria-controls="' + id + '-escolha"></button>'
      + '<button type="button" class="btn btn-quiet btn-icone" data-proximo aria-label="Próximo mês">' + icone('chevron-direita') + '</button>'
      + '<button type="button" class="btn btn-secondary calendario-hoje" data-hoje>Hoje</button></div>'
      + '<div class="calendario-semana" aria-hidden="true">' + SEM3.map(function (s) { return '<span>' + s + '</span>'; }).join('') + '</div>'
      + '<div class="calendario-grade" role="grid" aria-labelledby="' + id + '-rotulo" data-grade></div>'
      + '<div class="calendario-escolha" id="' + id + '-escolha"><div class="calendario-ano">'
      + '<button type="button" class="btn btn-quiet btn-icone" data-ano-anterior aria-label="Ano anterior">' + icone('chevron-esquerda') + '</button>'
      + '<span data-ano></span>'
      + '<button type="button" class="btn btn-quiet btn-icone" data-ano-proximo aria-label="Próximo ano">' + icone('chevron-direita') + '</button></div>'
      + '<div class="calendario-meses" data-meses></div></div>'
      + '<span id="' + id + '-rotulo" hidden></span>';

    var $ = function (s) { return raiz.querySelector(s); };
    var mesmoDia = function (a, b) { return iso(a) === iso(b); };

    function carregar() {
      var chave = vista.getFullYear() + '-' + vista.getMonth();
      if (carregados[chave] || !opcoes.carregarMes) return;
      carregados[chave] = true;
      opcoes.carregarMes(vista.getFullYear(), vista.getMonth()).then(function (mapa) {
        Object.keys(mapa || {}).forEach(function (k) { dores[k] = mapa[k]; });
        var focado = raiz.contains(document.activeElement) && document.activeElement.classList.contains('calendario-dia');
        desenhar(focado);
      }).catch(function () { carregados[chave] = false; });
    }

    function desenhar(moverFoco) {
      var ano = vista.getFullYear();
      var mes = vista.getMonth();
      $('[data-mes]').innerHTML = MESES[mes] + ' de ' + ano + ' ' + icone('chevron-baixo');
      $('#' + id + '-rotulo').textContent = MESES[mes] + ' de ' + ano;
      $('[data-proximo]').disabled = ano === hoje.getFullYear() && mes === hoje.getMonth();
      $('[data-anterior]').disabled = !!minimo && ano === minimo.getFullYear() && mes === minimo.getMonth();

      var inicio = somar(new Date(ano, mes, 1), -new Date(ano, mes, 1).getDay());
      var ultimo = new Date(ano, mes + 1, 0);
      var html = '';
      for (var semana = 0; semana < 6; semana++) {
        var primeiro = somar(inicio, semana * 7);
        if (primeiro > ultimo) break;
        html += '<div class="calendario-linha" role="row">';
        for (var i = 0; i < 7; i++) {
          var d = somar(primeiro, i);
          var chave = iso(d);
          var doMes = d.getMonth() === mes;
          var futuro = d > hoje;
          var dor = doMes && !futuro && dores[chave] !== undefined ? dores[chave] : null;
          var escolhivel = !futuro && (!opcoes.podeEscolher || opcoes.podeEscolher(chave));
          var extra = doMes && opcoes.decorar ? opcoes.decorar(chave) || {} : {};
          var classes = 'calendario-dia' + (doMes ? '' : ' outro-mes') + (futuro ? ' futuro' : '')
            + (!futuro && !escolhivel ? ' fora' : '') + (dor !== null ? ' com-registro' : '') + (mesmoDia(d, hoje) ? ' hoje' : '')
            + (extra.classe ? ' ' + extra.classe : '');
          var rotulo = SEMANA[d.getDay()] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()] + (mesmoDia(d, hoje) ? ', hoje' : '')
            + ', ' + (futuro ? 'ainda não chegou' : dor === null ? 'sem registro' : 'dor ' + dor + ' de 10') + (extra.rotulo || '');
          html += '<button type="button" role="gridcell" class="' + classes + '" data-dia="' + chave + '"'
            + ' tabindex="' + (mesmoDia(d, foco) ? 0 : -1) + '" aria-selected="' + mesmoDia(d, escolhido) + '"'
            + ' aria-label="' + rotulo + '"' + (escolhivel ? '' : ' aria-disabled="true"') + '>'
            + '<span class="calendario-n">' + d.getDate() + '</span>' + (extra.html || '')
            // a largura desconta o respiro dos dois lados (--calendario-respiro: 8; 12 na versão grande)
            + (dor !== null ? '<span class="calendario-dor" style="width: calc((100% - var(--calendario-respiro) * 2) * ' + (dor / 10) + ')"></span>' : '')
            + '</button>';
        }
        html += '</div>';
      }
      $('[data-grade]').innerHTML = html;
      if (moverFoco) {
        var dia = raiz.querySelector('.calendario-dia[tabindex="0"]');
        if (dia) dia.focus({ preventScroll: true });
      }
      carregar();
    }

    // avisa quem usa quando o mês à vista muda (por qualquer caminho)
    var mesAvisado = '';
    function avisarMes() {
      var chave = vista.getFullYear() + '-' + vista.getMonth();
      if (chave === mesAvisado) return;
      mesAvisado = chave;
      if (opcoes.aoMudarMes) opcoes.aoMudarMes(vista.getFullYear(), vista.getMonth());
    }
    function verMes(ano, mes, moverFoco) {
      vista = new Date(ano, mes, 1);
      desenhar(moverFoco);
      avisarMes();
    }

    function irPara(d) {
      if (d > hoje) d = new Date(hoje);
      if (minimo && d < minimo) d = new Date(minimo);
      foco = d;
      verMes(d.getFullYear(), d.getMonth(), true);
    }

    $('[data-grade]').addEventListener('click', function (e) {
      var dia = e.target.closest('.calendario-dia');
      if (!dia || dia.getAttribute('aria-disabled') === 'true') return;
      escolhido = data(dia.dataset.dia);
      foco = new Date(escolhido);
      desenhar(true);
      if (opcoes.aoEscolher) opcoes.aoEscolher(dia.dataset.dia);
    });

    $('[data-grade]').addEventListener('keydown', function (e) {
      var f = new Date(foco);
      var alvo = null;
      if (e.key === 'ArrowLeft') alvo = somar(f, -1);
      else if (e.key === 'ArrowRight') alvo = somar(f, 1);
      else if (e.key === 'ArrowUp') alvo = somar(f, -7);
      else if (e.key === 'ArrowDown') alvo = somar(f, 7);
      else if (e.key === 'Home') alvo = somar(f, -f.getDay());
      else if (e.key === 'End') alvo = somar(f, 6 - f.getDay());
      else if (e.key === 'PageUp') alvo = new Date(f.getFullYear() - (e.shiftKey ? 1 : 0), f.getMonth() - (e.shiftKey ? 0 : 1), Math.min(f.getDate(), 28));
      else if (e.key === 'PageDown') alvo = new Date(f.getFullYear() + (e.shiftKey ? 1 : 0), f.getMonth() + (e.shiftKey ? 0 : 1), Math.min(f.getDate(), 28));
      if (alvo) {
        e.preventDefault();
        irPara(alvo);
      }
    });

    $('[data-anterior]').addEventListener('click', function () {
      foco = new Date(vista.getFullYear(), vista.getMonth() - 1, 1);
      verMes(foco.getFullYear(), foco.getMonth(), false);
    });
    $('[data-proximo]').addEventListener('click', function () {
      foco = new Date(vista.getFullYear(), vista.getMonth() + 1, 1);
      verMes(foco.getFullYear(), foco.getMonth(), false);
    });
    $('[data-hoje]').addEventListener('click', function () {
      if (opcoes.hojeEscolhe) {
        escolhido = new Date(hoje);
        if (opcoes.aoEscolher) opcoes.aoEscolher(iso(hoje));
      }
      irPara(new Date(hoje));
    });

    // meses e anos
    function meses() {
      $('[data-ano]').textContent = anoEscolha;
      $('[data-ano-proximo]').disabled = anoEscolha >= hoje.getFullYear();
      $('[data-ano-anterior]').disabled = !!minimo && anoEscolha <= minimo.getFullYear();
      $('[data-meses]').innerHTML = MES3.map(function (s, i) {
        var atual = i === vista.getMonth() && anoEscolha === vista.getFullYear();
        var depois = anoEscolha === hoje.getFullYear() && i > hoje.getMonth();
        var antes = !!minimo && new Date(anoEscolha, i + 1, 0) < minimo;
        return '<button type="button" data-m="' + i + '" aria-current="' + atual + '"' + (depois || antes ? ' disabled' : '') + ' aria-label="' + MESES[i] + ' de ' + anoEscolha + '">' + s + '</button>';
      }).join('');
    }
    function abrirEscolha() {
      anoEscolha = vista.getFullYear();
      raiz.classList.add('escolhendo');
      $('[data-mes]').setAttribute('aria-expanded', 'true');
      meses();
      ($('[data-m][aria-current="true"]') || $('[data-m]')).focus();
    }
    function fecharEscolha() {
      raiz.classList.remove('escolhendo');
      $('[data-mes]').setAttribute('aria-expanded', 'false');
    }
    $('[data-mes]').addEventListener('click', function () {
      if (raiz.classList.contains('escolhendo')) {
        fecharEscolha();
        desenhar(true);
      } else abrirEscolha();
    });
    $('[data-meses]').addEventListener('click', function (e) {
      var botao = e.target.closest('[data-m]');
      if (!botao || botao.disabled) return;
      foco = new Date(anoEscolha, Number(botao.dataset.m), 1);
      if (minimo && foco < minimo) foco = new Date(minimo);
      fecharEscolha();
      verMes(anoEscolha, Number(botao.dataset.m), true);
    });
    $('[data-ano-anterior]').addEventListener('click', function () { anoEscolha--; meses(); });
    $('[data-ano-proximo]').addEventListener('click', function () { anoEscolha++; meses(); });
    raiz.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && raiz.classList.contains('escolhendo')) {
        e.stopPropagation(); // Esc fecha só a escolha de mês, não o balão em volta
        fecharEscolha();
        desenhar(true);
      }
    });

    desenhar(false);
    mesAvisado = vista.getFullYear() + '-' + vista.getMonth(); // o mês inicial não é mudança

    return {
      focar: function () {
        var dia = raiz.querySelector('.calendario-dia[tabindex="0"]');
        if (dia) dia.focus({ preventScroll: true });
      },
      mostrar: function (texto) {
        escolhido = data(texto);
        foco = new Date(escolhido);
        if (raiz.classList.contains('escolhendo')) fecharEscolha();
        verMes(foco.getFullYear(), foco.getMonth(), false);
      },
      redesenhar: function () { desenhar(false); },
      mes: function () { return { ano: vista.getFullYear(), mes: vista.getMonth() }; },
    };
  }

  window.calendario = { ligar: ligar, iso: iso, MESES: MESES, SEMANA: SEMANA };
})();
