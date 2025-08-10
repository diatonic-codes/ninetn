/**
 * Electron IPC通信サービス
 * サーバーサイドからElectronのメインプロセスにIPC通信を行う
 */

/**
 * Electron環境かどうかを判定
 */
export function isElectronEnvironment(): boolean {
  return typeof process !== 'undefined'
    && process.versions != null
    && process.versions.electron != null;
}

/**
 * Electronのメインプロセスから指定されたIPCハンドラーを呼び出す
 * Node.js環境では直接呼び出し、ブラウザ環境では何もしない
 */
export async function invokeElectronIPC<T>(channel: string, ...args: any[]): Promise<T | null> {
  if (!isElectronEnvironment()) {
    console.warn(`IPC call '${channel}' skipped: not in Electron environment`);
    return null;
  }

  try {
    // グローバルに登録されたサービスを使用
    const secureStorageService = (global as any).secureStorageService;

    if (!secureStorageService) {
      throw new Error('Secure storage service not available');
    }
    // チャンネル名に基づいて適切なメソッドを呼び出し
    switch (channel) {
      case 'secureStorage:setAPIKey': {
        const [keyName, apiKey] = args;
        const setResult = await secureStorageService.setAPIKey(keyName, apiKey);
        return { success: setResult } as T;
      }

      case 'secureStorage:getAPIKey': {
        const [getKeyName] = args;
        const apiKeyResult = await secureStorageService.getAPIKey(getKeyName);
        return { success: true, apiKey: apiKeyResult } as T;
      }

      case 'secureStorage:hasAPIKey': {
        const [hasKeyName] = args;
        const exists = await secureStorageService.hasAPIKey(hasKeyName);
        return { success: true, exists } as T;
      }

      case 'secureStorage:removeAPIKey': {
        const [removeKeyName] = args;
        const removeResult = await secureStorageService.removeAPIKey(removeKeyName);
        return { success: removeResult } as T;
      }

      case 'secureStorage:getAllAPIKeyNames': {
        const keyNames = await secureStorageService.getAllAPIKeyNames();
        return { success: true, keyNames } as T;
      }

      case 'secureStorage:clearAllAPIKeys': {
        const clearResult = await secureStorageService.clearAllAPIKeys();
        return { success: clearResult } as T;
      }

      case 'secureStorage:getStatus': {
        const status = await secureStorageService.getStorageStatus();
        return { success: true, status } as T;
      }

      case 'toolContext:getActiveChannelId': {
        // main.jsで設定されたグローバル関数を呼び出し
        const activeChannelId = (global as any).getCurrentActiveChannelId?.() || null;
        return { success: true, activeChannelId } as T;
      }

      default:
        console.error(`Unknown IPC channel: ${channel}`);
        return null;
    }
  } catch (error) {
    console.error(`Failed to invoke IPC '${channel}':`, error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return { success: false, error: errorMessage } as T;
  }
}

/**
 * セキュアストレージサービスのタイプ定義
 */
export interface SecureStorageResponse {
  success: boolean;
  error?: string;
}

export type SetAPIKeyResponse = SecureStorageResponse;

export interface GetAPIKeyResponse extends SecureStorageResponse {
  apiKey?: string | null;
}

export interface HasAPIKeyResponse extends SecureStorageResponse {
  exists?: boolean;
}

export interface GetAPIKeyNamesResponse extends SecureStorageResponse {
  keyNames?: string[];
}

export interface GetStorageStatusResponse extends SecureStorageResponse {
  status?: {
    isEncryptionAvailable: boolean;
    keyCount: number;
    keyNames: string[];
    storageFile: string | null;
    error?: string;
  };
}

export interface GetActiveChannelIdResponse extends SecureStorageResponse {
  activeChannelId?: string | null;
}

/**
 * セキュアストレージサービスのラッパー関数群
 */
export class ElectronSecureStorage {
  static async setAPIKey(keyName: string, apiKey: string): Promise<boolean> {
    const result = await invokeElectronIPC<SetAPIKeyResponse>('secureStorage:setAPIKey', keyName, apiKey);
    return result?.success ?? false;
  }

  static async getAPIKey(keyName: string): Promise<string | null> {
    const result = await invokeElectronIPC<GetAPIKeyResponse>('secureStorage:getAPIKey', keyName);
    return result?.apiKey ?? null;
  }

  static async hasAPIKey(keyName: string): Promise<boolean> {
    const result = await invokeElectronIPC<HasAPIKeyResponse>('secureStorage:hasAPIKey', keyName);
    return result?.exists ?? false;
  }

  static async removeAPIKey(keyName: string): Promise<boolean> {
    const result = await invokeElectronIPC<SecureStorageResponse>('secureStorage:removeAPIKey', keyName);
    return result?.success ?? false;
  }

  static async getAllAPIKeyNames(): Promise<string[]> {
    const result = await invokeElectronIPC<GetAPIKeyNamesResponse>('secureStorage:getAllAPIKeyNames');
    return result?.keyNames ?? [];
  }

  static async clearAllAPIKeys(): Promise<boolean> {
    const result = await invokeElectronIPC<SecureStorageResponse>('secureStorage:clearAllAPIKeys');
    return result?.success ?? false;
  }

  static async getStorageStatus() {
    const result = await invokeElectronIPC<GetStorageStatusResponse>('secureStorage:getStatus');
    return result?.status ?? null;
  }
}
