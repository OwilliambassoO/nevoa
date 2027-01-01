// Partes compartilhadas: barra lateral, ícones e utilidades.
(function () {
  const ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/></svg>',
    builds: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2 22 12 12 22 2 12Z"/><path d="M12 7 17 12 12 17 7 12Z"/></svg>',
    surv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="7" r="3.5"/><path d="M5 21c0-4 3-7 7-7s7 3 7 7"/></svg>',
    killer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20 14 10"/><path d="M14 10c1-4 4-6 7-7-1 3-3 6-7 7Z"/><path d="M6 14l4 4"/></svg>',
    profile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2.5"/><path d="M14 10h4M14 14h4M6 17c.5-1.6 1.6-2.5 3-2.5s2.5.9 3 2.5"/></svg>',
    stats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  };

  const LOGO = `<svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true">
    <defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2343c"/><stop offset="1" stop-color="#6b0a10"/></linearGradient></defs>
    <path d="M20 2 38 20 20 38 2 20Z" fill="#140c0e" stroke="url(#lg)" stroke-width="2"/>
    <path d="M14 11c2 6 2 12 0 18M20 9c2 7 2 15 0 22M26 11c2 6 2 12 0 18" stroke="url(#lg)" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  </svg>`;

  const NAV = [
    { href: 'index.html', label: 'Início', icon: 'home' },
    { href: 'builds.html', label: 'Builds', icon: 'builds' },
    { href: 'perfil.html', label: 'Meu perfil', icon: 'profile' },
    { href: 'estatisticas.html', label: 'Estatísticas', icon: 'stats' },
  ];
  const SOON = [];

  function renderSidebar() {
    const el = document.querySelector('.sidebar');
    if (!el) return;
    const page = location.pathname.split('/').pop() || 'index.html';
    const meta = (window.DBD && window.DBD.perksMeta) || {};
    el.innerHTML = `
      <a class="brand" href="index.html">${LOGO}<span class="brand-text">Névoa<small>Builds · DBD</small></span></a>
      <nav class="nav" aria-label="Principal">
        <div class="nav-label">Navegação</div>
        ${NAV.map(n => `<a href="${n.href}" class="${page === n.href ? 'active' : ''}">${ICONS[n.icon]}${n.label}</a>`).join('')}
        ${SOON.length ? '<div class="nav-label">Em breve</div>' : ''}
        ${SOON.map(n => `<span class="soon">${ICONS[n.icon]}${n.label}<em>breve</em></span>`).join('')}
      </nav>
      <div class="sidebar-status" id="sb-status"></div>
      <div class="sidebar-foot">
        Dados do jogo: <b>v${esc(meta.versao || '?')}</b><br>
        ${Number(meta.total) || 0} perks · atualizado ${meta.atualizadoEm ? new Date(meta.atualizadoEm).toLocaleDateString('pt-BR') : '?'}<br>
        Fonte: dbd.tricky.lol
      </div>`;
  }

  function fog() {
    const f = document.createElement('div');
    f.className = 'fog';
    f.setAttribute('aria-hidden', 'true');
    f.innerHTML = '<span></span><span></span><span></span>';
    document.body.prepend(f);
  }

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const initials = name => name.replace(/^(Feitiço|Gancho do Tormento|Hex|Scourge Hook)\s*:\s*/i, '')
    .split(/\s+/).filter(w => w.length > 2 || /^[A-ZÁÉÍÓÚ]/.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase();

  // imagens que o usuário colocou (nomes em minúsculas, sem extensão)
  const IMAGENS = { perks: new Set(), assassinos: new Set() };

  // Ícone do perk: usa a imagem da pasta do usuário (main/imagens.js); se não existir, mostra as iniciais.
  function gem(perk) {
    const ini = `<span class="ini">${esc(initials(perk.nome))}</span>`;
    const img = perk.icone && IMAGENS.perks.has(perk.icone.toLowerCase()) ? `<img src="nevoa-img://perks/${encodeURIComponent(perk.icone)}" alt="" loading="lazy">` : '';
    return `<span class="gem ${perk.papel}">${ini}${img}</span>`;
  }

  // Ícone ausente → remove a <img> e sobram as iniciais (sem handler inline por causa da CSP)
  document.addEventListener('error', e => {
    if (e.target.tagName === 'IMG' && e.target.closest('.gem, .retrato')) e.target.remove();
  }, true);

  // No app (Electron) os perks vêm atualizados do processo principal; no navegador, do arquivo embutido.
  window.DBD = window.DBD || {};
  window.DBD.ready = (async () => {
    if (window.nevoa) {
      try { const d = await window.nevoa.perks(); window.DBD.perks = d.perks; window.DBD.perksMeta = d.meta; }
      catch (e) { console.warn('perks do app indisponíveis, usando embutidos', e); }
      try { const i = await window.nevoa.imagens(); for (const t of Object.keys(IMAGENS)) IMAGENS[t] = new Set(i[t]); }
      catch (e) { console.warn('imagens indisponíveis', e); }
    }
  })();

  // Indicador na barra lateral (só no app): Steam lida + jogo aberto
  function statusLateral(s) {
    const el = document.getElementById('sb-status');
    if (!el || !s) return;
    const ok = s.steam && s.steam.conta;
    el.innerHTML = `<span class="dot ${ok ? 'on' : 'bad'}"></span>${ok ? 'Lendo a Steam' : 'Steam não encontrada'}
      <small>${s.jogoAberto ? 'Dead by Daylight aberto' : 'Jogo fechado'}</small>`;
  }

  // Retrato de assassino (slug de data/assassinos.js); sem imagem → iniciais
  const temRetrato = slug => IMAGENS.assassinos.has(slug);
  const semArtigo = nome => String(nome || '').replace(/^(O|A|Os|As)\s+/, '');
  function retrato(slug, opts = {}) {
    const k = (window.DBD.assassinos || {})[slug];
    if (!k) return '';
    const ini = k.nome.replace(/^(O|A|Os|As)\s+/, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
    const img = temRetrato(slug) ? `<img src="nevoa-img://assassinos/${slug}" alt="" loading="lazy">` : '';
    return `<span class="retrato ${opts.cls || ''}" title="${esc(k.nome)} · ${esc(k.en)}"><span class="ini">${esc(ini)}</span>${img}</span>`;
  }
  // nome curto ("Espectro") ou completo ("O Espectro") → slug
  function slugAssassino(nome) {
    const n = String(nome || '').replace(/^(O|A|Os|As)\s+/, '');
    return Object.keys(window.DBD.assassinos || {}).find(k => window.DBD.assassinos[k].nome.replace(/^(O|A|Os|As)\s+/, '') === n) || null;
  }
  const corFoco = f => ((window.DBD.corFoco || {})[f]) || '#a9b3bd';

  window.UI = { ICONS, esc, gem, initials, retrato, temRetrato, semArtigo, slugAssassino, corFoco };
  document.addEventListener('DOMContentLoaded', async () => {
    fog();
    await window.DBD.ready;
    renderSidebar();
    if (window.nevoa) { window.nevoa.estado().then(statusLateral); window.nevoa.onEstado(statusLateral); }
  });
})();
