'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { limparHtml, parseJs, toJs, loadForApp, completarPersonagens } = require('../main/perks');

test('limparHtml mantém a formatação usada pelo app', () => {
  const html = 'Cura <b class="val">50/75/100</b>%<ul><li><span class="kw" title="haste">Pressa</span></li></ul><br>';
  assert.equal(limparHtml(html), html);
  assert.equal(limparHtml(limparHtml(html)), html);
});

test('limparHtml remove o que pode executar ou carregar algo', () => {
  for (const ruim of ['<script>alert(1)</script>', '<img src="x" onerror="alert(1)">', '<iframe src="https://x"></iframe>',
    '<b onclick="alert(1)">a</b>', '<b class="sidebar" style="position:fixed">a</b>', '<scr<script>ipt>', '<img src=x onerror=alert(1)>', '<svg/onload=alert(1)>']) {
    const limpo = limparHtml(ruim);
    for (const [tag] of limpo.matchAll(/<[^>]*>/g)) assert.match(tag, /^<\/?b>$/, `${ruim} → ${limpo}`);
  }
});

test('o arquivo embutido não leva as descrições do jogo', () => {
  const dados = { meta: { versao: '1' }, perks: { A: { nome: 'Nome', descricao: 'texto do jogo', icone: 'x' } } };
  const volta = parseJs(toJs(dados));
  assert.deepEqual(volta.perks.A, { nome: 'Nome', icone: 'x' });
  const embutido = fs.readFileSync(path.join(__dirname, '../renderer/data/perks.js'), 'utf8');
  assert.ok(!embutido.includes('"descricao"'));
});

test('sem internet, o app abre com os dados embutidos', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nevoa-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('sem rede'); });
  t.mock.method(console, 'warn', () => {});
  const d = await loadForApp(dir, path.join(__dirname, '../renderer/data/perks.js'));
  assert.ok(Object.keys(d.perks).length > 300);
});

test('personagem sem nome na API usa o nome já conhecido', () => {
  const r = completarPersonagens(
    { A: { personagem: null }, B: { personagem: null }, C: { personagem: 'Novo' }, D: { personagem: 'Geral' } },
    { A: { personagem: 'O Pesadelo' }, C: { personagem: 'Antigo' } });
  assert.deepEqual(Object.values(r).map(p => p.personagem), ['O Pesadelo', '?', 'Novo', 'Geral']);
});

test('um cache antigo sem personagem é corrigido ao abrir o app', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nevoa-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  fs.writeFileSync(path.join(dir, 'perks.json'), JSON.stringify({ meta: { versao: '10.3.2' }, perks: { FireUp: { nome: 'Motivação', personagem: null, descricao: 'x' } } }));
  const d = await loadForApp(dir, path.join(__dirname, '../renderer/data/perks.js'));
  assert.equal(d.perks.FireUp.personagem, 'O Pesadelo');
});
