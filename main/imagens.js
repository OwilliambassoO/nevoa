// Imagens opcionais que o próprio usuário coloca na pasta de dados do app (ver docs/GUIA-DE-IMAGENS.md):
//   <dados>/imagens/perks/<icone>.webp       ícones dos perks
//   <dados>/imagens/assassinos/<slug>.webp   retratos dos assassinos
// A interface pede nevoa-img://perks/<nome>; sem arquivo → 404 e a interface mostra as iniciais.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

const ESQUEMA = 'nevoa-img';
const TIPOS = ['perks', 'assassinos'];
const MIME = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

// mesma pasta do app.getPath('userData'), para quando roda fora do Electron (node main/perks.js)
function pastaDados() {
  if (process.env.NEVOA_DATA) return process.env.NEVOA_DATA;
  const base = process.platform === 'win32'
    ? process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
    : process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(base, 'Névoa');
}

const pastaImagens = dados => path.join(dados, 'imagens');

function criarPastas(dados) {
  for (const t of TIPOS) fs.mkdirSync(path.join(pastaImagens(dados), t), { recursive: true });
}

// nome sem extensão, em minúsculas → arquivo (aceita maiúsculas/minúsculas diferentes e .webp/.png/.jpg)
function indice(dados, tipo) {
  const dir = path.join(pastaImagens(dados), tipo);
  const mapa = new Map();
  let arquivos = [];
  try { arquivos = fs.readdirSync(dir); } catch { /* pasta não existe */ }
  for (const f of arquivos) {
    const { name, ext } = path.parse(f);
    if (MIME[ext.toLowerCase()]) mapa.set(name.toLowerCase(), path.join(dir, f));
  }
  return mapa;
}

// só devolve arquivos listados na pasta, então a URL não consegue sair dela
function localizar(dados, url) {
  let tipo, nome;
  try {
    const u = new URL(url);
    tipo = u.hostname;
    nome = decodeURIComponent(u.pathname.slice(1)).toLowerCase();
  } catch { return null; }
  return TIPOS.includes(tipo) ? indice(dados, tipo).get(nome) || null : null;
}

// nomes disponíveis, para a interface só pedir o que existe
function listar(dados) {
  return Object.fromEntries(TIPOS.map(t => [t, [...indice(dados, t).keys()]]));
}

async function responder(dados, url) {
  const arquivo = localizar(dados, url);
  if (!arquivo) return new Response(null, { status: 404 });
  try {
    const corpo = await fs.promises.readFile(arquivo);
    return new Response(corpo, { headers: { 'content-type': MIME[path.extname(arquivo).toLowerCase()] } });
  } catch { return new Response(null, { status: 404 }); }
}

module.exports = { ESQUEMA, pastaDados, criarPastas, listar, indice, localizar, responder };
