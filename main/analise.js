// Transforma os contadores da Steam em partidas, estilo de jogo e a tabela de estatísticas.
// Tudo aqui é dedução a partir da DIFERENÇA dos contadores entre uma gravação e outra do arquivo.
'use strict';

// ───────── classificação dos contadores ─────────
// progresso da conta (teia de sangue, prestígio, divisão): muda fora das partidas, não conta como partida
const PROGRESSO = /^DBD_(BloodwebMax|BloodwebPrestige|BloodwebPerkMaxLevel|PerksCount_|FinishWithPerks_|Event1_Stat3|KillerSkulls|CamperSkulls|UnlockRanking|ProfileStatsVersion|SaveCounter)/;
// os nomes internos enganam (há "Slasher" que é de sobrevivente), então há exceções explícitas
const SOBREV_EXTRA = new Set(['DBD_Chapter28_Slasher_Stat3', 'DBD_Chapter29_Slasher_Stat3', 'DBD_HitNearHook']);
const ASSASSINO_EXTRA = new Set(['DBD_SacrificedCampers', 'DBD_KilledCampers', 'DBD_SacrificedCampers_iam', 'DBD_KilledCampers_iam',
  'DBD_ChainsawHit', 'DBD_UncloakAttack', 'DBD_TrapPickup', 'DBD_SlasherFullLoadout', 'DBD_SlasherMaxScoreByCategory', 'DBD_Event1_Stat1']);

function papelDoContador(nome) {
  if (SOBREV_EXTRA.has(nome)) return 'sobrevivente';
  if (ASSASSINO_EXTRA.has(nome) || /Slasher|Killer/.test(nome)) return 'assassino';
  if (/Camper|Survivor|^DBD_(GeneratorPct|HealPct|SkillCheck|Escape|UnhookOrHeal|HookedAndEscape|AllEscape|Event1_Stat2)/.test(nome)) return 'sobrevivente';
  return null;
}

// contadores do poder de um assassino específico → qual assassino você jogou
const PODERES = {
  DBD_ChainsawHit: 'Caipira', DBD_UncloakAttack: 'Espectro', DBD_TrapPickup: 'Caçador',
  DBD_SlasherChainAttack: 'Enfermeira', DBD_SlasherChainInterruptAfter3: 'Enfermeira',
  DBD_DLC3_Slasher_Stat1: 'Bruxa', DBD_DLC3_Slasher_Stat2: 'Bruxa', DBD_DLC4_Slasher_Stat1: 'Médico', DBD_DLC4_Slasher_Stat2: 'Médico',
  DBD_DLC5_Slasher_Stat1: 'Caçadora', DBD_DLC5_Slasher_Stat2: 'Caçadora', DBD_DLC6_Slasher_Stat1: 'Canibal',
  DBD_DLC7_Slasher_Stat1: 'Pesadelo', DBD_DLC8_Slasher_Stat1: 'Porca', DBD_Chapter9_Slasher_Stat2: 'Espírito',
  DBD_Chapter10_Slasher_Stat2: 'Legião', DBD_Chapter11_Slasher_Stat2: 'Praga', DBD_Chapter12_Slasher_Stat2: 'Ghost Face',
  DBD_Chapter14_Slasher_Stat2: 'Oni', DBD_Chapter15_Slasher_Stat1: 'Mercenário', DBD_Chapter16_Slasher_Stat1: 'Carrasco',
  DBD_Chapter18_Slasher_Stat1: 'Gêmeos', DBD_Chapter20_Slasher_Stat1: 'Nemesis', DBD_Chapter26_Slasher_Stat1: 'Cavaleiro',
  DBD_Chapter28_Slasher_Stat1: 'Singularidade', DBD_Chapter28_Slasher_Stat2: 'Singularidade', DBD_Chapter29_Slasher_Stat1: 'Xenomorfo',
  DBD_Chapter31_Slasher_Stat1: 'Desconhecido', DBD_Chapter33_Slasher_Stat2: 'Senhor das Trevas', DBD_Chapter34_Slasher_Stat2: 'Mestra da Matilha',
  DBD_Chapter35_Slasher_Stat1: 'Ghoul', DBD_Chapter36_Slasher_Stat1: 'Animatrônico', DBD_Chapter37_Slasher_Stat1: 'Krasue',
  DBD_Chapter40_Slasher_Stat1: 'Matador', DBD_Chapter42_Slasher_Stat1: 'Terrifier',
};

// nomes curtos para os contadores mais importantes (os demais usam o título da conquista da Steam)
const ROTULOS = {
  DBD_GeneratorPct_float: ['Geradores consertados', 'gerador', 'geradores'],
  DBD_HealPct_float: ['Estados de saúde curados', 'cura', 'curas'],
  DBD_SkillCheckSuccess: ['Testes de perícia acertados', 'teste de perícia', 'testes de perícia'],
  DBD_Escape: ['Fugas', 'fuga', 'fugas'],
  DBD_EscapeThroughHatch: ['Fugas pela escotilha', 'fuga pela escotilha', 'fugas pela escotilha'],
  DBD_EscapeKO: ['Fugas rastejando', 'fuga rastejando', 'fugas rastejando'],
  DBD_HookedAndEscape: ['Saiu do gancho sozinho e fugiu', 'auto-resgate com fuga', 'auto-resgates com fuga'],
  DBD_UnhookOrHeal: ['Resgates (gancho ou do chão)', 'resgate', 'resgates'],
  DBD_UnhookOrHeal_PostExit: ['Resgates com o portão aberto', 'resgate no fim', 'resgates no fim'],
  DBD_HitNearHook: ['Golpes levados protegendo resgatado', 'golpe protegendo', 'golpes protegendo'],
  DBD_Camper8_Stat1: ['Geradores danificados consertados', 'gerador danificado', 'geradores danificados'],
  DBD_Camper8_Stat2: ['Saltos em perseguição', 'salto em perseguição', 'saltos em perseguição'],
  DBD_Chapter19_Camper_Stat2: ['Ataques esquivados', 'ataque esquivado', 'ataques esquivados'],
  DBD_DLC9_Camper_Stat1: ['Assassino errou antes do seu salto', 'erro do assassino', 'erros do assassino'],
  DBD_Chapter22_Camper_Stat1: ['Ferido em perseguição e escapou', 'perseguição sobrevivida', 'perseguições sobrevividas'],
  DBD_Chapter26_Camper_Stat1: ['Auras do assassino reveladas', 'aura revelada', 'auras reveladas'],
  DBD_Chapter37_Survivor_Stat2: ['Testes de cura/reparo bem-sucedidos', 'teste de cura/reparo', 'testes de cura/reparo'],
  DBD_Camper40_Stat1: ['Ótimos testes de perícia ferido', 'ótimo ferido', 'ótimos ferido'],
  DBD_Camper38_Stat2: ['Gritos', 'grito', 'gritos'],
  DBD_DLC7_Camper_Stat1: ['Baús abertos', 'baú', 'baús'],
  DBD_Chapter21_Camper_Stat2: ['Efeitos positivos em aliados', 'efeito em aliado', 'efeitos em aliados'],
  DBD_SacrificedCampers: ['Sacrifícios', 'sacrifício', 'sacrifícios'],
  DBD_KilledCampers: ['Mortes pelas suas mãos', 'morte', 'mortes'],
  DBD_SlasherTierIncrement: ['Obsessão enganchada', 'gancho na obsessão', 'ganchos na obsessão'],
  DBD_DLC6_Slasher_Stat2: ['Ganchos no porão', 'gancho no porão', 'ganchos no porão'],
  DBD_DLC7_Slasher_Stat2: ['Obsessão sacrificada', 'obsessão sacrificada', 'obsessões sacrificadas'],
  DBD_DLC8_Slasher_Stat2: ['Abates após o último gerador', 'abate no fim', 'abates no fim'],
  DBD_DLC9_Slasher_Stat1: ['Geradores chutados com alguém no gancho', 'chute com gancho', 'chutes com gancho'],
  DBD_Chapter9_Slasher_Stat1: ['Acertos em quem derrubou barricada', 'acerto pós-barricada', 'acertos pós-barricada'],
  DBD_Chapter10_Slasher_Stat1: ['Acertos carregando sobrevivente', 'acerto carregando', 'acertos carregando'],
  DBD_Chapter11_Slasher_Stat1: ['Todos sacrificados antes do último gerador', 'vitória antes dos geradores', 'vitórias antes dos geradores'],
  DBD_Chapter12_Slasher_Stat1: ['Agarrões em geradores', 'agarrão no gerador', 'agarrões no gerador'],
  DBD_Chapter13_Slasher_Stat1: ['Escotilhas fechadas', 'escotilha fechada', 'escotilhas fechadas'],
  DBD_Chapter13_Slasher_Stat2: ['Derrubadas perto de barricadas', 'derrubada na barricada', 'derrubadas na barricada'],
  DBD_Chapter14_Slasher_Stat1: ['Ganchos com 3 feridos', 'gancho com 3 feridos', 'ganchos com 3 feridos'],
  DBD_Chapter15_Slasher_Stat2: ['Interrupções em totens', 'interrupção em totem', 'interrupções em totem'],
  DBD_Chapter20_Slasher_Stat2: ['Gancho antes do 1º gerador', 'gancho cedo', 'ganchos cedo'],
  DBD_Chapter25_Slasher_Stat2: ['Pulos em perseguição (assassino)', 'pulo em perseguição', 'pulos em perseguição'],
  DBD_Chapter33_Slasher_Stat1: ['Interrupções em saltos', 'interrupção em salto', 'interrupções em salto'],
  DBD_Chapter37_Slasher_Stat2: ['Feriu após pular em perseguição', 'acerto após pulo', 'acertos após pulo'],
  DBD_BloodwebPoints: ['Pontos de sangue (acumulado da conta)', 'ponto de sangue', 'pontos de sangue'],
};

// ───────── dimensões do estilo de jogo ─────────
// ref = valor "típico" por partida (ESTIMATIVA inicial; o histórico vai calibrando). score 1,0 = na média de referência.
const DIMENSOES = {
  sobrevivente: [
    { id: 'objetivo', nome: 'Objetivo', desc: 'geradores e testes de perícia', foco: 'geradores', partes: [['DBD_GeneratorPct_float', 1.2], ['DBD_SkillCheckSuccess', 12]] },
    { id: 'suporte', nome: 'Suporte', desc: 'curas, resgates e proteção', foco: 'resgate', partes: [['DBD_HealPct_float', 1.5], ['DBD_UnhookOrHeal', 1], ['DBD_HitNearHook', 0.3], ['DBD_Chapter21_Camper_Stat2', 1.5]] },
    { id: 'perseguicao', nome: 'Perseguição', desc: 'saltos, esquivas e loops', foco: 'perseguicao', partes: [['DBD_Camper8_Stat2', 3], ['DBD_Chapter19_Camper_Stat2', 1], ['DBD_DLC9_Camper_Stat1', 0.5], ['DBD_Chapter22_Camper_Stat1', 0.5]] },
    { id: 'exploracao', nome: 'Exploração', desc: 'baús e informação', foco: 'solo', partes: [['DBD_DLC7_Camper_Stat1', 0.5], ['DBD_Chapter26_Camper_Stat1', 1]] },
  ],
  assassino: [
    { id: 'abates', nome: 'Abates', desc: 'sacrifícios e mortes', foco: 'geral', partes: [['DBD_SacrificedCampers', 2.2], ['DBD_KilledCampers', 0.3]] },
    { id: 'perseguicao', nome: 'Perseguição', desc: 'acertos em barricadas e saltos', foco: 'perseguicao', partes: [['DBD_Chapter9_Slasher_Stat1', 1], ['DBD_Chapter13_Slasher_Stat2', 0.5], ['DBD_Chapter33_Slasher_Stat1', 0.2], ['DBD_Chapter37_Slasher_Stat2', 0.3]] },
    { id: 'geradores', nome: 'Controle de geradores', desc: 'chutes e agarrões em geradores', foco: 'slowdown', partes: [['DBD_DLC9_Slasher_Stat1', 1], ['DBD_Chapter12_Slasher_Stat1', 0.2]] },
    { id: 'pressao', nome: 'Pressão', desc: 'ganchos cedo e vários feridos', foco: 'desgaste', partes: [['DBD_Chapter14_Slasher_Stat1', 0.3], ['DBD_Chapter20_Slasher_Stat2', 0.5], ['DBD_Chapter10_Slasher_Stat1', 0.2], ['DBD_DLC6_Slasher_Stat2', 0.3]] },
    { id: 'fimdejogo', nome: 'Fim de jogo', desc: 'abates no fim e escotilhas', foco: 'fimdejogo', partes: [['DBD_DLC8_Slasher_Stat2', 0.7], ['DBD_Chapter13_Slasher_Stat1', 0.3]] },
  ],
};
const ROTULO_ESTILO = {
  sobrevivente: { objetivo: 'Reparador', suporte: 'Socorrista', perseguicao: 'Mestre da perseguição', exploracao: 'Explorador' },
  assassino: { abates: 'Carrasco eficiente', perseguicao: 'Caçador de perseguição', geradores: 'Guardião dos geradores', pressao: 'Pressão constante', fimdejogo: 'Especialista em fim de jogo' },
};
// destaque de cada partida: ordem de prioridade dos contadores
const DESTAQUES = {
  sobrevivente: ['DBD_GeneratorPct_float', 'DBD_UnhookOrHeal', 'DBD_HealPct_float', 'DBD_SkillCheckSuccess', 'DBD_Camper8_Stat2', 'DBD_Chapter19_Camper_Stat2', 'DBD_HitNearHook', 'DBD_DLC7_Camper_Stat1'],
  assassino: ['DBD_SacrificedCampers', 'DBD_KilledCampers', 'DBD_SlasherTierIncrement', 'DBD_DLC9_Slasher_Stat1', 'DBD_Chapter9_Slasher_Stat1', 'DBD_Chapter13_Slasher_Stat1', 'DBD_DLC8_Slasher_Stat2'],
};

// ───────── diferença entre duas leituras → partida ─────────
function diferenca(antes, depois) {
  const d = {};
  for (const k of Object.keys(depois)) {
    const v = Math.round(((depois[k] || 0) - (antes[k] || 0)) * 100) / 100;
    if (v !== 0) d[k] = v;
  }
  return d;
}

// contadores que existiam e sumiram: eles nunca somem de verdade, então a leitura veio incompleta
function faltando(antes, depois) { return Object.keys(antes).filter(k => !(k in depois)); }

// Valores que nenhuma partida alcança (com folga, inclusive para modos com mais jogadores).
// Passou disso, a "partida" é o total da conta gravado por engano: não entra no estilo nem nas médias.
const IMPOSSIVEL = { DBD_Escape: 5, DBD_GeneratorPct_float: 30, DBD_UnhookOrHeal: 100, DBD_SkillCheckSuccess: 1000, DBD_SacrificedCampers: 20, DBD_KilledCampers: 20 };
function impossivel(p) { return !p.agregada && Object.entries(IMPOSSIVEL).some(([k, max]) => (p.delta[k] || 0) > max); }
// partidas que servem para estilo e médias
function valida(p) { return !p.agregada && !p.aberta && !impossivel(p); }

// devolve null quando só mudou progresso da conta (teia de sangue etc.)
function montarPartida(delta, quando, agregada) {
  const jogo = Object.keys(delta).filter(k => !PROGRESSO.test(k));
  if (!jogo.some(k => k !== 'DBD_BloodwebPoints')) return null;
  let s = 0, a = 0;
  for (const k of jogo) { const p = papelDoContador(k); if (p === 'sobrevivente') s++; else if (p === 'assassino') a++; }
  const papel = s > a ? 'sobrevivente' : a > s ? 'assassino' : 'desconhecido';
  const p = {
    id: `p${Math.round(quando)}`,
    quando: new Date(quando).toISOString(),
    papel, agregada: !!agregada, delta,
  };
  if (papel === 'sobrevivente') {
    const fug = delta.DBD_Escape || 0, esc = delta.DBD_EscapeThroughHatch || 0;
    p.resultado = agregada ? (fug ? `${fug} fuga${fug > 1 ? 's' : ''}` : 'sem fugas') : esc > 0 ? 'Fugiu pela escotilha' : fug > 0 ? 'Fugiu' : 'Não fugiu';
    p.fugiu = fug > 0;
  } else if (papel === 'assassino') {
    const ab = (delta.DBD_SacrificedCampers || 0) + (delta.DBD_KilledCampers || 0);
    p.resultado = `${ab} abate${ab === 1 ? '' : 's'}`;
    p.abates = ab;
    const jog = [...new Set(Object.keys(delta).filter(k => PODERES[k]).map(k => PODERES[k]))];
    if (jog.length === 1) p.personagem = jog[0];
  }
  return p;
}

// ───────── partidas em trechos ─────────
// A Steam grava o arquivo a cada ~5 min DURANTE a partida, não só no fim. Cada gravação vira um "trecho";
// trechos seguidos somam na mesma partida, que fica `aberta` até um sinal de fim (ver main.js).
const FIM = ['DBD_Escape', 'DBD_EscapeThroughHatch', 'DBD_EscapeKO'];
function temFim(delta) { return FIM.some(k => (delta[k] || 0) > 0); }
function temJogo(delta) { return Object.keys(delta).some(k => !PROGRESSO.test(k) && k !== 'DBD_BloodwebPoints'); }

function trechosDe(p) { return p.trechos && p.trechos.length ? p.trechos : [{ quando: p.quando, delta: p.delta }]; }

// recalcula papel/resultado a partir da soma dos trechos
function reconstruir(p, trechos) {
  const soma = {};
  for (const t of trechos) for (const [k, v] of Object.entries(t.delta)) soma[k] = Math.round(((soma[k] || 0) + v) * 100) / 100;
  const inicio = Date.parse(trechos[0].quando);
  const nova = montarPartida(soma, inicio, p.agregada) || { quando: trechos[0].quando, papel: 'desconhecido', delta: soma, agregada: !!p.agregada };
  return Object.assign(nova, { id: p.id || nova.id, trechos, fim: trechos[trechos.length - 1].quando, aberta: !!p.aberta });
}

function novaPartida(delta, quando, agregada) {
  const iso = new Date(quando).toISOString();
  return reconstruir({ id: `p${Math.round(quando)}`, agregada, aberta: !agregada }, [{ quando: iso, delta }]);
}
function adicionarTrecho(p, delta, quando) {
  return reconstruir(p, [...trechosDe(p), { quando: new Date(quando).toISOString(), delta }]);
}
// "Juntar com a anterior": b é a mais recente
function juntarPartidas(a, b) {
  const ts = [...trechosDe(a), ...trechosDe(b)].sort((x, y) => x.quando.localeCompare(y.quando));
  return reconstruir({ id: a.id, agregada: a.agregada || b.agregada, aberta: b.aberta }, ts);
}
// "Separar": o último trecho vira uma partida própria
function separarUltimo(p) {
  const ts = trechosDe(p);
  if (ts.length < 2) return null;
  const ult = ts[ts.length - 1];
  const a = reconstruir({ id: p.id, agregada: p.agregada, aberta: false }, ts.slice(0, -1));
  const b = reconstruir({ id: `p${Date.parse(ult.quando)}`, agregada: p.agregada, aberta: p.aberta }, [ult]);
  return [a, b];
}

// ───────── visões para a interface ─────────
const fmt = n => (Math.round(n * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 });

function rotulo(nome, conquistas) {
  if (ROTULOS[nome]) return ROTULOS[nome][0];
  const c = conquistas && conquistas[nome];
  return (c && c.titulo) || nome.replace(/^DBD_/, '');
}

function destaques(p) {
  const lista = DESTAQUES[p.papel] || [];
  return lista.filter(k => p.delta[k] > 0).slice(0, 5).map(k => {
    const v = p.delta[k], r = ROTULOS[k];
    return `${fmt(v)} ${v === 1 ? r[1] : r[2]}`;
  });
}

function vistaPartidas(partidas, conquistas) {
  return partidas.slice().sort((a, b) => b.quando.localeCompare(a.quando)).map(p => ({
    ...p,
    impossivel: impossivel(p),
    nTrechos: trechosDe(p).length,
    destaques: destaques(p),
    detalhes: Object.entries(p.delta).filter(([k]) => !PROGRESSO.test(k))
      .map(([k, v]) => ({ nome: k, rotulo: rotulo(k, conquistas), valor: v }))
      .sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR')),
  }));
}

function mediaPorPartida(partidas, nome) {
  const ps = partidas.filter(p => valida(p) && p.papel === papelDoContador(nome));
  if (!ps.length) return null;
  return ps.reduce((s, p) => s + (p.delta[nome] || 0), 0) / ps.length;
}

const MIN_PARTIDAS_ESTILO = 3;
function estilo(partidas) {
  const out = {};
  for (const papel of ['sobrevivente', 'assassino']) {
    const ps = partidas.filter(p => valida(p) && p.papel === papel);
    const r = { papel, partidas: ps.length, minimo: MIN_PARTIDAS_ESTILO, pronto: ps.length >= MIN_PARTIDAS_ESTILO };
    if (ps.length) {
      const media = k => ps.reduce((s, p) => s + (p.delta[k] || 0), 0) / ps.length;
      r.dimensoes = DIMENSOES[papel].map(d => {
        const partes = d.partes.map(([k, ref]) => ({ nome: k, rotulo: rotulo(k), media: media(k), ref }));
        const score = partes.reduce((s, x) => s + x.media / x.ref, 0) / partes.length;
        return { id: d.id, nome: d.nome, desc: d.desc, foco: d.foco, score: Math.round(score * 100) / 100, partes };
      });
      if (papel === 'sobrevivente') {
        r.taxaFuga = ps.filter(p => p.fugiu).length / ps.length;
      } else {
        r.mediaAbates = ps.reduce((s, p) => s + (p.abates || 0), 0) / ps.length;
        const pers = {};
        for (const p of ps) if (p.personagem) pers[p.personagem] = (pers[p.personagem] || 0) + 1;
        r.personagens = Object.entries(pers).sort((a, b) => b[1] - a[1]);
      }
      if (r.pronto) {
        const ord = r.dimensoes.slice().sort((a, b) => b.score - a.score);
        const forte = ord[0], fraco = ord[ord.length - 1];
        const total = ord.reduce((s, d) => s + d.score, 0) || 1;
        r.rotulo = ROTULO_ESTILO[papel][forte.id];
        r.forte = forte.id; r.fraco = fraco.id;
        r.frases = [];
        const parte = forte.score / total;
        if (parte >= 0.45) r.frases.push(`Você está muito focado em ${forte.nome.toLowerCase()} (${Math.round(parte * 100)}% do seu jogo).`);
        else r.frases.push(`Seu ponto forte é ${forte.nome.toLowerCase()} (${forte.desc}).`);
        if (fraco.score < 0.6) r.frases.push(`${fraco.nome} está abaixo do esperado (${fraco.desc}): vale treinar ou levar perks que ajudem.`);
        if (papel === 'sobrevivente' && r.taxaFuga < 0.3) r.frases.push(`Você fugiu em ${Math.round(r.taxaFuga * 100)}% das partidas.`);
        r.sugestoes = { reforcar: forte.foco, melhorar: fraco.foco };
      }
    }
    out[papel] = r;
  }
  return out;
}

// tabela completa da aba Estatísticas
function estatisticas(valores, conquistas, partidas) {
  const grupos = { sobrevivente: [], assassino: [], poderes: [], progresso: [], mapas: [], outros: [] };
  for (const [nome, valor] of Object.entries(valores)) {
    if (/^DBD_(FinishWithPerks_|PerksCount_|ProfileStatsVersion|SaveCounter)/.test(nome)) continue;
    const c = conquistas[nome] || {};
    const item = {
      nome, valor,
      titulo: rotulo(nome, conquistas),
      conquista: c.titulo || null,
      desc: c.desc || '',
      max: c.max || null,
      media: mediaPorPartida(partidas, nome),
      personagem: PODERES[nome] || null,
    };
    let g;
    if (/_Map/.test(nome)) g = 'mapas';
    else if (PODERES[nome]) g = 'poderes';
    else if (PROGRESSO.test(nome) || /^DBD_(BloodwebPoints|MaxBloodwebPointsOneCategory|CamperMaxScoreByCategory|SlasherMaxScoreByCategory|BurnOffering)/.test(nome)) g = 'progresso';
    else g = papelDoContador(nome) || 'outros';
    grupos[g].push(item);
  }
  // os mais importantes primeiro, depois ordem alfabética
  const ordem = Object.keys(ROTULOS);
  for (const g of Object.values(grupos)) {
    g.sort((a, b) => {
      const ia = ordem.indexOf(a.nome), ib = ordem.indexOf(b.nome);
      if (ia !== ib) return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
      return a.titulo.localeCompare(b.titulo, 'pt-BR');
    });
  }
  return grupos;
}

module.exports = { diferenca, faltando, impossivel, montarPartida, temFim, temJogo, novaPartida, adicionarTrecho, juntarPartidas, separarUltimo, vistaPartidas, estilo, estatisticas, papelDoContador, PROGRESSO };
