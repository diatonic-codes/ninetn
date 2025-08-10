const { contextBridge, ipcRenderer } = require('electron');

/**
 * レンダラープロセスとメインプロセス間の安全な通信を提供
 */
const electronAPI = {
  /**
   * ウィンドウ操作API
   */
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    maximize: () => ipcRenderer.invoke('window:maximize'),
    close: () => ipcRenderer.invoke('window:close'),
    isMaximized: () => ipcRenderer.invoke('window:isMaximized')
  },

  /**
   * アプリケーション情報API
   */
  app: {
    getVersion: () => ipcRenderer.invoke('app:getVersion'),
    getPlatform: () => ipcRenderer.invoke('app:getPlatform'),
    quit: () => ipcRenderer.invoke('app:quit'),
    restart: () => ipcRenderer.invoke('app:restart'),
    showMessageBox: (options) => ipcRenderer.invoke('app:showMessageBox', options)
  },

  /**
   * ファイルシステム操作API
   */
  fs: {
    showOpenDialog: (options) => ipcRenderer.invoke('fs:showOpenDialog', options),
    showSaveDialog: (options) => ipcRenderer.invoke('fs:showSaveDialog', options),
    readFile: (filePath) => ipcRenderer.invoke('fs:readFile', filePath),
    writeFile: (filePath, data) => ipcRenderer.invoke('fs:writeFile', filePath, data)
  },

  /**
   * 通知API
   */
  notification: {
    show: (title, body, options) => ipcRenderer.invoke('notification:show', title, body, options)
  },

  /**
   * シェル操作API
   */
  shell: {
    openPath: (filePath) => ipcRenderer.invoke('shell:openPath', filePath)
  },

  /**
   * イベントリスナー管理
   */
  on: (channel, callback) => {
    const validChannels = [
      'window:focus',
      'window:blur',
      'window:resize',
      'app:update-available',
      'app:update-downloaded'
    ];

    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, callback);
    }
  },

  off: (channel, callback) => {
    ipcRenderer.removeListener(channel, callback);
  },

  /**
   * 開発者向けAPI（開発環境でのみ利用可能）
   */
  dev: {
    openDevTools: () => ipcRenderer.invoke('dev:openDevTools'),
    reload: () => ipcRenderer.invoke('dev:reload')
  },

  /**
   * データディレクトリ管理API
   */
  dataDirectory: {
    get: () => ipcRenderer.invoke('dataDirectory:get'),
    select: () => ipcRenderer.invoke('dataDirectory:select')
  },


  /**
   * セキュアストレージAPI（APIキー管理）
   */
  secureStorage: {
    setAPIKey: (keyName, apiKey) => ipcRenderer.invoke('secureStorage:setAPIKey', keyName, apiKey),
    getAPIKey: (keyName) => ipcRenderer.invoke('secureStorage:getAPIKey', keyName),
    hasAPIKey: (keyName) => ipcRenderer.invoke('secureStorage:hasAPIKey', keyName),
    removeAPIKey: (keyName) => ipcRenderer.invoke('secureStorage:removeAPIKey', keyName),
    getAllAPIKeyNames: () => ipcRenderer.invoke('secureStorage:getAllAPIKeyNames'),
    clearAllAPIKeys: () => ipcRenderer.invoke('secureStorage:clearAllAPIKeys'),
    getStatus: () => ipcRenderer.invoke('secureStorage:getStatus')
  },

  /**
   * ツールコンテキストAPI
   */
  toolContext: {
    setActiveChannelId: (channelId) => ipcRenderer.invoke('toolContext:setActiveChannelId', channelId),
    getActiveChannelId: () => ipcRenderer.invoke('toolContext:getActiveChannelId')
  }
};

// セキュリティを保ちながらAPIを公開
console.log('Preload script is running...');
try {
  contextBridge.exposeInMainWorld('electronAPI', electronAPI);
  console.log('electronAPI successfully exposed to main world');
} catch (error) {
  console.error('Failed to expose electron API:', error);
}