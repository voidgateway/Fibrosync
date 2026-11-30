const registrosService = require('../services/registros.service');

// lê a requisição e monta a resposta
//
// o paciente vem da sessão (req.pacienteId, sessao.middleware.js); as rotas exigem login

// GET /api/registros?de=2026-11-01&ate=2026-11-30
// os registros do período, do mais antigo para o mais recente
function listar(req, res) {
  const { pacienteId } = req;
  const { de, ate } = req.query;

  if (!registrosService.dataValida(de) || !registrosService.dataValida(ate) || de > ate) {
    return res.status(400).json({ error: 'Informe o período (de e ate, AAAA-MM-DD).' });
  }

  return res.json({ registros: registrosService.listar(pacienteId, de, ate) });
}

// GET /api/registros/2026-11-24
// 200 com o registro, ou { registro: null } quando o dia ainda não tem registro
// (dia vazio é o caso comum, não um erro)
function buscar(req, res) {
  const { pacienteId } = req;
  const { data } = req.params;

  if (!registrosService.dataValida(data)) {
    return res.status(400).json({ error: 'Informe a data (AAAA-MM-DD).' });
  }

  return res.json({ registro: registrosService.buscar(pacienteId, data) });
}

// POST /api/registros  { data, dor: [{ valor, hora }], regioes, humor, sono, cansaco, observacao }
// um registro por dia: 201 quando cria, 200 quando substitui o do mesmo dia
function salvar(req, res) {
  const corpo = req.body || {};
  const { registro, criado, erro, mensagem } = registrosService.salvar({
    ...corpo,
    pacienteId: req.pacienteId,
  });

  if (erro === 'paciente') return res.status(404).json({ error: 'Paciente não encontrado.' });
  if (erro === 'data') return res.status(400).json({ error: 'Informe a data (AAAA-MM-DD).' });
  if (erro === 'futuro') return res.status(400).json({ error: 'Este dia ainda não chegou.' });
  if (erro === 'leitura') {
    return res.status(403).json({ error: `Passou de ${registrosService.DIAS_EDITAVEIS} dias: este dia fica só para leitura.` });
  }
  if (erro) return res.status(400).json({ error: mensagem });

  return res.status(criado ? 201 : 200).json({ registro });
}

module.exports = { listar, buscar, salvar };
