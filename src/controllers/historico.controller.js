const historicoService = require('../services/historico.service');

// lê a requisição e monta a resposta
//
// o paciente vem da sessão (req.pacienteId); a rota exige login

// GET /api/historico
function buscar(req, res) {
  const { pacienteId } = req;

  const historico = historicoService.montar(pacienteId);

  if (!historico) {
    return res.status(404).json({ error: 'Paciente não encontrado.' });
  }

  return res.json(historico);
}

module.exports = { buscar };
