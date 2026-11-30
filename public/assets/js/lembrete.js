// Lembrete diário (Configurações › Lembrete, 29/11/2026): notificação do navegador no horário
// escolhido, só enquanto o app estiver aberto numa aba (não há servidor de push).
//   <script src="../../assets/js/lembrete.js" defer></script>   (nas telas do app)
//
// Regras (bloco E de 14/11/2026 e o texto de Configurações):
// - convite curto e neutro, sem contagem de dias seguidos;
// - não avisa se o dia já foi registrado;
// - um aviso por dia, mesmo com várias abas abertas;
// - se a pessoa não abrir o aviso por 3 dias, ele para de insistir naquela semana (volta no domingo).
//
// A escolha mora na conta (PATCH /api/pacientes/:id/preferencias). Configurações também a guarda
// neste navegador ('fibrosync:lembrete:<id>'), para as outras telas não precisarem perguntar ao servidor.
(function () {
  if (!('Notification' in window)) return;

  var parametros = new URLSearchParams(window.location.search);
  var pacienteId = Number(parametros.get('paciente')) || 1;
  var CHAVE = 'fibrosync:lembrete:' + pacienteId;
  var CHAVE_ESTADO = 'fibrosync:lembrete-estado:' + pacienteId; // { avisadoEm, ignorados, pausaAte }

  function ler(chave) { try { return JSON.parse(localStorage.getItem(chave)); } catch (e) { return null; } }
  function gravar(chave, valor) { try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* sem armazenamento */ } }
  function iso(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  var relogio = null;

  function agendar() {
    clearTimeout(relogio);
    var lembrete = ler(CHAVE);
    if (!lembrete || !lembrete.ligado || Notification.permission !== 'granted') return;
    var p = lembrete.hora.split(':').map(Number);
    var agora = new Date();
    var alvo = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), p[0], p[1]);
    var estado = ler(CHAVE_ESTADO) || {};
    // já passou do horário hoje e ainda não avisou: avisa agora; senão, espera o horário
    if (alvo <= agora && estado.avisadoEm !== iso(agora)) alvo = agora;
    else if (alvo <= agora) alvo.setDate(alvo.getDate() + 1);
    // setTimeout não aceita esperas muito longas; acima de 1 dia, agenda de novo amanhã
    relogio = setTimeout(avisar, Math.min(alvo - agora, 86400000));
  }

  function avisar() {
    var hoje = iso(new Date());
    var estado = ler(CHAVE_ESTADO) || { ignorados: 0 };
    if (estado.avisadoEm === hoje || (estado.pausaAte && hoje < estado.pausaAte)) return agendar();
    fetch('/api/registros/' + hoje + '?pacienteId=' + pacienteId)
      .then(function (r) { return r.ok ? r.json() : { registro: null }; })
      .then(function (corpo) {
        var atual = ler(CHAVE_ESTADO) || { ignorados: 0 };
        if (atual.avisadoEm === hoje) return; // outra aba avisou enquanto isso
        atual.avisadoEm = hoje;
        if (corpo.registro) { gravar(CHAVE_ESTADO, atual); return; } // já registrou: não conta como ignorado
        // conta como ignorado até a pessoa abrir; no 3º seguido, pausa até o próximo domingo
        atual.ignorados = (atual.ignorados || 0) + 1;
        if (atual.ignorados >= 3) {
          var domingo = new Date();
          domingo.setDate(domingo.getDate() + (7 - domingo.getDay()));
          atual.pausaAte = iso(domingo);
          atual.ignorados = 0;
        }
        gravar(CHAVE_ESTADO, atual);
        var aviso = new Notification('Registro do dia', {
          body: 'Como está a dor hoje? Leva menos de um minuto.',
          icon: '/assets/marca/favicon.svg',
          tag: 'fibrosync-lembrete', // um só, mesmo com várias abas
        });
        aviso.onclick = function () {
          var e = ler(CHAVE_ESTADO) || {};
          e.ignorados = 0;
          gravar(CHAVE_ESTADO, e);
          window.focus();
          window.location.href = '/registro-diario/' + (parametros.has('paciente') ? '?paciente=' + pacienteId : '');
          aviso.close();
        };
      })
      .catch(function () { /* sem rede: tenta amanhã */ })
      .then(agendar);
  }

  // Configurações avisa quando a escolha muda nesta aba; outras abas ouvem pelo storage
  window.addEventListener('storage', function (e) { if (e.key === CHAVE) agendar(); });
  window.lembrete = { agendar: agendar };
  agendar();
})();
