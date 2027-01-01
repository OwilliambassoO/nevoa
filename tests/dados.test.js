'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.join(__dirname, '..');
const ctx = { window: {} };
ctx.DBD = ctx.window.DBD = {};
vm.createContext(ctx);
for (const f of ['perks', 'assassinos', 'builds', 'builds-exoticas']) vm.runInContext(fs.readFileSync(path.join(RAIZ, 'renderer/data', `${f}.js`), 'utf8'), ctx);
const { perks, assassinos, builds, focos } = ctx.window.DBD;

test('toda build usa perks, focos e assassinos que existem', () => {
  const ids = new Set();
  for (const b of builds) {
    assert.ok(!ids.has(b.id), `id repetido: ${b.id}`);
    ids.add(b.id);
    assert.equal(b.perks.length, 4, b.id);
    assert.equal(new Set(b.perks).size, 4, `perk repetido: ${b.id}`);
    assert.ok(focos[b.papel][b.foco], `${b.id}: foco ${b.foco}`);
    for (const p of [...b.perks, ...(b.alternativas || [])]) assert.equal(perks[p] && perks[p].papel, b.papel, `${b.id}: ${p}`);
    for (const k of b.assassinos || []) assert.ok(assassinos[k], `${b.id}: ${k}`);
  }
});

test('todo perk embutido tem personagem', () => {
  for (const [id, p] of Object.entries(perks)) assert.ok(p.personagem && p.personagem !== '?', id);
});

test('nenhuma imagem além do ícone do próprio app', () => {
  const achadas = [];
  (function andar(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', 'dist', '.git', 'cache'].includes(e.name)) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) andar(p);
      else if (/\.(webp|png|jpe?g|gif|avif)$/i.test(e.name)) achadas.push(path.relative(RAIZ, p).split(path.sep).join('/'));
    }
  })(RAIZ);
  assert.deepEqual(achadas.filter(f => !f.startsWith('docs/capturas/')), ['build/icon.png']);
});
