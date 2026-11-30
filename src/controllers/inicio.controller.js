const inicioService = require('../services/inicio.service');

// lê a requisição e monta a resposta
//
// o paciente vem da sessão (req.pacienteId); a rota exige login

// GET /api/inicio
function buscar(req, res) {
  const { pacienteId } = req;

  const inicio = inicioService.montar(pacienteId);

  if (!inicio) {
    return res.status(404).json({ error: 'Paciente não encontrado.' });
  }

  return res.json(inicio);
}

module.exports = { buscar };
