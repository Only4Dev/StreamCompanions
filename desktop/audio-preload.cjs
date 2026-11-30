const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('streamCompanionsAudio', {
  onEncounterCry(callback) {
    ipcRenderer.on('encounter-cry', (_event, cry) => callback(cry))
  },
  onFateStart(callback) {
    ipcRenderer.on('fate-start-cue', () => callback())
  }
})
