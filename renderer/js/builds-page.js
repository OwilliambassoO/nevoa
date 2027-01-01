// Página de builds: abas, filtros, busca e cards.
(function () {
  const { esc, gem, ICONS, retrato, temRetrato, semArtigo, slugAssassino, corFoco } = window.UI;
  const ASSASSINOS = window.DBD.assassinos || {};
  let PERKS, VERSAO;
  const BUILDS = window.DBD.builds;
  const FOCOS = window.DBD.focos;

  const params = new URLSearchParams(location.search);
  const state = {
    papel: params.get('papel') === 'assassino' ? 'assassino' : 'sobrevivente',
    tipo: 'todas',
    foco: 'todos',
    assassino: params.get('assassino') || null,
    q: '',
  };

  const $ = s => document.querySelector(s);
  const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const strip = html => html.replace(/<[^>]+>/g, ' ');

  function perk(id) {
    return PERKS[id] || { nome: id, nomeEn: '(perk não encontrado)', papel: '', personagem: '?', descricao: 'Este perk não existe nos dados atuais. Rode a atualização.', icone: '' };
  }

  function highlight(text) {
    if (!state.q) return esc(text);
    const i = norm(text).indexOf(norm(state.q));
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + state.q.length)) + '</mark>' + esc(text.slice(i + state.q.length));
  }

  function matches(b) {
    if (b.papel !== state.papel) return false;
    if (state.tipo !== 'todas' && b.tipo !== state.tipo) return false;
    if (state.foco !== 'todos' && b.foco !== state.foco) return false;
    if (state.papel === 'assassino' && state.assassino && !(b.assassinos || []).includes(state.assassino)) return false;
    if (!state.q) return true;
    const q = norm(state.q);
    const hay = [b.nome, b.resumo, ...(b.assassinos || []).flatMap(k => ASSASSINOS[k] ? [ASSASSINOS[k].nome, ASSASSINOS[k].en] : []), ...b.perks.flatMap(id => { const p = perk(id); return [p.nome, p.nomeEn, p.personagem]; })];
    return hay.some(h => norm(h).includes(q));
  }

  // de quem são os perks (com retrato, no caso de assassinos)
  function donos(b) {
    const nomes = b.perks.map(id => perk(id).personagem).filter((v, i, a) => v !== 'Geral' && v !== '?' && a.indexOf(v) === i);
    if (!nomes.length) return 'Perks gerais';
    return 'Perks de ' + nomes.map(n => {
      const k = b.papel === 'assassino' && slugAssassino(n);
      return k ? `<span class="dono">${retrato(k, { cls: 'mini' })}${esc(n)}</span>` : esc(n);
    }).join(' · ');
  }

  function card(b) {
    const foco = FOCOS[b.papel][b.foco] || b.foco;
    const stale = b.revisadoEm && b.revisadoEm !== VERSAO;
    return `
    <article class="build" id="${esc(b.id)}">
      <header>
        <div class="tags">
          <span class="tag ${b.tipo}">${{ equilibrada: 'Equilibrada', focada: 'Focada', exotica: 'Exótica' }[b.tipo] || b.tipo}</span>
          <span class="tag foco" style="--c:${corFoco(b.foco)}">${esc(foco)}</span>
          <span class="diff" title="Dificuldade ${b.dificuldade}/3">Dificuldade ${[1, 2, 3].map(n => `<i class="${n <= b.dificuldade ? 'on' : ''}"></i>`).join('')}</span>
        </div>
        <h2>${highlight(b.nome)}</h2>
        <p class="resumo">${esc(b.resumo)}</p>
      </header>
      <div class="loadout">
        ${b.perks.map((id, i) => { const p = perk(id); return `
          <button class="perk" type="button" aria-expanded="false" data-build="${esc(b.id)}" data-perk="${esc(id)}">
            ${gem(p)}
            <span class="pname">${highlight(p.nome)}<span class="pen">${highlight(p.nomeEn)}</span></span>
          </button>`; }).join('')}
      </div>
      <div class="perk-detail" hidden></div>
      <div class="body">
        <section><h3>Como funciona junto</h3><p>${esc(b.sinergia)}</p></section>
        <section class="pros-cons">
          <div class="pro"><h3>Pontos fortes</h3><ul>${b.fortes.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>
          <div class="con"><h3>Pontos fracos</h3><ul>${b.fracos.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>
        </section>
        <section class="when"><h3>Quando usar</h3><p>${esc(b.quandoUsar)}</p></section>
        ${b.assassinos && b.assassinos.length ? `<section><h3>Combina com</h3><div class="bom-com">
          ${b.assassinos.map(k => `<button type="button" class="bom" data-assassino="${esc(k)}" title="Ver builds para ${esc((ASSASSINOS[k] || {}).nome || k)}">${retrato(k)}<span>${esc((ASSASSINOS[k] || {}).nome || k)}</span></button>`).join('')}
        </div></section>` : ''}
        ${b.alternativas && b.alternativas.length ? `<section><h3>Trocas possíveis</h3><div class="alts">
          ${b.alternativas.map(id => { const p = perk(id); return `<button type="button" class="alt" data-build="${esc(b.id)}" data-perk="${esc(id)}" title="${esc(p.nomeEn)} — ${esc(p.personagem)}">${esc(p.nome)}</button>`; }).join('')}
        </div></section>` : ''}
      </div>
      <footer>
        <span>${stale ? `<span class="stale" title="Os dados do jogo mudaram desde a revisão desta build">⚠ revisada na v${esc(b.revisadoEm)}</span>` : `Revisada na v${esc(b.revisadoEm || '?')}`}</span>
        <span class="donos">${donos(b)}</span>
      </footer>
    </article>`;
  }

  function render() {
    // abas
    document.querySelectorAll('.tabs button').forEach(btn => btn.setAttribute('aria-selected', btn.dataset.papel === state.papel));
    // chips de foco
    const focos = FOCOS[state.papel];
    $('#focos').innerHTML = [['todos', 'Todos os focos'], ...Object.entries(focos)]
      .filter(([k]) => k === 'todos' || BUILDS.some(b => b.papel === state.papel && b.foco === k))
      .map(([k, v]) => `<button class="chip foco" data-foco="${k}" aria-pressed="${state.foco === k}" ${k === 'todos' ? '' : `style="--c:${corFoco(k)}"`}>${esc(v)}</button>`).join('');
    // faixa de retratos (só na aba de assassinos)
    const faixa = $('#assassinos');
    if (state.papel === 'assassino') {
      const usados = new Set(BUILDS.filter(b => b.papel === 'assassino').flatMap(b => b.assassinos || []));
      faixa.hidden = false;
      faixa.innerHTML = `<span class="faixa-label">Combina com</span>` +
        `<button class="ret-chip todos" data-assassino="" aria-pressed="${!state.assassino}">Todos</button>` +
        Object.keys(ASSASSINOS).filter(k => usados.has(k)).map(k =>
          `<button class="ret-chip" data-assassino="${k}" aria-pressed="${state.assassino === k}" title="${esc(ASSASSINOS[k].nome)}">${temRetrato(k) ? retrato(k) : `<span class="so-nome">${esc(semArtigo(ASSASSINOS[k].nome))}</span>`}</button>`).join('') +
        (state.assassino ? `<span class="faixa-nome">${esc(ASSASSINOS[state.assassino].nome)}</span>` : '');
    } else { faixa.hidden = true; faixa.innerHTML = ''; }
    document.querySelectorAll('.chip.tipo').forEach(c => c.setAttribute('aria-pressed', c.dataset.tipo === state.tipo));
    // cards
    const list = BUILDS.filter(matches);
    $('#grid').innerHTML = list.length ? list.map(card).join('') : '<p class="empty">Nenhuma build encontrada com esses filtros.</p>';
    $('#count').textContent = `${list.length} build${list.length === 1 ? '' : 's'}`;
    const u = new URL(location); u.searchParams.set('papel', state.papel);
    if (state.papel === 'assassino' && state.assassino) u.searchParams.set('assassino', state.assassino); else u.searchParams.delete('assassino');
    history.replaceState(null, '', u);
  }

  function showDetail(btn) {
    const art = btn.closest('.build');
    const box = art.querySelector('.perk-detail');
    const already = btn.getAttribute('aria-expanded') === 'true' || box.dataset.open === btn.dataset.perk;
    art.querySelectorAll('.perk').forEach(p => p.setAttribute('aria-expanded', 'false'));
    if (already && !box.hidden) { box.hidden = true; box.dataset.open = ''; return; }
    const p = perk(btn.dataset.perk);
    box.innerHTML = `<h4>${esc(p.nome)} <span style="font-family:var(--font-body);font-size:12px;color:var(--dim)">· ${esc(p.nomeEn)}</span></h4>
      <div class="who">${esc(p.personagem)}${btn.classList.contains('alt') ? ' · troca sugerida' : ''}</div>${p.descricao || 'A descrição ainda não foi baixada. Conecte-se à internet e abra o Névoa de novo.'}`;
    box.hidden = false; box.dataset.open = btn.dataset.perk;
    if (btn.classList.contains('perk')) btn.setAttribute('aria-expanded', 'true');
  }

  document.addEventListener('DOMContentLoaded', async () => {
    await window.DBD.ready;
    PERKS = window.DBD.perks;
    VERSAO = window.DBD.perksMeta.versao;
    $('.tabs').innerHTML = `
      <button type="button" role="tab" data-papel="sobrevivente">${ICONS.surv}Sobreviventes</button>
      <button type="button" role="tab" data-papel="assassino">${ICONS.killer}Assassinos</button>`;
    $('.search').insertAdjacentHTML('afterbegin', ICONS.search);

    document.addEventListener('click', e => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.papel) { state.papel = t.dataset.papel; state.foco = 'todos'; render(); }
      else if ('assassino' in t.dataset) { state.assassino = t.dataset.assassino || null; render(); if (t.classList.contains('bom')) window.scrollTo({ top: 0, behavior: 'smooth' }); }
      else if (t.dataset.tipo) { state.tipo = t.dataset.tipo; render(); }
      else if (t.dataset.foco) { state.foco = t.dataset.foco; render(); }
      else if (t.dataset.perk) showDetail(t);
    });
    $('#q').addEventListener('input', e => { state.q = e.target.value.trim(); render(); });
    render();
    // vindo de uma sugestão do perfil (builds.html?papel=...#id): rola até a build e destaca
    const alvo = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (alvo) { alvo.scrollIntoView({ block: 'center' }); alvo.classList.add('destaque'); }
  });
})();
