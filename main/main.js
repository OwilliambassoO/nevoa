// Processo principal do Névoa: janela, bandeja, monitor do jogo, leitura das estatísticas da Steam e dados.
'use strict';
const { app, BrowserWindow, Tray, Menu, ipcMain, shell, nativeImage, Notification, protocol } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { Store } = require('./store');
const { GameMonitor } = require('./game');
const steam = require('./steam');
const analise = require('./analise');
const perks = require('./perks');
const imagens = require('./imagens');

const ROOT = path.resolve(__dirname, '..');
const RENDERER = path.join(ROOT, 'renderer');
const ICON = path.join(ROOT, 'build', 'icon.png');
const JANELA_MS = 6 * 60 * 1000;     // a Steam grava a cada ~5 min (5:01–5:17) durante a partida: até 6 min entre gravações = mesma partida
const FIM_CURTO_MS = 4 * 60 * 1000;  // gravação fora do ritmo (< 4 min depois da anterior) = gravação de fim de partida

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

protocol.registerSchemesAsPrivileged([{ scheme: imagens.ESQUEMA, privileges: { standard: true, secure: true } }]);

let win = null, tray = null, store = null, perksData = null;
const game = new GameMonitor();
const watcher = new steam.SteamWatcher();
const estado = {
  jogoAberto: false,
  steam: { encontrada: false, contas: [], conta: null, arquivoEm: null, desde: null, msg: '' },
  ultimaPartida: null,
  versaoDados: 0,          // muda sempre que partidas/estatísticas mudam (a interface recarrega)
};
let saindo = false;
let incompleta = { mtime: 0, vezes: 0 };   // leituras seguidas do mesmo arquivo com contadores faltando
let primeiraLeitura = false;   // a 1ª leitura ao abrir pode juntar várias partidas jogadas com o Névoa fechado

// ───────── estado → interface ─────────
function snapshot() {
  return {
    ...estado,
    perfil: store.perfil,
    perfis: store.cfg.perfis,
    cfg: { fecharParaBandeja: store.cfg.fecharParaBandeja },
    plataforma: process.platform,
    versaoApp: app.getVersion(),
  };
}
function broadcast() {
  if (win && !win.isDestroyed()) win.webContents.send('estado', snapshot());
  atualizaBandeja();
}

// ───────── Steam ─────────
function contaDoPerfil() {
  const lista = steam.contas();
  estado.steam.encontrada = lista.length > 0;
  estado.steam.contas = lista.map(c => ({ id: c.id, nome: c.nome }));
  const p = store.perfil;
  if (!p || !lista.length) return null;
  let c = lista.find(x => x.id === p.steamConta);
  if (!c) {
    // liga automaticamente à conta usada mais recentemente que ainda não é de outro perfil
    const usadas = new Set(store.cfg.perfis.filter(x => x.id !== p.id).map(x => x.steamConta));
    c = lista.find(x => !usadas.has(x.id)) || lista[0];
    store.ligarSteam(c.id);
  }
  return c;
}

function prepararSteam() {
  const c = contaDoPerfil();
  watcher.usarConta(c);
  const salvo = store.perfil && store.steam();
  estado.steam.conta = c ? { id: c.id, nome: c.nome } : null;
  estado.steam.desde = salvo && salvo.conta === (c && c.id) ? salvo.desde : null;
  estado.steam.msg = c ? '' : 'Não achei as estatísticas do Dead by Daylight na Steam deste computador.';
  const ps = store.perfil ? store.partidas() : [];
  estado.ultimaPartida = ps.length ? ps.reduce((a, b) => (a.quando > b.quando ? a : b)).quando : null;
  if (c) { primeiraLeitura = true; watcher.verificar(true); }
  estado.versaoDados++;
}

// nova leitura do arquivo da Steam → compara com a anterior e registra a partida
function registrar({ valores, mtime }) {
  const conta = watcher.conta;
  if (!conta || !store.perfil) return { novas: 0 };
  const salvo = store.steam();
  if (salvo && salvo.conta === conta.id && mtime !== salvo.mtime && analise.faltando(salvo.valores, valores).length) {
    // leitura incompleta: não registra nada e tenta de novo na próxima conferência
    incompleta = { mtime, vezes: incompleta.mtime === mtime ? incompleta.vezes + 1 : 1 };
    if (incompleta.vezes < steam.MAX_TENTATIVAS) { watcher.reler(); return { novas: 0, incompleta: true }; }
    // continua faltando com o arquivo parado: segue, mantendo o último valor conhecido dos que sumiram
    valores = { ...salvo.valores, ...valores };
  }
  let agregada = primeiraLeitura;       // mudou enquanto o Névoa estava fechado: pode ser mais de uma partida
  primeiraLeitura = false;
  estado.steam.arquivoEm = new Date(mtime).toISOString();
  if (estado.steam.msg) { estado.steam.msg = ''; broadcast(); }   // a leitura voltou ao normal
  if (!salvo || salvo.conta !== conta.id || !Object.keys(salvo.valores).length) {
    // primeira vez (ou base vazia de uma leitura ruim antiga): só guarda a linha de base
    const desde = new Date().toISOString();
    store.salvarSteam({ conta: conta.id, mtime, valores, desde });
    estado.steam.desde = desde;
    broadcast();
    return { novas: 0, base: true };
  }
  if (mtime === salvo.mtime) return { novas: 0 };
  const delta = analise.diferenca(salvo.valores, valores);
  store.salvarSteam({ ...salvo, mtime, valores });

  const lista = store.partidas();
  const ultima = lista.length ? lista[lista.length - 1] : null;
  const aberta = ultima && ultima.aberta ? ultima : null;
  // Névoa reiniciado no meio da partida: se a gravação veio dentro da janela, é continuação, não "várias partidas"
  if (aberta && agregada && mtime - Date.parse(aberta.fim || aberta.quando) <= JANELA_MS) agregada = false;

  // gravação sem nada de jogo (lobby, teia de sangue): a partida aberta acabou
  if (!analise.temJogo(delta)) {
    if (aberta) fecharAberta(lista);
    else broadcast();
    return { novas: 0 };
  }
  // ao abrir o Névoa, uma partida que ficou aberta da sessão anterior é encerrada
  if (aberta && (agregada || mtime - Date.parse(aberta.fim || aberta.quando) > JANELA_MS)) { fecharAberta(lista, false); return registrarTrecho(lista, delta, mtime, agregada); }
  if (aberta) {
    const intervalo = mtime - Date.parse(aberta.fim || aberta.quando);
    const p = lista[lista.length - 1] = analise.adicionarTrecho(aberta, delta, mtime);
    if (analise.temFim(delta) || intervalo < FIM_CURTO_MS) return fecharAberta(lista);
    store.salvarPartidas(lista);
    estado.versaoDados++; broadcast();
    return { novas: 0, trecho: true, partida: p };
  }
  return registrarTrecho(lista, delta, mtime, agregada);
}

// começa uma partida nova a partir de uma gravação
function registrarTrecho(lista, delta, mtime, agregada) {
  const p = analise.novaPartida(delta, mtime, agregada);
  lista.push(p);
  estado.ultimaPartida = p.quando;
  if (!p.aberta || analise.temFim(delta)) { p.aberta = true; return fecharAberta(lista); }
  store.salvarPartidas(lista);
  estado.versaoDados++; broadcast();
  return { novas: 1, partida: p };
}

// encerra a partida aberta (se houver) e avisa
function fecharAberta(lista = store.partidas(), notificar = true) {
  const p = lista.length ? lista[lista.length - 1] : null;
  if (!p || !p.aberta) return { novas: 0 };
  p.aberta = false;
  store.salvarPartidas(lista);
  estado.ultimaPartida = p.quando;
  estado.versaoDados++; broadcast();
  if (notificar) avisar(p);
  return { novas: 1, partida: p };
}

// sem gravação nova por mais que a janela: a partida terminou
setInterval(() => {
  if (!store || !store.perfil) return;
  const lista = store.partidas();
  const p = lista[lista.length - 1];
  if (p && p.aberta && Date.now() - Date.parse(p.fim || p.quando) > JANELA_MS) fecharAberta(lista);
}, 30000);

function avisar(p) {
  if (process.env.NEVOA_OCULTO || !Notification.isSupported()) return;
  const destaques = analise.vistaPartidas([p])[0].destaques.slice(0, 3).join(', ');
  const papel = p.papel === 'assassino' ? `Assassino${p.personagem ? ` (${p.personagem})` : ''}` : p.papel === 'sobrevivente' ? 'Sobrevivente' : 'Partida';
  new Notification({
    title: p.agregada ? 'Névoa — partidas registradas' : 'Névoa — partida registrada',
    body: `${papel} · ${p.resultado || ''}${destaques ? ` · ${destaques}` : ''}`,
    icon: ICON, silent: true,
  }).show();
}

watcher.on('valores', ev => {
  try { registrar(ev); } catch (e) { console.error('[steam]', e); estado.steam.msg = String(e.message || e); broadcast(); }
});
watcher.on('erro', e => { estado.steam.msg = `Erro ao ler a Steam: ${e.message || e}`; broadcast(); });

game.on('change', aberto => {
  estado.jogoAberto = aberto;
  // ao fechar o jogo, a Steam termina de gravar: confere de novo e encerra a partida aberta
  if (!aberto) setTimeout(() => { watcher.verificar(); fecharAberta(); }, 15000);
  broadcast();
});

// ───────── IPC da interface ─────────
ipcMain.handle('perks', () => perksData);
ipcMain.handle('imagens', () => imagens.listar(store.dir));
ipcMain.handle('estado', () => snapshot());
ipcMain.handle('perfil:criar', (_e, nome) => { store.criarPerfil(nome); prepararSteam(); broadcast(); return snapshot(); });
ipcMain.handle('perfil:usar', (_e, id) => { store.usarPerfil(id); prepararSteam(); broadcast(); return snapshot(); });
ipcMain.handle('config', (_e, patch) => { store.setConfig(patch || {}); broadcast(); return snapshot(); });
ipcMain.handle('steam:conta', (_e, id) => {
  if (!store.perfil) throw new Error('Crie um perfil antes.');
  store.ligarSteam(String(id));
  prepararSteam(); broadcast();
  return snapshot();
});
ipcMain.handle('steam:atualizar', () => {
  if (!watcher.conta) { prepararSteam(); broadcast(); }
  if (!watcher.conta) return { ok: false, msg: estado.steam.msg || 'Não achei as estatísticas da Steam.' };
  const antes = store.partidas().length, versao = estado.versaoDados;
  const ev = watcher.verificar(true);          // dispara registrar() na hora
  if (!ev) return { ok: false, msg: estado.steam.msg || 'Não foi possível ler as estatísticas da Steam.' };
  const novas = store.partidas().length - antes;
  return { ok: true, novas, mudou: estado.versaoDados !== versao, arquivoEm: estado.steam.arquivoEm, ultimaPartida: estado.ultimaPartida };
});
ipcMain.handle('dados', () => {
  if (!store.perfil) return { partidas: [], estilo: null };
  const c = watcher.conta;
  const conq = c ? steam.esquema(c.steamDir).conquistas : {};
  const ps = store.partidas();
  return { partidas: analise.vistaPartidas(ps, conq), estilo: analise.estilo(ps) };
});
ipcMain.handle('partida:encerrar', () => { fecharAberta(); return true; });
ipcMain.handle('partida:juntar', (_e, id) => {
  const lista = store.partidas();
  const i = lista.findIndex(p => p.id === id);
  if (i < 1) return false;
  lista.splice(i - 1, 2, analise.juntarPartidas(lista[i - 1], lista[i]));
  store.salvarPartidas(lista);
  estado.versaoDados++; broadcast();
  return true;
});
ipcMain.handle('partida:separar', (_e, id) => {
  const lista = store.partidas();
  const i = lista.findIndex(p => p.id === id);
  const partes = i >= 0 && analise.separarUltimo(lista[i]);
  if (!partes) return false;
  lista.splice(i, 1, ...partes);
  store.salvarPartidas(lista);
  estado.versaoDados++; broadcast();
  return true;
});
ipcMain.handle('partida:excluir', (_e, id) => {
  store.salvarPartidas(store.partidas().filter(p => p.id !== id));
  prepararSteam(); broadcast();
  return true;
});
ipcMain.handle('estatisticas', () => {
  const c = watcher.conta;
  if (!c || !store.perfil) return null;
  const salvo = store.steam();
  const valores = (salvo && salvo.valores) || steam.lerValores(c);
  return { conta: { id: c.id, nome: c.nome }, arquivoEm: estado.steam.arquivoEm, grupos: analise.estatisticas(valores, steam.esquema(c.steamDir).conquistas, store.partidas()) };
});

// ───────── janela e bandeja ─────────
const PAGINAS = pathToFileURL(RENDERER + path.sep).href;
function abrirFora(url) { if (/^https:\/\//i.test(url)) shell.openExternal(url); }

function criarJanela() {
  win = new BrowserWindow({
    width: 1320, height: 880, minWidth: 980, minHeight: 640,
    backgroundColor: '#0a0809', autoHideMenuBar: true, icon: ICON, title: 'Névoa', show: !process.env.NEVOA_SNAPSHOT && !process.env.NEVOA_OCULTO,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, spellcheck: false /* o corretor baixaria dicionários da internet */, offscreen: !!process.env.NEVOA_SNAPSHOT },
  });
  win.loadFile(path.join(RENDERER, 'index.html'));
  // a janela só navega nas páginas do próprio app; links externos (só https) abrem no navegador do sistema
  win.webContents.setWindowOpenHandler(({ url }) => { abrirFora(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(PAGINAS)) { e.preventDefault(); abrirFora(url); } });
  win.on('close', e => {
    if (!saindo && store.cfg.fecharParaBandeja && tray) {
      e.preventDefault();
      win.hide();
    }
  });
}

function mostrar() { if (!win) criarJanela(); win.show(); win.focus(); }

function atualizaBandeja() {
  if (!tray) return;
  const ult = estado.ultimaPartida ? new Date(estado.ultimaPartida).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'nenhuma';
  tray.setToolTip(`Névoa — ${estado.jogoAberto ? 'jogo aberto' : 'jogo fechado'} · última partida: ${ult}`);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Abrir Névoa', click: mostrar },
    { label: 'Atualizar dados da Steam', enabled: !!watcher.conta, click: () => watcher.verificar(true) },
    { type: 'separator' },
    { label: estado.jogoAberto ? '● Dead by Daylight aberto' : '○ Dead by Daylight fechado', enabled: false },
    { label: `Última partida: ${ult}`, enabled: false },
    { type: 'separator' },
    { label: 'Sair', click: () => { saindo = true; app.quit(); } },
  ]));
}

function criarBandeja() {
  try {
    tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 22, height: 22 }));
    tray.on('click', mostrar);
    atualizaBandeja();
  } catch (e) { console.warn('[bandeja] indisponível:', e.message); tray = null; }
}

// ───────── modo de teste: salva prints das páginas e sai ─────────
async function snapshotPaginas(dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const p of ['index.html', 'builds.html', 'builds.html?papel=assassino', 'perfil.html', 'estatisticas.html']) {
    const [file, query] = p.split('?'); console.log('[snap] carregando', p);
    await win.loadFile(path.join(RENDERER, file), query ? { search: query } : undefined);
    await new Promise(r => setTimeout(r, 1500));
    const h = await win.webContents.executeJavaScript('document.documentElement.scrollHeight');
    win.setContentSize(1320, Math.min(Math.max(880, h), 4000));
    await new Promise(r => setTimeout(r, 400));
    console.log('[snap] capturando', p); const img = await win.webContents.capturePage(); console.log('[snap] ok', p);
    fs.writeFileSync(path.join(dest, p.replace(/[?=]/g, '_') + '.png'), img.toPNG());
    win.setContentSize(1320, 880);
  }
  saindo = true; app.quit();
}

app.on('second-instance', mostrar);
app.on('before-quit', () => { saindo = true; watcher.stop(); });
app.on('window-all-closed', () => { if (!tray) app.quit(); });

app.whenReady().then(async () => {
  store = new Store(process.env.NEVOA_DATA || app.getPath('userData'));
  try { imagens.criarPastas(store.dir); } catch (e) { console.warn('[imagens]', e.message); }
  protocol.handle(imagens.ESQUEMA, req => imagens.responder(store.dir, req.url));
  perksData = await perks.loadForApp(store.dir, path.join(RENDERER, 'data', 'perks.js'));
  if (process.env.NEVOA_SNAPSHOT && process.env.NEVOA_PERFIL && !store.perfil) store.criarPerfil(process.env.NEVOA_PERFIL);
  prepararSteam();
  watcher.start();

  criarJanela();
  if (process.env.NEVOA_SNAPSHOT) {
    win.webContents.once('did-finish-load', () => snapshotPaginas(process.env.NEVOA_SNAPSHOT));
    return;
  }
  if (!process.env.NEVOA_OCULTO) criarBandeja();   // NEVOA_OCULTO: testes sem janela, bandeja nem notificação
  game.start();
});
