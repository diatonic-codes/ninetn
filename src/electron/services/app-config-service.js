import { app } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';

const CONFIG_FILE_NAME = 'app-config.json';

/**
 * アプリケーション設定を管理するサービス
 * ウィンドウの状態やその他のアプリケーション設定を管理
 */
export class AppConfigService {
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

      // 設定の互換性を保つため、不足している項目を追加
      this.ensureDefaultConfig();
    } catch {
      // 設定ファイルが存在しない場合はデフォルト設定を作成
      this.config = this.getDefaultConfig();
    }
    return this.config;
  }

  /**
   * デフォルト設定を取得
   */
  getDefaultConfig() {
    return {
      version: '1.0.0',
      windowState: {
        width: 1200,
        height: 800,
        x: undefined,
        y: undefined,
        isMaximized: false,
      },
    };
  }

  /**
   * 設定の互換性を保つため、不足している項目を追加
   */
  ensureDefaultConfig() {
    const defaultConfig = this.getDefaultConfig();

    // windowStateが存在しない場合は追加
    if (!this.config.windowState) {
      this.config.windowState = defaultConfig.windowState;
    }

    // versionが存在しない場合は追加
    if (!this.config.version) {
      this.config.version = defaultConfig.version;
    }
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
    } catch (error) {
      console.error('Failed to save app config:', error);
      throw error;
    }
  }

  /**
   * ウィンドウの状態を取得する
   */
  async getWindowState() {
    if (!this.config) {
      await this.loadConfig();
    }
    return this.config.windowState;
  }

  /**
   * ウィンドウの状態を保存する
   */
  async saveWindowState(windowState) {
    if (!this.config) {
      await this.loadConfig();
    }

    this.config.windowState = {
      ...this.config.windowState,
      ...windowState,
    };

    await this.saveConfig();
  }

  /**
   * 設定全体を取得する
   */
  async getAllSettings() {
    if (!this.config) {
      await this.loadConfig();
    }
    return this.config;
  }

  /**
   * 設定をリセットする
   */
  async resetSettings() {
    this.config = this.getDefaultConfig();
    await this.saveConfig();
  }
}

// シングルトンインスタンス
export const appConfigService = new AppConfigService();
