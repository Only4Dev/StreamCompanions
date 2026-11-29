const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('streamCompanionsAudio', {
  onEncounterCry(callback) {
    ipcRenderer.on('encounter-cry', (_event, cry) => callback(cry))
  }
})
