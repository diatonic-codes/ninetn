import { browser } from '$app/environment';

/**
 * メモ入力状態管理ストア
 * MemoInputの入力中内容をチャンネルごとに一時保存・復元する
 */
class MemoInputStateStore {
  private readonly STORAGE_KEY = 'ninetn-memo-input-state';
  private inputStates = $state<Record<string, string>>({});

  constructor() {
    // 初期化時にlocalStorageから復元
    this.loadInputStates();
  }

  /**
   * localStorageから入力状態を読み込み
   */
  private loadInputStates() {
    if (!browser) return;

    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        this.inputStates = JSON.parse(stored);
      }
    } catch (error) {
      console.warn('入力状態の読み込みに失敗しました:', error);
      this.inputStates = {};
    }
  }

  /**
   * localStorageに入力状態を保存
   */
  private saveInputStates() {
    if (!browser) return;

    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.inputStates));
    } catch (error) {
      console.warn('入力状態の保存に失敗しました:', error);
    }
  }

  /**
   * 指定したチャンネルの入力内容を取得
   * @param channelId チャンネルID
   * @returns 入力内容（存在しない場合は空文字）
   */
  getInputContent(channelId: string): string {
    return this.inputStates[channelId] || '';
  }

  /**
   * 指定したチャンネルの入力内容を設定
   * @param channelId チャンネルID
   * @param content 入力内容
   */
  setInputContent(channelId: string, content: string) {
    // 空文字の場合は入力状態を削除
    if (!content.trim()) {
      delete this.inputStates[channelId];
    } else {
      this.inputStates[channelId] = content;
    }
    this.saveInputStates();
  }

  /**
   * 指定したチャンネルの入力状態を削除
   * @param channelId チャンネルID
   */
  clearInputContent(channelId: string) {
    delete this.inputStates[channelId];
    this.saveInputStates();
  }

  /**
   * 全ての入力状態を削除
   */
  clearAllInputStates() {
    this.inputStates = {};
    this.saveInputStates();
  }

  /**
   * 指定したチャンネルに入力内容が存在するかチェック
   * @param channelId チャンネルID
   * @returns 入力内容が存在する場合true
   */
  hasInputContent(channelId: string): boolean {
    return Boolean(this.inputStates[channelId]?.trim());
  }

  /**
   * 全ての入力状態を取得（デバッグ用）
   */
  getAllInputStates(): Record<string, string> {
    return { ...this.inputStates };
  }
}

// シングルトンとしてエクスポート
export const memoInputStateStore = new MemoInputStateStore();
