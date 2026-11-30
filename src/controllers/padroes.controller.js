const padroesService = require('../services/padroes.service');

// lê a requisição e monta a resposta
//
// o paciente vem da sessão (req.pacienteId); a rota exige login

// GET /api/padroes?periodo=30
// GET /api/padroes?periodo=mes&ano=2026&mes=10
// periodo: 7, 30 (padrão) ou 90 dias, ou um mês (mes de 1 a 12)
function buscar(req, res) {
  const { pacienteId } = req;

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
