import { browser } from '$app/environment';

type Theme = 'light' | 'dark';

// ローカルストレージからテーマ設定を取得する関数
const getStoredTheme = (): Theme => {
  if (!browser) return 'light';

  const stored = localStorage.getItem('ninetn-theme');
  if (stored === 'light' || stored === 'dark') {
    return stored;
  }

  // システム設定に従う（プリファレンス）
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return prefersDark ? 'dark' : 'light';
};

// テーマ設定を保存する関数
const saveTheme = (theme: Theme) => {
  if (browser) {
    localStorage.setItem('ninetn-theme', theme);
  }
};

/**
 * テーマストア - Svelte 5 ルーン実装
 */
class ThemeStore {
  currentTheme = $state<Theme>(browser ? getStoredTheme() : 'light');

  // 現在のテーマを取得するゲッター
  get theme(): Theme {
    return this.currentTheme;
  }

  // テーマの設定
  setTheme(theme: Theme) {
    this.currentTheme = theme;
    saveTheme(theme);
    if (browser) {
      document.documentElement.classList.remove('light', 'dark');
      document.documentElement.classList.add(theme);
    }
  }

  // テーマの切り替え
  toggle() {
    const newTheme = this.currentTheme === 'light' ? 'dark' : 'light';
    this.setTheme(newTheme);
  }

  // 初期化（アプリ起動時に呼び出す）
  initialize() {
    if (browser) {
      const theme = getStoredTheme();
      this.currentTheme = theme;
      document.documentElement.classList.add(theme);
    }
  }
}

// シングルトンとしてエクスポート
export const theme = new ThemeStore();
