const padroesService = require('../services/padroes.service');

// lê a requisição e monta a resposta
//
// TODO(sessão): como as outras rotas, confia no pacienteId que vem da tela.

// GET /api/padroes?pacienteId=1&periodo=30
// GET /api/padroes?pacienteId=1&periodo=mes&ano=2026&mes=10
// periodo: 7, 30 (padrão) ou 90 dias, ou um mês (mes de 1 a 12)
function buscar(req, res) {
  const pacienteId = Number(req.query.pacienteId);
  if (!Number.isInteger(pacienteId) || pacienteId <= 0) {
    return res.status(400).json({ error: 'Informe um paciente válido.' });
  }

  const tipo = req.query.periodo || '30';
  let periodo;
  if (tipo === 'mes') {
    const ano = Number(req.query.ano);
    const mes = Number(req.query.mes);
    if (!Number.isInteger(ano) || ano < 2000 || !Number.isInteger(mes) || mes < 1 || mes > 12) {
      return res.status(400).json({ error: 'Informe o ano e o mês (1 a 12).' });
    }
    periodo = { tipo, ano, mes };
  } else if (padroesService.PERIODOS.includes(Number(tipo))) {
    periodo = { tipo: String(Number(tipo)) };
  } else {
    return res.status(400).json({ error: 'Período: 7, 30, 90 ou mes.' });
  }

  const padroes = padroesService.montar(pacienteId, periodo);
  if (!padroes) return res.status(404).json({ error: 'Paciente não encontrado.' });

  return res.json(padroes);
}

module.exports = { buscar };
