import { app, BrowserWindow, shell, ipcMain, dialog, Notification } from 'electron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs/promises';
import { setupElectronDatabase } from './src/electron/services/database-config.js';
import { dataDirectoryService } from './src/electron/services/data-directory-service.js';
import { secureStorageService } from './src/electron/services/secure-storage.js';
import { appConfigService } from './src/electron/services/app-config-service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// デフォルトポート設定
const DEFAULT_PORT = 50019;

let mainWindow;
let svelteKitServer;
let serverPort;

// ToolContext管理用の変数
let currentActiveChannelId = null;

// グローバルからアクセス可能にする
global.getCurrentActiveChannelId = () => currentActiveChannelId;

/**
 * MCP設定ファイルを初期化する
 * 設定ファイルが存在しない場合はデフォルト設定で作成する
 */
async function initializeMCPConfig() {
  try {
    const mcpConfigPath = path.join(process.env.USER_DATA_DIR, 'mcp.json');

    // 設定ファイルの存在チェック
    try {
      await fs.access(mcpConfigPath);
      console.log('MCP config file already exists');
    } catch {
      // 設定ファイルが存在しない場合はデフォルト設定で作成
      const defaultConfig = {
        mcpServers: {},
      };

      await fs.writeFile(mcpConfigPath, JSON.stringify(defaultConfig, null, 2), 'utf-8');
      console.log(`MCP config file created: ${mcpConfigPath}`);
    }
  } catch (error) {
    console.error('Failed to initialize MCP config:', error);
    // エラーが発生してもアプリケーションの起動は継続する
  }
}

/**
 * アプリケーションの初期化処理
 */
async function initializeApplication(mainWindow) {
  console.log('Initializing application...');

  try {
    // 環境変数を設定
    if (!process.env.USER_DATA_DIR) {
      process.env.USER_DATA_DIR = app.getPath('userData');
      console.log(`USER_DATA_DIR set to: ${process.env.USER_DATA_DIR}`);
    }

    // データディレクトリサービスを初期化
    const dataDirectory = await dataDirectoryService.initialize(mainWindow);
    console.log(`Data directory initialized: ${dataDirectory}`);

    // アプリケーション用の環境変数を設定
    const dbPath = await dataDirectoryService.getDatabasePath();
    const attachmentsDir = await dataDirectoryService.getAttachmentsDirectory();
    process.env.DATABASE_URL = `file:${dbPath}`;
    process.env.APP_DATA_DIR = dataDirectory;
    console.log(`DATABASE_URL set to: ${process.env.DATABASE_URL}`);
    console.log(`APP_DATA_DIR set to: ${process.env.APP_DATA_DIR}`);
    console.log(`Attachments directory: ${attachmentsDir}`);

    // MCP設定ファイルを初期化（存在しない場合は作成）
    await initializeMCPConfig();

    // セキュアストレージを初期化（開発・本番共通）
    await secureStorageService.initialize();
    console.log('Secure storage initialized');

    // セキュアストレージサービスをグローバルに登録
    global.secureStorageService = secureStorageService;

    // データベース設定（開発・本番共通）
    await setupElectronDatabase();
    console.log('Database setup completed');

    console.log('Application initialization completed');
  } catch (error) {
    console.error('Failed to initialize application:', error);
    throw error;
  }
}

/**
 * SvelteKitサーバーを起動する
 */
async function startSvelteKitServer() {
  try {
    // ビルドされたSvelteKitサーバーを動的インポート
    const { handler } = await import('./build/handler.js');
    const http = await import('node:http');

    // 利用可能なポートを見つける
    serverPort = await findAvailablePort(DEFAULT_PORT);

    // Node.jsの標準HTTPサーバーでSvelteKitハンドラーを実行
    svelteKitServer = http.createServer(handler);
    svelteKitServer.listen(serverPort);

    console.log(`SvelteKit server started on port ${serverPort}`);
    return `http://localhost:${serverPort}`;
  } catch (error) {
    console.error('Failed to start SvelteKit server:', error);
    throw error;
  }
}

/**
 * 利用可能なポートを見つける
 */
async function findAvailablePort(startPort) {
  const net = await import('node:net');

  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', () => {
      findAvailablePort(startPort + 1).then(resolve).catch(reject);
    });
    server.listen(startPort, () => {
      const port = server.address().port;
      server.close(() => {
        resolve(port);
      });
    });
  });
}

/**
 * メインウィンドウを作成する
 */
async function createWindow() {
  // 保存されたウィンドウの状態を復元
  const windowState = await appConfigService.getWindowState();

  mainWindow = new BrowserWindow({
    width: windowState.width,
    height: windowState.height,
    x: windowState.x,
    y: windowState.y,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
    titleBarStyle: 'default',
    show: false,
  });

  try {
    // アプリケーション初期化処理を実行
    await initializeApplication(mainWindow);

    // SvelteKitサーバーを起動してURLを取得
    const serverUrl = await startSvelteKitServer();
    await mainWindow.loadURL(serverUrl);

    // 開発時のみDevToolsを開く
    if (process.env.NODE_ENV === 'development') {
      mainWindow.webContents.openDevTools();
    }
  } catch (error) {
    console.error('Failed to load application:', error);
    // フォールバック: エラーページを表示
    mainWindow.loadURL('data:text/html,<h1>Failed to start application</h1><p>' + error.message + '</p>');
  }

  // 外部リンクを既定のブラウザで開く
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.once('ready-to-show', () => {
    // 最大化状態を復元
    if (windowState.isMaximized) {
      mainWindow.maximize();
    }
    mainWindow.show();
  });

  // ウィンドウの状態変更を監視して設定を保存
  const saveWindowState = () => {
    if (!mainWindow) return;

    const bounds = mainWindow.getBounds();
    const isMaximized = mainWindow.isMaximized();

    appConfigService.saveWindowState({
      width: bounds.width,
      height: bounds.height,
      x: bounds.x,
      y: bounds.y,
      isMaximized: isMaximized,
    });
  };

  // ウィンドウのリサイズ・移動時に状態を保存
  mainWindow.on('resize', saveWindowState);
  mainWindow.on('move', saveWindowState);
  mainWindow.on('maximize', saveWindowState);
  mainWindow.on('unmaximize', saveWindowState);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();
  setupIPCHandlers();

  // macOSでアプリがアクティブになった時に新しいウィンドウを作成
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// すべてのウィンドウが閉じられた時の処理
app.on('window-all-closed', () => {
  // SvelteKitサーバーを停止
  if (svelteKitServer) {
    try {
      svelteKitServer.close();
      console.log('SvelteKit server stopped');
    } catch (error) {
      console.error('Error stopping SvelteKit server:', error);
    }
  }

  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// セキュリティ: 新しいウィンドウの作成を防ぐ
app.on('web-contents-created', (_, contents) => {
  contents.on('new-window', (navigationEvent, url) => {
    navigationEvent.preventDefault();
    shell.openExternal(url);
  });
});

/**
 * IPCハンドラーのセットアップ
 */
function setupIPCHandlers() {
  // ウィンドウ操作
  ipcMain.handle('window:minimize', () => {
    if (mainWindow) {
      mainWindow.minimize();
    }
  });

  ipcMain.handle('window:maximize', () => {
    if (mainWindow) {
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
    }
  });

  ipcMain.handle('window:close', () => {
    if (mainWindow) {
      mainWindow.close();
    }
  });

  ipcMain.handle('window:isMaximized', () => {
    return mainWindow ? mainWindow.isMaximized() : false;
  });

  // アプリケーション情報
  ipcMain.handle('app:getVersion', () => {
    return app.getVersion();
  });

  ipcMain.handle('app:getPlatform', () => {
    return process.platform;
  });

  ipcMain.handle('app:quit', () => {
    app.quit();
  });

  // ファイルシステム操作
  ipcMain.handle('fs:showOpenDialog', async (_, options) => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, options);
    return result;
  });

  ipcMain.handle('fs:showSaveDialog', async (_, options) => {
    if (!mainWindow) return null;
    const result = await dialog.showSaveDialog(mainWindow, options);
    return result;
  });

  ipcMain.handle('fs:readFile', async (_, filePath) => {
    try {
      const data = await fs.readFile(filePath, 'utf8');
      return { success: true, data };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('fs:writeFile', async (_, filePath, data) => {
    try {
      await fs.writeFile(filePath, data, 'utf8');
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // 通知
  ipcMain.handle('notification:show', (_, title, body, options = {}) => {
    if (Notification.isSupported()) {
      const notification = new Notification({
        title,
        body,
        ...options,
      });
      notification.show();
      return true;
    }
    return false;
  });

  // 開発者向け機能
  ipcMain.handle('dev:openDevTools', () => {
    if (mainWindow && process.env.NODE_ENV === 'development') {
      mainWindow.webContents.openDevTools();
    }
  });

  ipcMain.handle('dev:reload', () => {
    if (mainWindow && process.env.NODE_ENV === 'development') {
      mainWindow.reload();
    }
  });

  // データディレクトリ管理
  ipcMain.handle('dataDirectory:get', async () => {
    try {
      return await dataDirectoryService.getDataDirectory();
    } catch (error) {
      console.error('Failed to get data directory:', error);
      return null;
    }
  });

  ipcMain.handle('dataDirectory:select', async () => {
    try {
      return await dataDirectoryService.promptForDataDirectory(mainWindow);
    } catch (error) {
      console.error('Failed to select data directory:', error);
      return null;
    }
  });

  // アプリケーション管理
  ipcMain.handle('app:restart', () => {
    app.relaunch();
    app.exit();
  });

  ipcMain.handle('app:showMessageBox', async (_, options) => {
    try {
      return await dialog.showMessageBox(mainWindow, options);
    } catch (error) {
      console.error('Failed to show message box:', error);
      return { response: 1 }; // キャンセル扱い
    }
  });

  // セキュアストレージ（APIキー管理）
  ipcMain.handle('secureStorage:setAPIKey', async (_, keyName, apiKey) => {
    try {
      const result = await secureStorageService.setAPIKey(keyName, apiKey);
      return { success: result };
    } catch (error) {
      console.error('Failed to set API key:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      return { success: false, error: errorMessage };
    }
  });

  ipcMain.handle('secureStorage:getAPIKey', async (_, keyName) => {
    try {
      const apiKey = await secureStorageService.getAPIKey(keyName);
      return { success: true, apiKey };
    } catch (error) {
      console.error('Failed to get API key:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      return { success: false, error: errorMessage };
    }
  });

  ipcMain.handle('secureStorage:hasAPIKey', async (_, keyName) => {
    try {
      const exists = await secureStorageService.hasAPIKey(keyName);
      return { success: true, exists };
    } catch (error) {
      console.error('Failed to check API key:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      return { success: false, error: errorMessage };
    }
  });

  ipcMain.handle('secureStorage:removeAPIKey', async (_, keyName) => {
    try {
      const result = await secureStorageService.removeAPIKey(keyName);
      return { success: result };
    } catch (error) {
      console.error('Failed to remove API key:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      return { success: false, error: errorMessage };
    }
  });

  ipcMain.handle('secureStorage:getAllAPIKeyNames', async () => {
    try {
      const keyNames = await secureStorageService.getAllAPIKeyNames();
      return { success: true, keyNames };
    } catch (error) {
      console.error('Failed to get API key names:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      return { success: false, error: errorMessage };
    }
  });

  ipcMain.handle('secureStorage:clearAllAPIKeys', async () => {
    try {
      const result = await secureStorageService.clearAllAPIKeys();
      return { success: result };
    } catch (error) {
      console.error('Failed to clear all API keys:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      return { success: false, error: errorMessage };
    }
  });

  ipcMain.handle('secureStorage:getStatus', async () => {
    try {
      const status = await secureStorageService.getStorageStatus();
      return { success: true, status };
    } catch (error) {
      console.error('Failed to get storage status:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      return { success: false, error: errorMessage };
    }
  });

  // シェル操作
  ipcMain.handle('shell:openPath', async (_, filePath) => {
    try {
      if (!filePath || typeof filePath !== 'string') {
        return { success: false, error: 'Invalid file path' };
      }
      await shell.openPath(filePath);
      return { success: true };
    } catch (error) {
      console.error('Failed to open path:', error);
      return { success: false, error: error.message };
    }
  });

  // ToolContext管理
  ipcMain.handle('toolContext:setActiveChannelId', (_, channelId) => {
    currentActiveChannelId = channelId;
    return { success: true };
  });

  ipcMain.handle('toolContext:getActiveChannelId', () => {
    return { success: true, activeChannelId: currentActiveChannelId };
  });
}
