import { safeStorage, app } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';

/**
 * ElectronのsafeStorageを使ったセキュアなAPIキー管理サービス
 */
class SecureStorageService {
  constructor() {
    this.storageFile = '';
    this.isInitialized = false;
  }

  /**
   * セキュアストレージの初期化
   */
  async initialize() {
    if (this.isInitialized) {
      return;
    }

    try {
      // app.getPath('userData')を使用してセキュアストレージファイルのパスを設定
      const userDataPath = app.getPath('userData');
      this.storageFile = path.join(userDataPath, 'secure-storage.json');
      this.isInitialized = true;

      console.log(`Secure storage file: ${this.storageFile}`);
    } catch (error) {
      console.error('Failed to initialize secure storage:', error);
      throw error;
    }
  }

  /**
   * ストレージファイルが存在するかチェック
   */
  async _ensureStorageFile() {
    try {
      await fs.access(this.storageFile);
    } catch {
      // ファイルが存在しない場合は空のオブジェクトで初期化
      await fs.writeFile(this.storageFile, JSON.stringify({}), 'utf8');
    }
  }

  /**
   * ストレージファイルを読み込み
   */
  async _loadStorage() {
    await this._ensureStorageFile();
    const data = await fs.readFile(this.storageFile, 'utf8');
    return JSON.parse(data);
  }

  /**
   * ストレージファイルに保存
   * @param {Object} data - 保存するデータ
   */
  async _saveStorage(data) {
    await fs.writeFile(this.storageFile, JSON.stringify(data, null, 2), 'utf8');
  }

  /**
   * APIキーを暗号化して保存
   * @param {string} keyName - APIキー名
   * @param {string} apiKey - APIキー
   * @returns {Promise<boolean>} - 保存成功/失敗
   */
  async setAPIKey(keyName, apiKey) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      // safeStorageが利用可能かチェック
      if (!safeStorage.isEncryptionAvailable()) {
        throw new Error('Encryption is not available on this system');
      }

      // APIキーを暗号化
      const encryptedKey = safeStorage.encryptString(apiKey);

      // 既存のストレージデータを読み込み
      const storage = await this._loadStorage();

      // 暗号化されたキーを保存（Base64エンコード）
      storage[keyName] = {
        encrypted: encryptedKey.toString('base64'),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // ストレージファイルに保存
      await this._saveStorage(storage);

      console.log(`API key '${keyName}' saved securely`);
      return true;
    } catch (error) {
      console.error(`Failed to save API key '${keyName}':`, error);
      return false;
    }
  }

  /**
   * APIキーを復号化して取得
   * @param {string} keyName - APIキー名
   * @returns {Promise<string|null>} - APIキー（復号化済み）
   */
  async getAPIKey(keyName) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      // safeStorageが利用可能かチェック
      if (!safeStorage.isEncryptionAvailable()) {
        throw new Error('Encryption is not available on this system');
      }

      // ストレージデータを読み込み
      const storage = await this._loadStorage();

      // 指定されたキーが存在するかチェック
      if (!storage[keyName]) {
        console.warn(`API key '${keyName}' not found`);
        return null;
      }

      // Base64デコードして復号化
      const encryptedBuffer = Buffer.from(storage[keyName].encrypted, 'base64');
      const decryptedKey = safeStorage.decryptString(encryptedBuffer);

      console.log(`API key '${keyName}' retrieved securely`);
      return decryptedKey;
    } catch (error) {
      console.error(`Failed to retrieve API key '${keyName}':`, error);
      return null;
    }
  }

  /**
   * 指定されたAPIキーが存在するかチェック
   * @param {string} keyName - APIキー名
   * @returns {Promise<boolean>} - 存在する/しない
   */
  async hasAPIKey(keyName) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      const storage = await this._loadStorage();
      return Object.prototype.hasOwnProperty.call(storage, keyName);
    } catch (error) {
      console.error(`Failed to check API key '${keyName}':`, error);
      return false;
    }
  }

  /**
   * APIキーを削除
   * @param {string} keyName - APIキー名
   * @returns {Promise<boolean>} - 削除成功/失敗
   */
  async removeAPIKey(keyName) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      // ストレージデータを読み込み
      const storage = await this._loadStorage();

      // キーが存在するかチェック
      if (!Object.prototype.hasOwnProperty.call(storage, keyName)) {
        console.warn(`API key '${keyName}' not found for removal`);
        return false;
      }

      // キーを削除
      delete storage[keyName];

      // ストレージファイルに保存
      await this._saveStorage(storage);

      console.log(`API key '${keyName}' removed securely`);
      return true;
    } catch (error) {
      console.error(`Failed to remove API key '${keyName}':`, error);
      return false;
    }
  }

  /**
   * 保存されているすべてのAPIキー名を取得
   * @returns {Promise<string[]>} - APIキー名の配列
   */
  async getAllAPIKeyNames() {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      const storage = await this._loadStorage();
      return Object.keys(storage);
    } catch (error) {
      console.error('Failed to get API key names:', error);
      return [];
    }
  }

  /**
   * すべてのAPIキーを削除
   * @returns {Promise<boolean>} - 削除成功/失敗
   */
  async clearAllAPIKeys() {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      await this._saveStorage({});
      console.log('All API keys cleared securely');
      return true;
    } catch (error) {
      console.error('Failed to clear all API keys:', error);
      return false;
    }
  }

  /**
   * セキュアストレージの状態を取得
   * @returns {Promise<Object>} - ストレージ状態
   */
  async getStorageStatus() {
    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      const storage = await this._loadStorage();
      const keyNames = Object.keys(storage);

      return {
        isEncryptionAvailable: safeStorage.isEncryptionAvailable(),
        keyCount: keyNames.length,
        keyNames,
        storageFile: this.storageFile,
      };
    } catch (error) {
      console.error('Failed to get storage status:', error);
      return {
        isEncryptionAvailable: false,
        keyCount: 0,
        keyNames: [],
        storageFile: null,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }
}

// シングルトンとしてエクスポート
export const secureStorageService = new SecureStorageService();
