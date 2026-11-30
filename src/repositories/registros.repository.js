const fs = require('node:fs');
const path = require('node:path');

// único lugar que lê/grava os registros do dia nos mocks.
// o .json é lido uma vez ao subir o servidor; salvar um registro grava de volta no arquivo.
// quando a API real existir, só este arquivo muda.
// REGISTROS_ARQUIVO troca o arquivo (os testes usam uma cópia temporária).
const ARQUIVO = process.env.REGISTROS_ARQUIVO || path.join(__dirname, '..', 'mocks', 'registros.json');

const registros = JSON.parse(fs.readFileSync(ARQUIVO, 'utf8'));

function gravar() {
  fs.writeFileSync(ARQUIVO, `${JSON.stringify(registros, null, 2)}\n`);
}

// registros do paciente, do mais antigo para o mais recente
function listarPorPaciente(pacienteId) {
  return registros
    .filter((registro) => registro.pacienteId === pacienteId)
    .sort((a, b) => a.data.localeCompare(b.data));
}

// um registro por dia
function buscarPorData(pacienteId, data) {
  return registros.find((registro) => registro.pacienteId === pacienteId && registro.data === data) || null;
}

// cria o registro do dia ou substitui o que já existe; devolve { registro, criado }
function salvar(dados) {
  const existente = buscarPorData(dados.pacienteId, dados.data);

  if (existente) {
    Object.assign(existente, dados, { id: existente.id });
    gravar();
    return { registro: existente, criado: false };
  }

  const id = registros.reduce((maior, registro) => Math.max(maior, registro.id), 0) + 1;
  const registro = { id, ...dados };
  registros.push(registro);
  gravar();
  return { registro, criado: true };
}

// apaga todos os registros do paciente; devolve quantos eram
function apagarPorPaciente(pacienteId) {
  const antes = registros.length;
  for (let i = registros.length - 1; i >= 0; i--) {
    if (registros[i].pacienteId === pacienteId) registros.splice(i, 1);
  }
  gravar();
  return antes - registros.length;
}

module.exports = { listarPorPaciente, buscarPorData, salvar, apagarPorPaciente };
