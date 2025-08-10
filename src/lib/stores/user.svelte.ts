import { browser } from '$app/environment';
import type { User } from '@prisma/client';

/**
 * ユーザーストア - Svelte 5 ルーン実装
 */
class UserStore {
  // リアクティブな状態
  currentUser = $state<User | null>(null);
  loading = $state<boolean>(false);
  error = $state<string | null>(null);

  /**
   * 現在のユーザーを読み込む
   */
  async loadCurrentUser() {
    if (!browser) return null;

    try {
      this.loading = true;
      this.error = null;

      const response = await fetch('/api/user/current');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || '不明なエラーが発生しました');
      }

      this.currentUser = data;
      return this.currentUser;
    } catch (error) {
      console.error('ユーザー情報の読み込みに失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return null;
    } finally {
      this.loading = false;
    }
  }

  /**
   * ユーザー名を更新
   */
  async updateUserName(name: string): Promise<boolean> {
    if (!browser) return false;

    try {
      this.loading = true;
      this.error = null;

      const response = await fetch('/api/user/name', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'ユーザー名の更新に失敗しました');
      }

      this.currentUser = data;
      return true;
    } catch (error) {
      console.error('ユーザー名の更新に失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return false;
    } finally {
      this.loading = false;
    }
  }

  /**
   * ユーザーストアのリセット
   */
  reset() {
    this.currentUser = null;
    this.loading = false;
    this.error = null;
  }
}

// シングルトンとしてエクスポート
export const userStore = new UserStore();
