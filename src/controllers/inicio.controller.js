const inicioService = require('../services/inicio.service');

// lê a requisição e monta a resposta
//
// TODO(sessão): como as outras rotas, confia no pacienteId que vem da tela.

// GET /api/inicio?pacienteId=1
function buscar(req, res) {
  const pacienteId = Number(req.query.pacienteId);

  if (!Number.isInteger(pacienteId) || pacienteId <= 0) {
    return res.status(400).json({ error: 'Informe um paciente válido.' });
  }

  const inicio = inicioService.montar(pacienteId);

  if (!inicio) {
    return res.status(404).json({ error: 'Paciente não encontrado.' });
  }

  return res.json(inicio);
}

module.exports = { buscar };
