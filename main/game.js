// Detecta se o Dead by Daylight está aberto olhando apenas a LISTA DE PROCESSOS do sistema.
// Não lê memória nem arquivos do jogo (seguro com o EasyAntiCheat).
'use strict';
const fs = require('fs');
const { execFile } = require('child_process');
const { EventEmitter } = require('events');

const EXE = /DeadByDaylight-(Win64|EGS|WinGDK)-Shipping\.exe/i;

function checkLinux() {
  // Proton/Wine: o .exe aparece na linha de comando do processo
  for (const pid of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(pid)) continue;
    try {
      const cmd = fs.readFileSync(`/proc/${pid}/cmdline`, 'latin1');
      if (EXE.test(cmd)) return Promise.resolve(true);
    } catch { /* processo sumiu ou sem permissão */ }
  }
  return Promise.resolve(false);
}

function checkWindows() {
  return new Promise(resolve => {
    execFile('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true, maxBuffer: 8 << 20 }, (err, out) => {
      resolve(!err && EXE.test(out));
    });
  });
}

class GameMonitor extends EventEmitter {
  constructor(intervalMs = 4000) {
    super();
    this.intervalMs = intervalMs;
    this.running = false;
    this.timer = null;
  }
  async tick() {
    const now = await (process.platform === 'win32' ? checkWindows() : checkLinux());
    if (now !== this.running) {
      this.running = now;
      this.emit('change', now);
    }
  }
  start() {
    if (this.timer) return;
    this.tick();
    this.timer = setInterval(() => this.tick(), this.intervalMs);
  }
  stop() { clearInterval(this.timer); this.timer = null; }
}

module.exports = { GameMonitor };
