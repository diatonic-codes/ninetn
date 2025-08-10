/**
 * サーバーサイドAPIキー管理サービス
 * Electron環境ではsafeStorage、非Electron環境ではファイルベース暗号化を使用
 */

import { isElectronEnvironment } from './electron-ipc';
import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';

// 非Electron環境での暗号化キー（本来は環境変数等で管理）
const ENCRYPTION_KEY = process.env.API_KEY_ENCRYPTION_KEY || 'default-encryption-key-change-in-production';

/**
 * APIキー管理の統一インターフェース
 */
export interface APIKeyStorage {
  setAPIKey(keyName: string, apiKey: string): Promise<boolean>;
  getAPIKey(keyName: string): Promise<string | null>;
  hasAPIKey(keyName: string): Promise<boolean>;
  removeAPIKey(keyName: string): Promise<boolean>;
  getAllAPIKeyNames(): Promise<string[]>;
  clearAllAPIKeys(): Promise<boolean>;
}

/**
 * 非Electron環境でのファイルベースAPIキー保存
 */
class FileBasedAPIKeyStorage implements APIKeyStorage {
  private storageFile: string;
  private isInitialized = false;

  constructor() {
    // app_dataディレクトリにAPIキーファイルを保存
    const APP_DATA_DIR = process.env.APP_DATA_DIR || './app_data';
    this.storageFile = path.join(APP_DATA_DIR, 'api-keys.json');
  }

  private async initialize(): Promise<void> {
    if (this.isInitialized) return;
    this.isInitialized = true;
  }

  private async ensureStorageFile(): Promise<void> {
    try {
      await fs.access(this.storageFile);
    } catch {
      // ファイルが存在しない場合は空のオブジェクトで初期化
      await fs.writeFile(this.storageFile, JSON.stringify({}), 'utf8');
    }
  }

  private async loadStorage(): Promise<Record<string, string>> {
    await this.ensureStorageFile();
    const data = await fs.readFile(this.storageFile, 'utf8');
    return JSON.parse(data);
  }

  private async saveStorage(data: Record<string, string>): Promise<void> {
    await fs.writeFile(this.storageFile, JSON.stringify(data, null, 2), 'utf8');
  }

  private encrypt(text: string): string {
    const algorithm = 'aes-256-cbc';
    const key = crypto.scryptSync(ENCRYPTION_KEY, 'salt', 32);
    const iv = crypto.randomBytes(16);

    const cipher = crypto.createCipheriv(algorithm, key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    return iv.toString('hex') + ':' + encrypted;
  }

  private decrypt(encryptedText: string): string {
    try {
      const algorithm = 'aes-256-cbc';
      const key = crypto.scryptSync(ENCRYPTION_KEY, 'salt', 32);

      const textParts = encryptedText.split(':');
      const iv = Buffer.from(textParts.shift()!, 'hex');
      const encrypted = textParts.join(':');

      const decipher = crypto.createDecipheriv(algorithm, key, iv);
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error) {
      console.error('Failed to decrypt API key:', error);
      return '';
    }
  }

  async setAPIKey(keyName: string, apiKey: string): Promise<boolean> {
    try {
      await this.initialize();
      const storage = await this.loadStorage();

      // APIキーを暗号化して保存
      storage[keyName] = this.encrypt(apiKey);

      await this.saveStorage(storage);
      console.log(`API key '${keyName}' saved with file-based encryption`);
      return true;
    } catch (error) {
      console.error(`Failed to save API key '${keyName}':`, error);
      return false;
    }
  }

  async getAPIKey(keyName: string): Promise<string | null> {
    try {
      await this.initialize();
      const storage = await this.loadStorage();

      if (!storage[keyName]) {
        return null;
      }

      // APIキーを復号化して返す
      const decrypted = this.decrypt(storage[keyName]);
      return decrypted || null;
    } catch (error) {
      console.error(`Failed to retrieve API key '${keyName}':`, error);
      return null;
    }
  }

  async hasAPIKey(keyName: string): Promise<boolean> {
    try {
      await this.initialize();
      const storage = await this.loadStorage();
      return Object.prototype.hasOwnProperty.call(storage, keyName);
    } catch (error) {
      console.error(`Failed to check API key '${keyName}':`, error);
      return false;
    }
  }

  async removeAPIKey(keyName: string): Promise<boolean> {
    try {
      await this.initialize();
      const storage = await this.loadStorage();

      if (!Object.prototype.hasOwnProperty.call(storage, keyName)) {
        return false;
      }

      delete storage[keyName];
      await this.saveStorage(storage);

      console.log(`API key '${keyName}' removed from file-based storage`);
      return true;
    } catch (error) {
      console.error(`Failed to remove API key '${keyName}':`, error);
      return false;
    }
  }

  async getAllAPIKeyNames(): Promise<string[]> {
    try {
      await this.initialize();
      const storage = await this.loadStorage();
      return Object.keys(storage);
    } catch (error) {
      console.error('Failed to get API key names:', error);
      return [];
    }
  }

  async clearAllAPIKeys(): Promise<boolean> {
    try {
      await this.initialize();
      await this.saveStorage({});
      console.log('All API keys cleared from file-based storage');
      return true;
    } catch (error) {
      console.error('Failed to clear all API keys:', error);
      return false;
    }
  }
}

/**
 * Electron環境でのsafeStorage使用
 */
class ElectronAPIKeyStorage implements APIKeyStorage {
  private async getSecureStorageService() {
    try {
      // グローバルに登録されたサービスを使用
      const secureStorageService = (global as any).secureStorageService;

      if (!secureStorageService) {
        throw new Error('Secure storage service not available');
      }

      return secureStorageService;
    } catch (error) {
      console.error('Failed to get secure storage service:', error);
      throw new Error('Secure storage service not available in this environment');
    }
  }

  async setAPIKey(keyName: string, apiKey: string): Promise<boolean> {
    const secureStorageService = await this.getSecureStorageService();
    return await secureStorageService.setAPIKey(keyName, apiKey);
  }

  async getAPIKey(keyName: string): Promise<string | null> {
    const secureStorageService = await this.getSecureStorageService();
    return await secureStorageService.getAPIKey(keyName);
  }

  async hasAPIKey(keyName: string): Promise<boolean> {
    const secureStorageService = await this.getSecureStorageService();
    return await secureStorageService.hasAPIKey(keyName);
  }

  async removeAPIKey(keyName: string): Promise<boolean> {
    const secureStorageService = await this.getSecureStorageService();
    return await secureStorageService.removeAPIKey(keyName);
  }

  async getAllAPIKeyNames(): Promise<string[]> {
    const secureStorageService = await this.getSecureStorageService();
    return await secureStorageService.getAllAPIKeyNames();
  }

  async clearAllAPIKeys(): Promise<boolean> {
    const secureStorageService = await this.getSecureStorageService();
    return await secureStorageService.clearAllAPIKeys();
  }
}

/**
 * 環境に応じたAPIキーストレージを取得
 */
export function getAPIKeyStorage(): APIKeyStorage {
  if (isElectronEnvironment()) {
    return new ElectronAPIKeyStorage();
  } else {
    return new FileBasedAPIKeyStorage();
  }
}

// デフォルトエクスポート
export const apiKeyStorage = getAPIKeyStorage();
