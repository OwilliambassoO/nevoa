// Aba "Estatísticas": todos os contadores do Dead by Daylight que a Steam guarda,
// com o total da conta, a média por partida (desde que o Névoa começou a contar) e o progresso da conquista ligada.
(function () {
  const { esc, ICONS, retrato, slugAssassino } = window.UI;
  const $ = s => document.querySelector(s);
  const GRUPOS = [
    ['sobrevivente', 'Sobrevivente', 'surv'],
    ['assassino', 'Assassino', 'killer'],
    ['poderes', 'Poderes de assassinos', 'killer'],
    ['progresso', 'Progresso da conta', 'stats'],
    ['mapas', 'Mapas', 'home'],
    ['outros', 'Outros', 'stats'],
  ];
  let E = null, busca = '', grupo = 'sobrevivente';

  const fmt = n => (Math.round(n * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  function linha(i) {
    const pct = i.max ? Math.min(1, i.valor / i.max) : null;
    return `
      <tr>
        <td>
          <div class="st-tit">${esc(i.titulo)}${i.personagem ? ` <span class="tag killer-tag">${slugAssassino(i.personagem) ? retrato(slugAssassino(i.personagem), { cls: 'mini' }) : ''}${esc(i.personagem)}</span>` : ''}</div>
          ${i.desc ? `<div class="st-desc">${i.conquista && i.conquista !== i.titulo ? `<b>${esc(i.conquista)}:</b> ` : ''}${esc(i.desc)}</div>` : ''}
        </td>
        <td class="num">${fmt(i.valor)}</td>
        <td class="num">${i.media == null ? '<span class="dim">—</span>' : i.media === 0 ? '<span class="dim">0</span>' : fmt(i.media)}</td>
        <td class="st-conq">${pct == null ? '' : pct >= 1
          ? '<span class="conq-ok" title="Conquista concluída">✓</span>'
          : `<div class="mini-bar" title="${fmt(i.valor)} de ${fmt(i.max)}"><i style="width:${pct * 100}%"></i></div>`}</td>
      </tr>`;
  }

  function render() {
    const el = $('#estatisticas');
    if (!window.nevoa) {
      el.innerHTML = `<div class="page-head"><div><div class="eyebrow">Steam</div><h1>Estatísticas</h1></div></div>
        <div class="panel empty-panel"><h2>Abra pelo aplicativo Névoa</h2><p>As estatísticas vêm da Steam instalada no computador.</p></div>`;
      return;
    }
    if (!E) {
      el.innerHTML = `<div class="page-head"><div><div class="eyebrow">Steam</div><h1>Estatísticas</h1></div></div>
        <div class="panel empty-panel"><h2>Sem estatísticas</h2><p>Crie um perfil em <a href="perfil.html">Meu perfil</a>. Se já criou, o Névoa não achou as estatísticas do Dead by Daylight na Steam deste computador.</p></div>`;
      return;
    }
    const q = norm(busca.trim());
    const filtra = l => !q || norm(`${l.titulo} ${l.conquista || ''} ${l.desc} ${l.personagem || ''}`).includes(q);
    const lista = q ? GRUPOS.flatMap(([g]) => E.grupos[g]).filter(filtra) : E.grupos[grupo];
    el.innerHTML = `
      <div class="page-head">
        <div><div class="eyebrow">Steam · ${esc(E.conta.nome)}</div><h1>Estatísticas</h1></div>
        <label class="search">${ICONS.search}<input id="busca" type="search" placeholder="Buscar contador…" value="${esc(busca)}" autocomplete="off"></label>
      </div>
      <p class="muted intro">Totais da sua conta desde sempre, lidos da Steam. A coluna <b>Por partida</b> é a média das partidas que o Névoa registrou. Só partidas públicas contam.</p>
      ${q ? '' : `<div class="chips grupos" role="tablist">${GRUPOS.filter(([g]) => E.grupos[g].length).map(([g, nome, ico]) =>
        `<button class="chip" role="tab" data-grupo="${g}" aria-pressed="${g === grupo}">${ICONS[ico]}${nome} <small>${E.grupos[g].length}</small></button>`).join('')}</div>`}
      <section class="panel st-panel">
        ${lista.length ? `
        <table class="st">
          <thead><tr><th>Contador</th><th class="num">Total</th><th class="num">Por partida</th><th>Conquista</th></tr></thead>
          <tbody>${lista.map(linha).join('')}</tbody>
        </table>` : '<p class="muted">Nada encontrado.</p>'}
      </section>`;
    const b = $('#busca');
    b.addEventListener('input', () => { busca = b.value; render(); const n = $('#busca'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
    document.querySelectorAll('[data-grupo]').forEach(x => x.addEventListener('click', () => { grupo = x.dataset.grupo; render(); }));
  }

  async function carregar() { E = window.nevoa ? await window.nevoa.estatisticas() : null; render(); }

  document.addEventListener('DOMContentLoaded', async () => {
    await window.DBD.ready;
    await carregar();
    if (window.nevoa) {
      let versao = null;
      window.nevoa.onEstado(s => { if (versao !== null && s.versaoDados !== versao) carregar(); versao = s.versaoDados; });
      window.nevoa.estado().then(s => { versao = s.versaoDados; });
    }
  });
})();
