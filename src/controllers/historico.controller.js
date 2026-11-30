const historicoService = require('../services/historico.service');

// lê a requisição e monta a resposta
//
// TODO(sessão): como as outras rotas, confia no pacienteId que vem da tela.

// GET /api/historico?pacienteId=1
function buscar(req, res) {
  const pacienteId = Number(req.query.pacienteId);

  if (!Number.isInteger(pacienteId) || pacienteId <= 0) {
    return res.status(400).json({ error: 'Informe um paciente válido.' });
  }

  const historico = historicoService.montar(pacienteId);

  if (!historico) {
    return res.status(404).json({ error: 'Paciente não encontrado.' });
  }

  return res.json(historico);
}

module.exports = { buscar };
