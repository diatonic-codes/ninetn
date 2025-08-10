import { app, dialog } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';

const CONFIG_FILE_NAME = 'data-directory-config.json';

/**
 * アプリケーション設定を管理するサービス
 */
export class DataDirectoryService {
  constructor() {
    this.configPath = path.join(app.getPath('userData'), CONFIG_FILE_NAME);
    this.config = null;
  }

  /**
   * 設定ファイルを読み込む
   */
  async loadConfig() {
    try {
      const configData = await fs.readFile(this.configPath, 'utf-8');
      this.config = JSON.parse(configData);
    } catch {
      // 設定ファイルが存在しない場合はデフォルト設定を作成
      this.config = {
        dataDirectory: null,
        version: '1.0.0',
      };
    }
    return this.config;
  }

  /**
   * 設定ファイルを保存する
   */
  async saveConfig() {
    if (!this.config) return;

    try {
      // 設定ディレクトリが存在しない場合は作成
      const configDir = path.dirname(this.configPath);
      await fs.mkdir(configDir, { recursive: true });

      await fs.writeFile(this.configPath, JSON.stringify(this.config, null, 2));
      console.log(`Config saved to: ${this.configPath}`);
    } catch (error) {
      console.error('Failed to save config:', error);
      throw error;
    }
  }

  /**
   * データディレクトリのパスを取得する
   * 未設定の場合は null を返す
   */
  async getDataDirectory() {
    if (!this.config) {
      await this.loadConfig();
    }
    return this.config.dataDirectory;
  }

  /**
   * データディレクトリを設定する
   */
  async setDataDirectory(directoryPath) {
    if (!this.config) {
      await this.loadConfig();
    }

    // ディレクトリが存在するかチェック
    try {
      const stats = await fs.stat(directoryPath);
      if (!stats.isDirectory()) {
        throw new Error('Selected path is not a directory');
      }
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
        // ディレクトリが存在しない場合は作成
        await fs.mkdir(directoryPath, { recursive: true });
      } else {
        const errorMessage = error instanceof Error ? error.message : String(error);
        throw new Error(`Failed to access directory: ${errorMessage}`);
      }
    }

    this.config.dataDirectory = directoryPath;
    await this.saveConfig();

    console.log(`Data directory set to: ${directoryPath}`);
    return directoryPath;
  }

  /**
   * ユーザーにデータディレクトリの選択を求める
   */
  async promptForDataDirectory(parentWindow) {
    const result = await dialog.showOpenDialog(parentWindow, {
      title: 'データ保存先ディレクトリを選択',
      message: 'アプリケーションのデータ（データベース・添付ファイル）を保存するディレクトリを選択してください',
      buttonLabel: '選択',
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: app.getPath('documents'),
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    const selectedPath = result.filePaths[0];
    return await this.setDataDirectory(selectedPath);
  }

  /**
   * 初回セットアップ処理
   * データディレクトリが未設定の場合は選択を促す
   * 必要なサブディレクトリ（DBディレクトリ、添付ファイルディレクトリ）も作成する
   */
  async initialize(parentWindow) {
    const dataDirectory = await this.getDataDirectory();

    if (!dataDirectory) {
      console.log('Data directory not set, prompting user...');
      const selectedDirectory = await this.promptForDataDirectory(parentWindow);

      if (!selectedDirectory) {
        throw new Error('Data directory selection is required');
      }

      await this.createRequiredDirectories(selectedDirectory);
      return selectedDirectory;
    }

    // 設定されたディレクトリが存在するかチェック
    try {
      await fs.access(dataDirectory);
      console.log(`Using existing data directory: ${dataDirectory}`);
      await this.createRequiredDirectories(dataDirectory);
      return dataDirectory;
    } catch {
      console.warn(`Configured data directory not accessible: ${dataDirectory}`);

      // ディレクトリが存在しない場合は再度選択を促す
      const selectedDirectory = await this.promptForDataDirectory(parentWindow);

      if (!selectedDirectory) {
        throw new Error('Data directory selection is required');
      }

      await this.createRequiredDirectories(selectedDirectory);
      return selectedDirectory;
    }
  }

  /**
   * 必要なサブディレクトリを作成する
   */
  async createRequiredDirectories(dataDirectory) {
    try {
      // データベースファイル用のディレクトリ（DBファイルと同じディレクトリ）
      const dbPath = path.join(dataDirectory, 'ninetn.db');
      const dbDir = path.dirname(dbPath);
      await fs.mkdir(dbDir, { recursive: true });

      // 添付ファイル用ディレクトリ
      const attachmentsDir = path.join(dataDirectory, 'attachments');
      await fs.mkdir(attachmentsDir, { recursive: true });

      console.log(`Created required directories in: ${dataDirectory}`);
    } catch (error) {
      console.error('Failed to create required directories:', error);
      throw error;
    }
  }

  /**
   * データベースファイルのパスを取得
   */
  async getDatabasePath() {
    const dataDirectory = await this.getDataDirectory();
    if (!dataDirectory) {
      throw new Error('Data directory not configured');
    }
    return path.join(dataDirectory, 'ninetn.db');
  }

  /**
   * アタッチメントディレクトリのパスを取得
   */
  async getAttachmentsDirectory() {
    const dataDirectory = await this.getDataDirectory();
    if (!dataDirectory) {
      throw new Error('Data directory not configured');
    }
    return path.join(dataDirectory, 'attachments');
  }
}

// シングルトンインスタンス
export const dataDirectoryService = new DataDirectoryService();
