import { browser } from '$app/environment';

/**
 * ユーザー設定の型定義
 */
export interface UserSettings {
  // 表示設定
  appearance: {
    /** システムテーマに従うか、明示的にライト/ダークモードを選択するか */
    theme: 'light' | 'dark' | 'system';
    /** アプリ全体のフォントサイズ設定 */
    fontSize: 'small' | 'medium' | 'large';
    /** ナビゲーションサイドバーの幅（ピクセル） */
    navigationSidebarWidth: number;
    /** サブサイドバーの幅（ピクセル） */
    subSidebarWidth: number;
    /** サブサイドバーの表示状態 */
    subSidebarVisible: boolean;
    /** サブサイドバーのアクティブタブ */
    subSidebarActiveTab: 'info' | 'assistant';
  };

  // 現在選択中のモデル設定
  model: {
    /** 現在選択されているモデルのID（Ninetnデータベース内のModelsテーブルのID） */
    currentModelId: string;
  };

  // システム設定
  system: {
    /** 開発者モードの有効/無効（詳細ログ、開発者ツール等） */
    developerMode: boolean;
  };
}

/**
 * デフォルトの設定値
 */
const defaultSettings: UserSettings = {
  appearance: {
    theme: 'system',
    fontSize: 'medium',
    navigationSidebarWidth: 240,
    subSidebarWidth: 320,
    subSidebarVisible: true,
    subSidebarActiveTab: 'assistant',
  },
  model: {
    currentModelId: 'model_1', // デフォルトモデル（データベース内のModelsテーブルのID）
  },
  system: {
    developerMode: false,
  },
};

/**
 * ローカルストレージからユーザー設定を取得する関数
 */
const getStoredSettings = (): UserSettings => {
  if (!browser) return { ...defaultSettings };

  const storedSettings = localStorage.getItem('ninetn-settings');
  if (!storedSettings) return { ...defaultSettings };

  try {
    // 保存されている設定とデフォルト設定をマージして返す
    // これにより、アプリケーション更新で新しい設定が追加された場合でも適切に処理できる
    const parsedSettings = JSON.parse(storedSettings);
    return {
      appearance: { ...defaultSettings.appearance, ...parsedSettings.appearance },
      model: { ...defaultSettings.model, ...parsedSettings.model },
      system: { ...defaultSettings.system, ...parsedSettings.system },
    };
  } catch (error) {
    console.error('設定の解析に失敗しました', error);
    return { ...defaultSettings };
  }
};

/**
 * ユーザー設定を保存する関数
 */
const saveSettings = (settings: UserSettings) => {
  if (browser) {
    localStorage.setItem('ninetn-settings', JSON.stringify(settings));
  }
};

/**
 * 設定ストア - Svelte 5 ルーン実装
 */
class SettingsStore {
  // リアクティブな状態
  settings = $state<UserSettings>(browser ? getStoredSettings() : { ...defaultSettings });

  /**
   * 設定値を更新
   * @param path 設定パス（例: 'appearance.theme'）
   * @param value 新しい値
   */
  updateSetting<T>(path: string, value: T) {
    const pathParts = path.split('.');
    if (pathParts.length !== 2) {
      console.error(`無効な設定パス: ${path}`);
      return;
    }

    const [category, key] = pathParts;
    const categoryKey = category as keyof UserSettings;

    // 既存の設定をディープコピー
    const updatedSettings = {
      ...this.settings,
      [categoryKey]: {
        ...this.settings[categoryKey],
        [key]: value,
      },
    };

    // 状態を更新
    this.settings = updatedSettings;

    // 設定を保存
    saveSettings(this.settings);
  }

  /**
   * カテゴリー全体の設定を更新
   * @param category カテゴリー名
   * @param values 新しい値のオブジェクト
   */
  updateCategory<T extends keyof UserSettings>(category: T, values: Partial<UserSettings[T]>) {
    // 既存の設定をディープコピー
    const updatedSettings = {
      ...this.settings,
      [category]: {
        ...this.settings[category],
        ...values,
      },
    };

    // 状態を更新
    this.settings = updatedSettings;

    // 設定を保存
    saveSettings(this.settings);
  }

  /**
   * 現在選択中のモデルIDを変更
   * @param modelId 選択するモデルのID（Ninetnデータベース内のModelsテーブルのID）
   */
  setCurrentModel(modelId: string) {
    this.updateCategory('model', { currentModelId: modelId });
  }

  /**
   * 設定をリセット
   */
  resetSettings() {
    this.settings = { ...defaultSettings };
    saveSettings(this.settings);
  }

  /**
   * 設定を取得
   */
  getSettings() {
    return { ...this.settings };
  }

  /**
   * 設定をローカルストレージから読み込み直す
   */
  reloadSettings() {
    const reloadedSettings = getStoredSettings();
    this.settings = reloadedSettings;
    return reloadedSettings;
  }

  /**
   * 特定の設定にアクセスするためのヘルパーメソッド
   * @param category 設定カテゴリ
   * @param key 設定キー
   */
  getSetting<T extends keyof UserSettings, K extends keyof UserSettings[T]>(
    category: T,
    key: K,
  ): UserSettings[T][K] {
    return this.settings[category][key];
  }
}

// シングルトンとしてエクスポート
export const settingsStore = new SettingsStore();
