'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const a = require('../main/analise');

const T0 = Date.parse('2026-01-01T20:00:00Z');
const MIN = 60000;

test('diferenca ignora o que não mudou', () => {
  assert.deepEqual(a.diferenca({ X: 1, Y: 2 }, { X: 1, Y: 5, Z: 1 }), { Y: 3, Z: 1 });
});

test('progresso da conta não conta como partida', () => {
  assert.equal(a.temJogo({ DBD_BloodwebPoints: 5000, DBD_PerksCount_Idx1: 1 }), false);
  assert.equal(a.temJogo({ DBD_SkillCheckSuccess: 2 }), true);
});

test('deduz sobrevivente e soma as gravações da mesma partida', () => {
  let p = a.novaPartida({ DBD_GeneratorPct_float: 1.5, DBD_SkillCheckSuccess: 4 }, T0, false);
  assert.equal(p.papel, 'sobrevivente');
  assert.equal(p.aberta, true);
  p = a.adicionarTrecho(p, { DBD_SkillCheckSuccess: 3, DBD_Escape: 1 }, T0 + 5 * MIN);
  assert.equal(p.delta.DBD_SkillCheckSuccess, 7);
  assert.equal(p.resultado, 'Fugiu');
  assert.equal(a.temFim({ DBD_Escape: 1 }), true);
});

test('deduz assassino, abates e personagem', () => {
  const p = a.novaPartida({ DBD_SacrificedCampers: 3, DBD_KilledCampers: 1, DBD_ChainsawHit: 5 }, T0, false);
  assert.equal(p.papel, 'assassino');
  assert.equal(p.abates, 4);
  assert.equal(p.resultado, '4 abates');
  assert.equal(p.personagem, 'Caipira');
});

test('separar e juntar voltam à mesma partida', () => {
  const p = a.adicionarTrecho(a.novaPartida({ DBD_SkillCheckSuccess: 4 }, T0, false), { DBD_SkillCheckSuccess: 2 }, T0 + 5 * MIN);
  const [x, y] = a.separarUltimo(p);
  assert.equal(x.delta.DBD_SkillCheckSuccess, 4);
  assert.equal(y.delta.DBD_SkillCheckSuccess, 2);
  assert.deepEqual(a.juntarPartidas(x, y).delta, p.delta);
});

test('o estilo só aparece com partidas suficientes e fechadas', () => {
  const jogo = i => ({ ...a.novaPartida({ DBD_GeneratorPct_float: 3, DBD_SkillCheckSuccess: 20 }, T0 + i * 60 * MIN, false), aberta: false });
  assert.equal(a.estilo([jogo(0), jogo(1)]).sobrevivente.pronto, false);
  const r = a.estilo([jogo(0), jogo(1), jogo(2)]).sobrevivente;
  assert.equal(r.pronto, true);
  assert.equal(r.forte, 'objetivo');
});

test('percebe contadores que sumiram da leitura', () => {
  assert.deepEqual(a.faltando({ DBD_Escape: 7, DBD_SkillCheckSuccess: 9 }, { DBD_Escape: 7 }), ['DBD_SkillCheckSuccess']);
  assert.deepEqual(a.faltando({ DBD_Escape: 7 }, { DBD_Escape: 8, DBD_SkillCheckSuccess: 1 }), []);
});

test('partida com o total da conta fica fora do estilo e das médias', () => {
  const normal = i => ({ ...a.novaPartida({ DBD_GeneratorPct_float: 2, DBD_SkillCheckSuccess: 10 }, T0 + i * 60 * MIN), aberta: false });
  const errada = { ...a.novaPartida({ DBD_Escape: 626, DBD_GeneratorPct_float: 2958, DBD_UnhookOrHeal: 2222 }, T0), aberta: false };
  const boas = [1, 2, 3].map(normal);
  assert.equal(a.impossivel(errada), true);
  assert.ok(boas.every(p => !a.impossivel(p)));
  assert.deepEqual(a.estilo([errada, ...boas]), a.estilo(boas));
});
