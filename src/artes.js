const fs = require('fs');
const path = require('path');

const TAMANHO = 64;

const FASES = {
  ovo: ['ovo1', 'ovo2', 'ovo3', 'ovo4'],
  girino: ['girino1', 'girino2', 'girino3', 'girino4'],
  sapo: ['sapo_normal', 'sapo_comendo', 'sapo_feliz', 'sapo_triste'],
};
const OBJETOS = ['mosca1', 'mosca2'];
const CENARIO = ['fundo', 'chao'];

// tamanho do png
function medir(dados) {
  if (dados.length < 24 || dados.toString('latin1', 1, 4) !== 'PNG') return null;
  return {largura: dados.readUInt32BE(16), altura: dados.readUInt32BE(20)};
}

function listar() {
  const lista = [];
  for (const [fase, quadros] of Object.entries(FASES))
    for (const q of quadros) lista.push({pasta: fase, nome: q, tipo: 'sprite'});
  for (const nome of OBJETOS) lista.push({pasta: 'objetos', nome, tipo: 'objeto'});
  for (const nome of CENARIO) lista.push({pasta: 'cenario', nome, tipo: 'cenario'});
  return lista;
}

function problema(tipo, medida) {
  if (!medida) return 'is not a valid PNG';
  const {largura, altura} = medida;
  if (tipo === 'sprite' && (largura !== altura || ![TAMANHO / 2, TAMANHO].includes(largura)))
    return `is ${largura}x${altura}, but must be 64x64`;
  if (tipo === 'objeto' && (largura > TAMANHO || altura > TAMANHO))
    return `is ${largura}x${altura}, but the limit is 64x64`;
  if (tipo === 'cenario' && (largura > 512 || altura > 512)) return `is ${largura}x${altura}, but the limit is 512x512`;
  return null;
}

function cores(raiz) {
  const pasta = path.join(raiz, 'cores');
  if (!fs.existsSync(pasta)) return [];
  return fs
    .readdirSync(pasta, {withFileTypes: true})
    .filter(d => d.isDirectory())
    .map(d => d.name);
}

function carregar(raiz, cor) {
  const imagens = {};
  const erros = [];
  const faltando = [];
  for (const {pasta, nome, tipo} of listar()) {
    const chave = `${pasta}/${nome}`;
    let arquivo = path.join(raiz, pasta, `${nome}.png`);
    if (tipo === 'sprite' && cores(raiz).includes(cor)) {
      const pintado = path.join(raiz, 'cores', cor, `${nome}.png`);
      if (fs.existsSync(pintado)) arquivo = pintado;
    }
    if (!fs.existsSync(arquivo)) {
      faltando.push(chave);
      continue;
    }
    const dados = fs.readFileSync(arquivo);
    const erro = problema(tipo, medir(dados));
    if (erro) erros.push(`${chave}.png ${erro}`);
    else imagens[chave] = `data:image/png;base64,${dados.toString('base64')}`;
  }
  return {imagens, erros, faltando};
}

module.exports = {FASES, cores, carregar};
