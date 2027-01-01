'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const imagens = require('../main/imagens');

function pasta(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nevoa-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  imagens.criarPastas(dir);
  return dir;
}

test('acha a imagem sem diferenciar maiúsculas e em vários formatos', async t => {
  const dir = pasta(t);
  fs.writeFileSync(path.join(dir, 'imagens/perks/IconPerks_DeadHard.PNG'), 'png');
  fs.writeFileSync(path.join(dir, 'imagens/assassinos/wraith.webp'), 'webp');
  fs.writeFileSync(path.join(dir, 'imagens/assassinos/notas.txt'), 'x');
  assert.deepEqual(imagens.listar(dir), { perks: ['iconperks_deadhard'], assassinos: ['wraith'] });
  const r = await imagens.responder(dir, 'nevoa-img://perks/iconPerks_DeadHard');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'image/png');
});

test('não sai da pasta de imagens', async t => {
  const dir = pasta(t);
  fs.writeFileSync(path.join(dir, 'config.json'), '{}');
  fs.writeFileSync(path.join(dir, 'segredo.png'), 'x');
  for (const url of ['nevoa-img://perks/../../config.json', 'nevoa-img://perks/..%2f..%2fsegredo', 'nevoa-img://outra/segredo', 'nevoa-img://perks/%zz', 'nevoa-img://perks/']) {
    assert.equal((await imagens.responder(dir, url)).status, 404, url);
  }
});

test('sem a pasta, a lista vem vazia', () => {
  assert.deepEqual(imagens.listar('/caminho/que/nao/existe'), { perks: [], assassinos: [] });
});
