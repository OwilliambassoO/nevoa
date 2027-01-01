// Lê as estatísticas do Dead by Daylight que a PRÓPRIA STEAM guarda no computador
// (<Steam>/appcache/stats/UserGameStats_<conta>_381210.bin + o esquema UserGameStatsSchema_381210.bin).
// São arquivos do cliente Steam, não do jogo: nada de memória nem arquivos do jogo (seguro com o EasyAntiCheat).
// A Steam regrava o arquivo no fim de cada partida pública, com os contadores acumulados da conta.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { EventEmitter } = require('events');

const APP_ID = 381210;
const BASE_ID64 = 76561197960265728n;   // SteamID64 = BASE + id da conta

// ───────── formato binário KeyValues da Steam ─────────
// A Steam pode estar no meio da gravação: arquivo vazio ou cortado é erro, nunca "sem contadores".
// (Uma leitura vazia aceita como válida fazia a seguinte contar o total da conta como uma partida.)
function lerKV(buf) {
  let i = 0;
  function obj() {
    const o = {};
    for (;;) {
      if (i >= buf.length) throw new Error('KeyValues: arquivo incompleto');
      const t = buf[i++];
      if (t === 8 || t === 11) return o;
      const fim = buf.indexOf(0, i);
      if (fim < 0) throw new Error('KeyValues: arquivo incompleto');
      const k = buf.toString('utf8', i, fim); i = fim + 1;
      let v;
      switch (t) {
        case 0: v = obj(); break;
        case 1: { const z = buf.indexOf(0, i); if (z < 0) throw new Error('KeyValues: arquivo incompleto'); v = buf.toString('utf8', i, z); i = z + 1; break; }
        case 2: v = buf.readInt32LE(i); i += 4; break;
        case 3: v = buf.readFloatLE(i); i += 4; break;
        case 7: v = String(buf.readBigUInt64LE(i)); i += 8; break;
        default: throw new Error(`KeyValues: tipo ${t} desconhecido na posição ${i}`);
      }
      o[k] = v;
    }
  }
  return obj();
}

const int2float = n => { const b = Buffer.alloc(4); b.writeInt32LE(n); return b.readFloatLE(0); };

// ───────── onde está a Steam ─────────
function pastasSteam() {
  const c = [];
  if (process.env.NEVOA_STEAM) c.push(process.env.NEVOA_STEAM);          // testes: só a pasta indicada
  else if (process.platform === 'win32') {
    try {
      const out = execFileSync('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath'], { windowsHide: true, encoding: 'utf8' });
      const m = out.match(/SteamPath\s+REG_\w+\s+(.+)/);
      if (m) c.push(m[1].trim().replace(/\//g, '\\'));
    } catch { /* sem registro */ }
    c.push('C:\\Program Files (x86)\\Steam', 'C:\\Program Files\\Steam');
  } else {
    const h = os.homedir();
    c.push(path.join(h, '.local/share/Steam'), path.join(h, '.steam/steam'), path.join(h, '.steam/root'),
      path.join(h, '.var/app/com.valvesoftware.Steam/.local/share/Steam'));
  }
  const vistos = new Set(), ok = [];
  for (const p of c) {
    try {
      const real = fs.realpathSync(p);
      if (vistos.has(real) || !fs.existsSync(path.join(real, 'appcache', 'stats'))) continue;
      vistos.add(real); ok.push(real);
    } catch { /* não existe */ }
  }
  return ok;
}

// nomes das contas (config/loginusers.vdf, formato texto)
function nomesContas(steamDir) {
  const nomes = {};
  try {
    const txt = fs.readFileSync(path.join(steamDir, 'config', 'loginusers.vdf'), 'utf8');
    for (const m of txt.matchAll(/"(\d{17})"\s*\{([^}]*)\}/g)) {
      const p = m[2].match(/"PersonaName"\s*"([^"]*)"/);
      if (p) nomes[String(BigInt(m[1]) - BASE_ID64)] = p[1];
    }
  } catch { /* sem arquivo */ }
  return nomes;
}

// contas com estatísticas do DBD neste computador, da mais recente para a mais antiga
function contas() {
  const lista = [];
  for (const dir of pastasSteam()) {
    const nomes = nomesContas(dir);
    const stats = path.join(dir, 'appcache', 'stats');
    for (const f of fs.readdirSync(stats)) {
      const m = f.match(new RegExp(`^UserGameStats_(\\d+)_${APP_ID}\\.bin$`));
      if (!m) continue;
      const st = fs.statSync(path.join(stats, f));
      lista.push({ id: m[1], nome: nomes[m[1]] || `Conta ${m[1]}`, arquivo: path.join(stats, f), steamDir: dir, mtime: st.mtimeMs });
    }
  }
  // a mesma conta pode aparecer em duas pastas (links da Steam): fica a gravação mais recente
  const porConta = new Map();
  for (const c of lista.sort((a, b) => b.mtime - a.mtime)) if (!porConta.has(c.id)) porConta.set(c.id, c);
  return [...porConta.values()];
}

// ───────── esquema: id numérico → nome do contador, e a conquista ligada a ele (com texto em PT-BR) ─────────
const cacheEsquema = new Map();
function esquema(steamDir) {
  const arq = path.join(steamDir, 'appcache', 'stats', `UserGameStatsSchema_${APP_ID}.bin`);
  const mtime = fs.statSync(arq).mtimeMs;
  const c = cacheEsquema.get(arq);
  if (c && c.mtime === mtime) return c;
  const raiz = lerKV(fs.readFileSync(arq));
  const stats = Object.values(raiz)[0].stats;
  const porId = {}, conquistas = {};
  const pt = d => (d && (d.brazilian || d.english)) || '';
  for (const [id, s] of Object.entries(stats)) {
    if (s.name) porId[id] = { nome: s.name, float: s.type === 'FLOAT' };
    for (const b of Object.values(s.bits || {})) {
      const p = b.progress || {};
      const op = p.value && p.value.operand1;
      if (op && !conquistas[op]) {
        conquistas[op] = { titulo: pt(b.display && b.display.name).trim(), desc: pt(b.display && b.display.desc).trim(), max: Number(p.max_val) || null };
      }
    }
  }
  const r = { mtime, porId, conquistas };
  cacheEsquema.set(arq, r);
  return r;
}

// valores atuais de uma conta: { DBD_Escape: 626, DBD_GeneratorPct_float: 2948.7, ... }
function lerValores(conta) {
  const { porId } = esquema(conta.steamDir);
  const raiz = lerKV(fs.readFileSync(conta.arquivo));
  const cache = raiz.cache || Object.values(raiz)[0] || {};
  const v = {};
  for (const [id, e] of Object.entries(cache)) {
    const s = porId[id];
    if (!s || !e || typeof e !== 'object' || typeof e.data !== 'number') continue;
    v[s.nome] = s.float ? Math.round(int2float(e.data) * 100) / 100 : e.data;
  }
  if (!Object.keys(v).length) throw new Error('A Steam ainda não gravou estatísticas do Dead by Daylight nesta conta.');
  return v;
}

// ───────── observador: confere o arquivo a cada poucos segundos ─────────
const MAX_TENTATIVAS = 6;   // × 5 s
class SteamWatcher extends EventEmitter {
  constructor(intervalMs = 5000) {
    super();
    this.intervalMs = intervalMs;
    this.conta = null;
    this.visto = 0;
    this.falhas = 0;
    this.timer = null;
  }
  usarConta(conta) {
    this.conta = conta;
    this.visto = 0;
    this.falhas = 0;
  }
  // lê de novo na próxima conferência, mesmo que a data do arquivo não mude
  reler() { this.visto = 0; }
  // force: relê mesmo sem mudança de data (botão "Atualizar agora")
  verificar(force = false) {
    if (!this.conta) return null;
    let mtime;
    try { mtime = fs.statSync(this.conta.arquivo).mtimeMs; } catch (e) { this.emit('erro', e); return null; }
    if (!force && mtime === this.visto) return null;
    this.visto = mtime;
    try {
      const valores = lerValores(this.conta);
      const ev = { valores, mtime };
      this.falhas = 0;
      this.emit('valores', ev);
      return ev;
    } catch (e) {
      // pode ser a Steam gravando agora: tenta de novo e só avisa se continuar falhando
      this.reler();
      if (++this.falhas === MAX_TENTATIVAS || force) this.emit('erro', e);
      return null;
    }
  }
  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this.verificar(), this.intervalMs);
  }
  stop() { clearInterval(this.timer); this.timer = null; }
}

module.exports = { lerKV, pastasSteam, contas, esquema, lerValores, SteamWatcher, MAX_TENTATIVAS };
