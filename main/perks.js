// Dados de perks em PT-BR vindos da API dbd.tricky.lol (extraídos dos arquivos do jogo).
// Usado pelo app (atualiza sozinho ao abrir) e pela linha de comando:
//   node main/perks.js            → regenera renderer/data/perks.js + relatório (usado pela skill /atualizar-dbd)
'use strict';
const fs = require('fs');
const path = require('path');
const imagens = require('./imagens');

const API = 'https://dbd.tricky.lol/api/';
const UA = 'nevoa-dbd/1.0';
const KEYWORDS = {
  haste: 'Pressa', exhausted: 'Exausto', broken: 'Quebrado', exposed: 'Exposto',
  undetectable: 'Indetectável', oblivious: 'Alheio', endurance: 'Resistência',
  hindered: 'Lentidão', blindness: 'Cegueira', elusive: 'Esquivo',
  hemorrhage: 'Hemorragia', mangled: 'Mutilado', deepwound: 'Ferimento Profundo',
  incapacitated: 'Incapacitado', madness: 'Loucura', cursed: 'Amaldiçoado',
};
const INPUTS = { activatablebutton1: 'Habilidade Ativa 1', activatablebutton2: 'Habilidade Ativa 2', useitem: 'Usar Item' };

const escAttr = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// As descrições vão para innerHTML: só passam as tags e classes que o app usa; o resto vira texto ou some.
const TAGS = new Set(['b', 'strong', 'i', 'em', 'u', 'p', 'ul', 'ol', 'li', 'br', 'span']);
const CLASSES = new Set(['val', 'val unk', 'kw', 'kbd']);
function limparHtml(html) {
  return String(html || '').replace(/<(\/?)([a-z][a-z0-9]*)((?:\s+[a-z-]+="[^"<>]*")*)\s*\/?>|[<>]/gi, (m, fecha, tag, attrs) => {
    if (!tag) return m === '<' ? '&lt;' : '&gt;';
    const t = tag.toLowerCase();
    if (!TAGS.has(t)) return '';
    if (fecha) return `</${t}>`;
    let out = '';
    for (const [, k, v] of attrs.matchAll(/([a-z-]+)="([^"<>]*)"/gi)) {
      const nome = k.toLowerCase();
      if (nome === 'title' || (nome === 'class' && CLASSES.has(v))) out += ` ${nome}="${v}"`;
    }
    return `<${t}${out}>`;
  });
}

async function get(endpoint) {
  const r = await fetch(API + endpoint, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${endpoint}: HTTP ${r.status}`);
  return r.json();
}

function fmtNum(v) { return String(v).replace('.', ','); }

function render(desc, tunables) {
  return desc.replace(/\{([^}]+)\}/g, (m, inner) => {
    const [kind, ...rest] = inner.split('.');
    const name = rest[rest.length - 1] || '';
    if (kind === 'Tunable') {
      const vals = tunables[name.toLowerCase()];
      if (!vals || !vals.length) return '<b class="val unk" title="Valor ausente na fonte de dados">?</b>';
      const s = vals.map(fmtNum);
      return `<b class="val">${new Set(s).size === 1 ? s[0] : s.join('/')}</b>`;
    }
    if (kind === 'Keyword') return `<span class="kw" title="${escAttr(name)}">${KEYWORDS[name.toLowerCase()] || name}</span>`;
    if (kind === 'Input') return `<span class="kbd">${INPUTS[name.toLowerCase()] || name}</span>`;
    return m;
  }).replace(/%%/g, '%');
}

async function fetchPerks() {
  const [versions, pt, en, chars] = await Promise.all([
    get('versions'), get('perks?locale=pt-BR'), get('perks'), get('characters?locale=pt-BR'),
  ]);
  const perks = {};
  for (const [id, p] of Object.entries(pt)) {
    const c = p.character != null ? chars[String(p.character)] : null;
    perks[id] = {
      nome: p.name,
      nomeEn: (en[id] && en[id].name) || p.name,
      papel: p.role === 'survivor' ? 'sobrevivente' : 'assassino',
      personagem: p.character == null ? 'Geral' : (c && c.name) || null,   // null: a API não informou (ver completarPersonagens)
      descricao: limparHtml(render(p.description || '', p.tunables || {})),
      categorias: p.categories || [],
      icone: (p.image || '').split('/').pop(),
    };
  }
  const meta = {
    versao: (versions.perks && versions.perks.version) || '?',
    atualizadoEm: new Date().toISOString().slice(0, 16),
    total: Object.keys(perks).length,
  };
  return { meta, perks };
}

// Às vezes a API devolve personagens sem nome (aconteceu com 9 assassinos na v10.3.2).
// Nesses casos vale o nome já conhecido para o mesmo perk; sem ele, '?'.
function completarPersonagens(perks, conhecidos) {
  for (const [id, p] of Object.entries(perks)) {
    if (!p.personagem) p.personagem = (conhecidos && conhecidos[id] && conhecidos[id].personagem) || '?';
  }
  return perks;
}

// O arquivo do projeto leva só nomes e identificação: as descrições são texto do jogo e cada
// instalação baixa as suas da API na primeira abertura.
function semDescricao(perks) {
  return Object.fromEntries(Object.entries(perks).map(([id, { descricao, ...p }]) => [id, p]));
}

function toJs(data) {
  return '// Gerado por main/perks.js — não edite à mão. Sem as descrições, que o app baixa ao abrir.\n' +
    'window.DBD = window.DBD || {};\n' +
    `window.DBD.perksMeta = ${JSON.stringify(data.meta)};\n` +
    `window.DBD.perks = ${JSON.stringify(semDescricao(data.perks))};\n`;
}

function parseJs(txt) {
  const meta = JSON.parse(txt.match(/window\.DBD\.perksMeta = (\{.*?\});/s)[1]);
  const perks = JSON.parse(txt.match(/window\.DBD\.perks = (\{.*\});/s)[1]);
  return { meta, perks };
}

// ── uso pelo app: cache em userData, atualiza no máximo 1x a cada 12h ──
async function loadForApp(userDataDir, bundledFile) {
  const cache = path.join(userDataDir, 'perks.json');
  let data = null;
  try { data = JSON.parse(fs.readFileSync(cache, 'utf8')); } catch { /* sem cache */ }
  const age = data ? Date.now() - fs.statSync(cache).mtimeMs : Infinity;
  if (age > 12 * 3600e3) {
    try {
      data = await fetchPerks();
      fs.writeFileSync(cache, JSON.stringify(data));
    } catch (e) {
      console.warn('[perks] sem atualização:', e.message);
    }
  }
  const embutido = parseJs(fs.readFileSync(bundledFile, 'utf8'));
  if (!data) data = embutido;
  completarPersonagens(data.perks, embutido.perks);
  // o cache pode ter sido gravado por uma versão anterior, sem o filtro
  for (const p of Object.values(data.perks)) if (p.descricao) p.descricao = limparHtml(p.descricao);
  return data;
}

// ── uso pela linha de comando (skill /atualizar-dbd) ──
async function cli() {
  const root = path.resolve(__dirname, '..');
  const bundled = path.join(root, 'renderer/data/perks.js');
  const buildsFile = path.join(root, 'renderer/data/builds.js');
  const cacheDir = path.join(root, 'tools/cache');
  fs.mkdirSync(cacheDir, { recursive: true });
  // a última versão completa (com descrições) fica só no cache local, para o "antes × depois"
  const completo = path.join(cacheDir, 'perks-completos.json');
  const old = fs.existsSync(completo) ? JSON.parse(fs.readFileSync(completo, 'utf8'))
    : fs.existsSync(bundled) ? parseJs(fs.readFileSync(bundled, 'utf8')) : null;
  console.log('Baixando dados da API dbd.tricky.lol...');
  const data = await fetchPerks();
  const semNome = Object.keys(data.perks).filter(k => !data.perks[k].personagem);
  completarPersonagens(data.perks, old && old.perks);

  const L = [`# Relatório de atualização — ${new Date().toISOString().slice(0, 10)}`, `Versão dos dados (jogo): **${data.meta.versao}**`, ''];
  let changed = [];
  if (old) {
    const a = Object.keys(old.perks), b = Object.keys(data.perks);
    const novos = b.filter(k => !old.perks[k]).sort();
    const removidos = a.filter(k => !data.perks[k]).sort();
    changed = b.filter(k => old.perks[k] && ((old.perks[k].descricao != null && old.perks[k].descricao !== data.perks[k].descricao) || old.perks[k].nome !== data.perks[k].nome)).sort();
    L.push(`Versão anterior: **${old.meta.versao}**`, '');
    for (const [t, list] of [['Perks novos', novos], ['Perks removidos', removidos], ['Perks alterados', changed]]) {
      L.push(`## ${t} (${list.length})`);
      for (const k of list) { const p = data.perks[k] || old.perks[k]; L.push(`- \`${k}\` — ${p.nome} (${p.nomeEn}, ${p.personagem})`); }
      L.push('');
    }
    if (changed.length) {
      L.push('## Antes × depois (alterados)');
      const strip = s => String(s || '(sem descrição salva)').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      for (const k of changed) L.push(`### ${data.perks[k].nome}`, `- antes: ${strip(old.perks[k].descricao)}`, `- depois: ${strip(data.perks[k].descricao)}`, '');
    }
  }
  if (fs.existsSync(buildsFile)) {
    const txt = fs.readFileSync(buildsFile, 'utf8');
    const ids = new Set();
    for (const m of txt.matchAll(/(?:perks|alternativas):\s*\[([^\]]*)\]/g)) for (const n of m[1].matchAll(/['"]([^'"]+)['"]/g)) ids.add(n[1]);
    const missing = [...ids].filter(i => !data.perks[i]).sort();
    const affected = [...ids].filter(i => changed.includes(i)).sort();
    L.push(`## Builds — perks inexistentes (${missing.length})`, ...(missing.length ? missing.map(i => `- \`${i}\``) : ['- nenhum']), '');
    L.push(`## Builds — perks usados que foram alterados (${affected.length})`, ...(affected.length ? affected.map(i => `- \`${i}\` — ${data.perks[i].nome}`) : ['- nenhum']), '');
  }
  L.push(`## Personagem ausente na API (${semNome.length})`, ...(semNome.length ? semNome.map(k => `- \`${k}\` — ${data.perks[k].nome}: ${data.perks[k].personagem === '?' ? 'desconhecido, preencher à mão' : `mantido "${data.perks[k].personagem}"`}`) : ['- nenhum']), '');
  const icones = imagens.indice(imagens.pastaDados(), 'perks');
  const semIcone = Object.values(data.perks).filter(p => !icones.has(p.icone.toLowerCase()));
  L.push(`## Perks sem ícone (${semIcone.length})`, ...(semIcone.length ? semIcone.map(p => `- ${p.nome} (${p.nomeEn}) — ${p.icone}`) : ['- nenhum']), '');

  const report = L.join('\n');
  fs.writeFileSync(path.join(cacheDir, 'relatorio.md'), report);
  fs.writeFileSync(bundled, toJs(data));
  fs.writeFileSync(completo, JSON.stringify(data));
  console.log(report);
}

module.exports = { fetchPerks, loadForApp, parseJs, toJs, limparHtml, completarPersonagens };
if (require.main === module) cli().catch(e => { console.error(e); process.exit(1); });
