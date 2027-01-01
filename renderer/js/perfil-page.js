// Página "Meu perfil": perfis locais, dados da Steam (automático + "Atualizar agora"), partidas e estilo de jogo.
(function () {
  const { esc, ICONS, retrato, slugAssassino, corFoco } = window.UI;
  const $ = s => document.querySelector(s);
  let S = null;            // último estado recebido do app
  let D = null;            // { partidas, estilo }
  let versaoD = -1;
  let trocando = false;    // tela de novo perfil aberta
  let abertas = new Set(); // partidas com detalhes abertos
  let papelEstilo = null;  // aba do painel de estilo
  let aviso = '';          // resultado do botão "Atualizar agora"

  const fmt = n => (Math.round(n * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  function quando(iso) {
    if (!iso) return '—';
    const d = new Date(iso), hoje = new Date();
    const ontem = new Date(); ontem.setDate(hoje.getDate() - 1);
    const h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === hoje.toDateString()) return `hoje, ${h}`;
    if (d.toDateString() === ontem.toDateString()) return `ontem, ${h}`;
    return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, ${h}`;
  }

  function semApp() {
    $('#perfil').innerHTML = `
      <div class="page-head"><div><div class="eyebrow">Perfil</div><h1>Meu perfil</h1></div></div>
      <div class="panel empty-panel">
        <h2>Abra pelo aplicativo Névoa</h2>
        <p>O histórico de partidas precisa do app instalado: ele lê as estatísticas que a Steam guarda no computador. No navegador comum, só as builds funcionam.</p>
      </div>`;
  }

  function telaCriar(primeiro) {
    return `
      <div class="panel welcome">
        <div class="eyebrow">${primeiro ? 'Bem-vindo à névoa' : 'Novo perfil'}</div>
        <h2>Quem está jogando?</h2>
        <p>Cada perfil guarda o próprio histórico de partidas, estilo de jogo e sugestões. Tudo fica salvo só neste computador.</p>
        <form id="f-criar" class="row">
          <input id="nome" maxlength="40" placeholder="Seu nome ou nick" autocomplete="off" required>
          <button class="btn primary" type="submit">Criar perfil</button>
          ${primeiro ? '' : '<button class="btn" type="button" id="cancelar">Cancelar</button>'}
        </form>
      </div>`;
  }

  // ───────── card da Steam ─────────
  function cardSteam() {
    const st = S.steam;
    const contas = st.contas || [];
    const texto = !st.conta
      ? (st.msg || 'Não achei as estatísticas do Dead by Daylight na Steam deste computador. Abra o jogo pela Steam pelo menos uma vez.')
      : S.ultimaPartida
        ? 'Durante cada partida pública a Steam grava suas estatísticas a cada ~5 min. O Névoa junta essas gravações e registra a partida aqui sozinho.'
        : `Linha de base criada ${quando(st.desde)}. A partir da próxima partida pública, elas aparecem aqui sozinhas.`;
    return `
      <section class="steam-card ${st.conta ? 'on' : ''}">
        <div class="steam-icon" aria-hidden="true">${ICONS.stats}</div>
        <div class="steam-text">
          <h2>Dados da Steam</h2>
          <p>${esc(texto)}</p>
          <div class="row steam-actions">
            <button class="btn primary" id="atualizar" ${st.conta ? '' : 'disabled'}>Atualizar agora</button>
            <span class="muted" id="aviso" role="status">${esc(aviso)}</span>
          </div>
        </div>
        <ul class="status-list">
          <li><span class="dot ${S.jogoAberto ? 'on' : ''}"></span><span>Jogo <b>${S.jogoAberto ? 'aberto' : 'fechado'}</b></span></li>
          <li><span class="dot ${st.conta ? 'ok' : 'bad'}"></span><span>Conta Steam
            ${contas.length > 1
              ? `<select id="sel-conta" aria-label="Conta Steam">${contas.map(c => `<option value="${esc(c.id)}" ${st.conta && c.id === st.conta.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select>`
              : `<b>${st.conta ? esc(st.conta.nome) : 'não encontrada'}</b>`}</span></li>
          <li><span class="dot ${S.ultimaPartida ? 'on' : ''}"></span><span>Última partida <b>${quando(S.ultimaPartida)}</b></span></li>
          <li><span class="dot"></span><span>Arquivo da Steam <b>${quando(st.arquivoEm)}</b></span></li>
        </ul>
      </section>`;
  }

  // ───────── partidas ─────────
  function linhaPartida(p, i, lista) {
    const aberta = abertas.has(p.id);
    const temAnterior = i < lista.length - 1;
    const papel = p.papel === 'assassino' ? 'Assassino' : p.papel === 'sobrevivente' ? 'Sobrevivente' : 'Partida';
    const bom = p.papel === 'sobrevivente' ? p.fugiu : p.papel === 'assassino' ? p.abates >= 3 : null;
    return `
      <li class="partida ${esc(p.papel)} ${aberta ? 'aberta' : ''}">
        <button class="partida-head" data-abrir="${esc(p.id)}" aria-expanded="${aberta}">
          ${p.personagem && slugAssassino(p.personagem) ? retrato(slugAssassino(p.personagem)) : `<span class="papel-ico" title="${papel}">${p.papel === 'assassino' ? ICONS.killer : ICONS.surv}</span>`}
          <span class="partida-info">
            <span class="partida-top"><b>${papel}${p.personagem ? ` · ${esc(p.personagem)}` : ''}</b>
              ${p.impossivel ? '<span class="tag" title="Os números são altos demais para uma partida: o Névoa recebeu uma leitura incompleta da Steam. Não entra no estilo nem nas médias.">leitura incorreta</span>' : p.aberta ? '<span class="res andamento">em andamento</span>' : `<span class="res ${bom === true ? 'bom' : bom === false ? 'ruim' : ''}">${esc(p.resultado || '')}</span>`}
              ${p.agregada ? '<span class="tag" title="Mudou enquanto o Névoa estava fechado: pode somar mais de uma partida">várias partidas</span>' : ''}</span>
            <span class="partida-dest">${p.impossivel ? 'Fora do estilo de jogo. Você pode excluir esta partida.' : p.destaques.length ? p.destaques.map(esc).join(' · ') : 'sem destaques'}</span>
          </span>
          <span class="partida-quando">${quando(p.quando)}</span>
        </button>
        ${aberta ? `
          <div class="partida-det">
            <dl>${p.detalhes.map(d => `<div><dt>${esc(d.rotulo)}</dt><dd>${d.valor > 0 ? '+' : ''}${fmt(d.valor)}</dd></div>`).join('')}</dl>
            <p class="muted small">${p.nTrechos > 1 ? `Montada a partir de ${p.nTrechos} gravações da Steam (ela grava a cada ~5 min durante a partida).` : 'Uma gravação da Steam.'}</p>
            ${p.aberta ? '<p class="muted small">Em andamento: fecha sozinha quando a Steam grava o fim da partida ou 6 min depois da última gravação.</p>' : ''}
            <div class="row">
              ${p.aberta ? '<button class="btn small primary" data-encerrar>Encerrar partida</button>' : ''}
              ${temAnterior ? `<button class="btn small" data-juntar="${esc(p.id)}" title="Use se esta e a partida anterior foram, na verdade, a mesma">Juntar com a anterior</button>` : ''}
              ${p.nTrechos > 1 ? `<button class="btn small" data-separar="${esc(p.id)}" title="Use se a última gravação era de outra partida">Separar última gravação</button>` : ''}
              <button class="btn small" data-excluir="${esc(p.id)}">Excluir partida</button>
            </div>
          </div>` : ''}
      </li>`;
  }

  function painelPartidas() {
    const ps = D ? D.partidas : [];
    return `
      <section class="panel">
        <div class="panel-head"><h3>Partidas</h3><span class="muted">${ps.length} registrada${ps.length === 1 ? '' : 's'}</span></div>
        ${ps.length
          ? `<ul class="partidas">${ps.map(linhaPartida).join('')}</ul>`
          : `<p class="muted">Nenhuma partida ainda. Jogue uma partida pública: quando ela terminar, a Steam grava as estatísticas e ela aparece aqui.</p>
             <div class="ghost-rows"><i></i><i></i><i></i></div>`}
      </section>`;
  }

  // ───────── estilo de jogo ─────────
  function sugestoes(papel, foco) {
    // builds do foco; para assassino, as que combinam com o assassino mais jogado vêm primeiro
    const fav = papel === 'assassino' && D && D.estilo && D.estilo.assassino.personagens && D.estilo.assassino.personagens[0] && slugAssassino(D.estilo.assassino.personagens[0][0]);
    const bs = (window.DBD.builds || []).filter(b => b.papel === papel && b.foco === foco)
      .sort((a, b) => ((b.assassinos || []).includes(fav) ? 1 : 0) - ((a.assassinos || []).includes(fav) ? 1 : 0));
    return bs.map(b => `<a class="sug" style="--c:${corFoco(b.foco)}" href="builds.html?papel=${papel}#${esc(b.id)}">${esc(b.nome)}</a>`).join('') || '';
  }

  function painelEstilo() {
    const E = D && D.estilo;
    const papeis = ['sobrevivente', 'assassino'];
    if (!papelEstilo && E) papelEstilo = (E.assassino.partidas > E.sobrevivente.partidas) ? 'assassino' : 'sobrevivente';
    const p = papelEstilo || 'sobrevivente';
    const r = E && E[p];
    const focos = (window.DBD.focos || {})[p] || {};
    let corpo;
    if (!r || !r.partidas) {
      corpo = `<p class="muted">Nenhuma partida de ${p} registrada ainda. O estilo aparece depois de ${E ? E[p].minimo : 3} partidas.</p><div class="ghost-radar"></div>`;
    } else {
      const max = Math.max(2, ...r.dimensoes.map(d => d.score));
      const barras = r.dimensoes.map(d => `
        <div class="dim ${r.forte === d.id ? 'forte' : r.fraco === d.id ? 'fraco' : ''}" title="${esc(d.partes.map(x => `${x.rotulo}: ${fmt(x.media)}/partida (ref. ${fmt(x.ref)})`).join('\n'))}">
          <div class="dim-top"><span>${esc(d.nome)}</span><b>${fmt(d.score)}×</b></div>
          <div class="dim-bar"><i style="width:${Math.min(100, d.score / max * 100)}%"></i><em style="left:${100 / max}%"></em></div>
          <small>${esc(d.desc)}</small>
        </div>`).join('');
      const extra = p === 'sobrevivente'
        ? `Fugas: <b>${Math.round(r.taxaFuga * 100)}%</b> das partidas`
        : `Média de abates: <b>${fmt(r.mediaAbates)}</b>${r.personagens && r.personagens.length ? ` · Mais jogado: ${slugAssassino(r.personagens[0][0]) ? retrato(slugAssassino(r.personagens[0][0]), { cls: 'mini' }) : ''}<b>${esc(r.personagens[0][0])}</b>` : ''}`;
      corpo = `
        ${r.pronto
          ? `<div class="estilo-rotulo">${esc(r.rotulo)}</div><ul class="frases">${r.frases.map(f => `<li>${esc(f)}</li>`).join('')}</ul>`
          : `<p class="muted">Prévia: faltam <b>${r.minimo - r.partidas}</b> partida${r.minimo - r.partidas === 1 ? '' : 's'} de ${p} para traçar seu estilo.</p>`}
        <div class="dims">${barras}</div>
        <p class="muted small">${extra} · ${r.partidas} partida${r.partidas === 1 ? '' : 's'} analisada${r.partidas === 1 ? '' : 's'}. A linha marca o valor típico (1×), ainda uma estimativa.</p>
        ${r.pronto && r.sugestoes ? `
          <div class="sugestoes">
            <div><span class="muted">Para reforçar ${esc((focos[r.sugestoes.reforcar] || '').toLowerCase())}:</span> ${sugestoes(p, r.sugestoes.reforcar) || '<span class="muted">—</span>'}</div>
            <div><span class="muted">Para melhorar ${esc((focos[r.sugestoes.melhorar] || '').toLowerCase())}:</span> ${sugestoes(p, r.sugestoes.melhorar) || '<span class="muted">—</span>'}</div>
          </div>` : ''}`;
    }
    return `
      <section class="panel estilo">
        <div class="panel-head"><h3>Seu estilo de jogo</h3>
          <div class="chips" role="tablist">${papeis.map(x => `<button class="chip" role="tab" data-papel-estilo="${x}" aria-pressed="${x === p}">${x === 'sobrevivente' ? 'Sobrevivente' : 'Assassino'}${E && E[x].partidas ? ` (${E[x].partidas})` : ''}</button>`).join('')}</div>
        </div>
        ${corpo}
      </section>`;
  }

  function render() {
    const el = $('#perfil');
    if (!S.perfil || trocando === 'novo') { el.innerHTML = telaCriar(!S.perfil); bindCriar(); return; }
    const ini = S.perfil.nome.trim()[0].toUpperCase();
    el.innerHTML = `
      <div class="profile-head">
        <div class="avatar"><span>${esc(ini)}</span></div>
        <div class="who">
          <div class="eyebrow">Perfil</div>
          <h1>${esc(S.perfil.nome)}</h1>
          <div class="sub">Desde ${new Date(S.perfil.criadoEm).toLocaleDateString('pt-BR')}</div>
        </div>
        <div class="profile-actions">
          ${S.perfis.length > 1 ? `<select id="sel-perfil" aria-label="Trocar perfil">
            ${S.perfis.map(p => `<option value="${esc(p.id)}" ${p.id === S.perfil.id ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}
          </select>` : ''}
          <button class="btn" id="novo">+ Novo perfil</button>
        </div>
      </div>
      ${cardSteam()}
      <div class="cols">
        ${painelPartidas()}
        ${painelEstilo()}
      </div>`;
    bind();
  }

  async function carregarDados() {
    if (!S.perfil) return;
    versaoD = S.versaoDados;
    D = await window.nevoa.dados();
  }

  function bindCriar() {
    const f = $('#f-criar');
    $('#nome').focus();
    f.addEventListener('submit', async e => {
      e.preventDefault();
      S = await window.nevoa.criarPerfil($('#nome').value);
      trocando = false; await carregarDados(); render();
    });
    const c = $('#cancelar');
    if (c) c.addEventListener('click', () => { trocando = false; render(); });
  }

  function bind() {
    $('#novo').addEventListener('click', () => { trocando = 'novo'; render(); });
    const sel = $('#sel-perfil');
    if (sel) sel.addEventListener('change', async () => { S = await window.nevoa.usarPerfil(sel.value); papelEstilo = null; aviso = ''; await carregarDados(); render(); });
    const sc = $('#sel-conta');
    if (sc) sc.addEventListener('change', async () => { S = await window.nevoa.steamConta(sc.value); await carregarDados(); render(); });
    const at = $('#atualizar');
    if (at) at.addEventListener('click', async () => {
      at.disabled = true;
      const r = await window.nevoa.atualizarSteam();
      aviso = !r.ok ? r.msg
        : r.novas ? `${r.novas} partida${r.novas > 1 ? 's' : ''} nova${r.novas > 1 ? 's' : ''} registrada${r.novas > 1 ? 's' : ''}.`
        : r.mudou ? 'Dados atualizados.'
        : `Nenhuma partida nova${r.arquivoEm ? ` (a Steam gravou pela última vez ${quando(r.arquivoEm)})` : ''}.`;
      S = await window.nevoa.estado();
      await carregarDados(); render();
    });
    document.querySelectorAll('[data-abrir]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.abrir;
      abertas.has(id) ? abertas.delete(id) : abertas.add(id);
      render();
    }));
    document.querySelectorAll('[data-encerrar]').forEach(b => b.addEventListener('click', async () => {
      await window.nevoa.encerrarPartida();
      S = await window.nevoa.estado(); await carregarDados(); render();
    }));
    document.querySelectorAll('[data-juntar]').forEach(b => b.addEventListener('click', async () => {
      await window.nevoa.juntarPartida(b.dataset.juntar);
      S = await window.nevoa.estado(); await carregarDados(); render();
    }));
    document.querySelectorAll('[data-separar]').forEach(b => b.addEventListener('click', async () => {
      await window.nevoa.separarPartida(b.dataset.separar);
      S = await window.nevoa.estado(); await carregarDados(); render();
    }));
    document.querySelectorAll('[data-excluir]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Excluir esta partida do histórico? Os contadores da Steam não mudam.')) return;
      await window.nevoa.excluirPartida(b.dataset.excluir);
      S = await window.nevoa.estado(); await carregarDados(); render();
    }));
    document.querySelectorAll('[data-papel-estilo]').forEach(b => b.addEventListener('click', () => { papelEstilo = b.dataset.papelEstilo; render(); }));
  }

  document.addEventListener('DOMContentLoaded', async () => {
    if (!window.nevoa) return semApp();
    await window.DBD.ready;
    S = await window.nevoa.estado();
    await carregarDados();
    render();
    window.nevoa.onEstado(async s => {
      S = s;
      // não redesenha enquanto o usuário digita o nome
      if (document.activeElement && document.activeElement.id === 'nome') return;
      if (S.versaoDados !== versaoD) await carregarDados();
      render();
    });
  });
})();
