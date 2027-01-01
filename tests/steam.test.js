'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const steam = require('../main/steam');

// escreve o KeyValues binário da Steam: objeto = 0, texto = 1, inteiro = 2
function kv(obj) {
  const partes = [];
  for (const [k, v] of Object.entries(obj)) {
    const nome = Buffer.from(`${k}\0`);
    if (typeof v === 'object') partes.push(Buffer.from([0]), nome, kv(v));
    else if (typeof v === 'string') partes.push(Buffer.from([1]), nome, Buffer.from(`${v}\0`));
    else { const n = Buffer.alloc(4); n.writeInt32LE(v); partes.push(Buffer.from([2]), nome, n); }
  }
  return Buffer.concat([...partes, Buffer.from([8])]);
}
const floatComoInt = f => { const b = Buffer.alloc(4); b.writeFloatLE(f); return b.readInt32LE(0); };

function steamFalsa(t) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'nevoa-steam-')));
  const stats = path.join(dir, 'appcache/stats');
  fs.mkdirSync(stats, { recursive: true });
  fs.mkdirSync(path.join(dir, 'config'));
  fs.writeFileSync(path.join(stats, 'UserGameStatsSchema_381210.bin'), kv({
    381210: { stats: {
      1: { name: 'DBD_Escape', type: 'INT' },
      2: { name: 'DBD_GeneratorPct_float', type: 'FLOAT' },
      3: { bits: { 0: { display: { name: { english: 'Escapist', brazilian: 'Fugitivo' }, desc: { english: 'Escape' } }, progress: { max_val: '100', value: { operand1: 'DBD_Escape' } } } } },
    } },
  }));
  fs.writeFileSync(path.join(stats, 'UserGameStats_42_381210.bin'), kv({ cache: { 1: { data: 7 }, 2: { data: floatComoInt(12.5) }, 99: { data: 1 } } }));
  fs.writeFileSync(path.join(dir, 'config/loginusers.vdf'), '"users"\n{\n\t"76561197960265770"\n\t{\n\t\t"PersonaName"\t\t"Jogador Teste"\n\t}\n}\n');
  process.env.NEVOA_STEAM = dir;
  t.after(() => { delete process.env.NEVOA_STEAM; fs.rmSync(dir, { recursive: true }); });
  return dir;
}

test('acha a conta e lê os contadores', t => {
  const dir = steamFalsa(t);
  const contas = steam.contas();
  assert.equal(contas.length, 1);
  assert.equal(contas[0].id, '42');
  assert.equal(contas[0].nome, 'Jogador Teste');
  assert.deepEqual(steam.lerValores(contas[0]), { DBD_Escape: 7, DBD_GeneratorPct_float: 12.5 });
  assert.deepEqual(steam.esquema(dir).conquistas.DBD_Escape, { titulo: 'Fugitivo', desc: 'Escape', max: 100 });
});

test('formato desconhecido gera erro em vez de dados errados', () => {
  assert.throws(() => steam.lerKV(Buffer.from([99, 97, 0])), /desconhecido/);
});

test('arquivo vazio ou cortado é erro, em qualquer ponto do corte', t => {
  const dir = steamFalsa(t);
  const bytes = fs.readFileSync(path.join(dir, 'appcache/stats/UserGameStats_42_381210.bin'));
  for (let n = 0; n < bytes.length; n++) assert.throws(() => steam.lerKV(bytes.subarray(0, n)), undefined, `corte em ${n}`);
  assert.ok(steam.lerKV(bytes).cache);
});

test('leitura no meio da gravação é repetida sem avisar nem entregar dados', t => {
  const dir = steamFalsa(t);
  const arquivo = path.join(dir, 'appcache/stats/UserGameStats_42_381210.bin');
  const bytes = fs.readFileSync(arquivo);
  const w = new steam.SteamWatcher();
  w.usarConta(steam.contas()[0]);
  const lidos = [], erros = [];
  w.on('valores', e => lidos.push(e.valores)); w.on('erro', e => erros.push(e));
  const data = new Date();
  fs.writeFileSync(arquivo, ''); fs.utimesSync(arquivo, data, data);
  assert.equal(w.verificar(), null);
  assert.deepEqual([lidos.length, erros.length], [0, 0]);
  fs.writeFileSync(arquivo, bytes); fs.utimesSync(arquivo, data, data);   // mesma data: ainda assim relê
  w.verificar();
  assert.deepEqual(lidos, [{ DBD_Escape: 7, DBD_GeneratorPct_float: 12.5 }]);
  fs.writeFileSync(arquivo, '');
  for (let i = 0; i < steam.MAX_TENTATIVAS + 3; i++) w.verificar();
  assert.equal(erros.length, 1, 'avisa uma vez só se continuar falhando');
});
