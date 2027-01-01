// Armazenamento local em JSON (pasta de dados do app). Um arquivo de partidas por perfil.
'use strict';
const fs = require('fs');
const path = require('path');

class Store {
  constructor(dir) {
    this.dir = dir;
    fs.mkdirSync(dir, { recursive: true });
    this.cfgFile = path.join(dir, 'config.json');
    this.cfg = Object.assign({
      perfis: [],          // [{ id, nome, criadoEm }]
      perfilAtivo: null,
      fecharParaBandeja: true,
    }, this.read(this.cfgFile, {}));
  }
  read(file, def) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return def; } }
  write(file, data) {
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
    fs.renameSync(tmp, file);
  }
  save() { this.write(this.cfgFile, this.cfg); }

  get perfil() { return this.cfg.perfis.find(p => p.id === this.cfg.perfilAtivo) || null; }
  criarPerfil(nome) {
    nome = String(nome || '').trim().slice(0, 40);
    if (!nome) throw new Error('Nome vazio');
    const base = nome.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'perfil';
    let id = base, n = 2;
    while (this.cfg.perfis.some(p => p.id === id)) id = `${base}-${n++}`;
    this.cfg.perfis.push({ id, nome, criadoEm: new Date().toISOString() });
    this.cfg.perfilAtivo = id;
    this.save();
    return id;
  }
  usarPerfil(id) {
    if (!this.cfg.perfis.some(p => p.id === id)) throw new Error('Perfil inexistente');
    this.cfg.perfilAtivo = id;
    this.save();
  }
  setConfig(patch) {
    for (const k of ['fecharParaBandeja']) if (k in patch) this.cfg[k] = patch[k];
    this.save();
  }
  // conta Steam ligada ao perfil (id da conta)
  ligarSteam(conta, id = this.cfg.perfilAtivo) {
    const p = this.cfg.perfis.find(x => x.id === id);
    if (!p) return;
    p.steamConta = conta;
    this.save();
  }

  partidasFile(id = this.cfg.perfilAtivo) { return path.join(this.dir, `partidas-${id}.json`); }
  partidas(id) { return this.read(this.partidasFile(id), []); }
  salvarPartidas(lista, id) { this.write(this.partidasFile(id), lista); }

  // última leitura dos contadores da Steam do perfil: { conta, mtime, valores, desde }
  steamFile(id = this.cfg.perfilAtivo) { return path.join(this.dir, `steam-${id}.json`); }
  steam(id) { return this.read(this.steamFile(id), null); }
  salvarSteam(dados, id) { this.write(this.steamFile(id), dados); }
}

module.exports = { Store };
