'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('nevoa', {
  perks: () => ipcRenderer.invoke('perks'),
  imagens: () => ipcRenderer.invoke('imagens'),
  estado: () => ipcRenderer.invoke('estado'),
  onEstado: cb => ipcRenderer.on('estado', (_e, s) => cb(s)),
  criarPerfil: nome => ipcRenderer.invoke('perfil:criar', nome),
  usarPerfil: id => ipcRenderer.invoke('perfil:usar', id),
  config: patch => ipcRenderer.invoke('config', patch),
  steamConta: id => ipcRenderer.invoke('steam:conta', id),
  atualizarSteam: () => ipcRenderer.invoke('steam:atualizar'),
  dados: () => ipcRenderer.invoke('dados'),
  encerrarPartida: () => ipcRenderer.invoke('partida:encerrar'),
  juntarPartida: id => ipcRenderer.invoke('partida:juntar', id),
  separarPartida: id => ipcRenderer.invoke('partida:separar', id),
  excluirPartida: id => ipcRenderer.invoke('partida:excluir', id),
  estatisticas: () => ipcRenderer.invoke('estatisticas'),
});
