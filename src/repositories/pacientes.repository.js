const fs = require('node:fs');
const path = require('node:path');

// único lugar que lê/grava os mocks.
// o .json é lido uma vez ao subir o servidor; cadastro e troca de senha
// gravam de volta no arquivo. quando a API real existir, só este arquivo muda.
// PACIENTES_ARQUIVO troca o arquivo (os testes usam uma cópia temporária).
const ARQUIVO = process.env.PACIENTES_ARQUIVO || path.join(__dirname, '..', 'mocks', 'pacientes.json');

const pacientes = JSON.parse(fs.readFileSync(ARQUIVO, 'utf8'));

function gravar() {
  fs.writeFileSync(ARQUIVO, `${JSON.stringify(pacientes, null, 2)}\n`);
}

function buscarPorEmail(email) {
  const procurado = email.toLowerCase();
  return pacientes.find((paciente) => paciente.email.toLowerCase() === procurado) || null;
}

function buscarPorId(id) {
  return pacientes.find((paciente) => paciente.id === id) || null;
}

function criar({ nome, email, senha }) {
  const id = pacientes.reduce((maior, paciente) => Math.max(maior, paciente.id), 0) + 1;
  // conta nova começa sem o e-mail confirmado; as contas antigas do mock não têm o campo (= confirmadas)
  const paciente = { id, nome, email, senha, emailConfirmado: false };
  pacientes.push(paciente);
  gravar();
  return paciente;
}

function atualizarSenha(id, senha) {
  const paciente = buscarPorId(id);
  if (!paciente) return null;
  paciente.senha = senha;
  gravar();
  return paciente;
}

function confirmarEmail(id) {
  const paciente = buscarPorId(id);
  if (!paciente) return null;
  paciente.emailConfirmado = true;
  gravar();
  return paciente;
}

// muda só os campos que vierem (perfil, e-mail, preferências)
function atualizar(id, campos) {
  const paciente = buscarPorId(id);
  if (!paciente) return null;
  Object.assign(paciente, campos);
  gravar();
  return paciente;
}

function apagar(id) {
  const i = pacientes.findIndex((paciente) => paciente.id === id);
  if (i === -1) return false;
  pacientes.splice(i, 1);
  gravar();
  return true;
}

module.exports = { buscarPorEmail, buscarPorId, criar, atualizarSenha, confirmarEmail, atualizar, apagar };
