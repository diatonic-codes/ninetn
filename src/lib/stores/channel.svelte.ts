import { browser } from '$app/environment';
import type { Channel } from '@prisma/client';
import { SvelteMap } from 'svelte/reactivity';

/**
 * チャンネルストア - Svelte 5 ルーン実装
 */
class ChannelStore {
  // リアクティブな状態
  channels = $state<Channel[]>([]);
  activeChannelId = $state<string | null>(null);
  loading = $state<boolean>(false);
  error = $state<string | null>(null);

  /**
   * チャンネル一覧を読み込み
   * @param userId ユーザーID
   * @param includeArchived アーカイブされたチャンネルを含むかどうか
   */
  async loadChannels(userId: string, includeArchived: boolean = false) {
    if (!browser) return;

    try {
      this.loading = true;
      this.error = null;

      // APIからチャンネルを取得
      const response = await fetch(`/api/channels?userId=${userId}&includeArchived=${includeArchived}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      this.channels = data.channels;
      this.loading = false;
    } catch (error) {
      console.error('チャンネルの読み込みに失敗しました', error);
      this.loading = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
    }
  }

  /**
   * チャンネルを作成
   * @param channelData チャンネルデータ
   */
  async createChannel(channelData: Omit<Channel, 'id' | 'createdAt' | 'updatedAt'>) {
    if (!browser) return null;

    try {
      this.loading = true;
      this.error = null;

      // APIを使ってチャンネルを作成
      const response = await fetch('/api/channels', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(channelData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      // ストアを更新
      this.channels = [...this.channels, data.channel];
      this.loading = false;

      return data.channel;
    } catch (error) {
      console.error('チャンネルの作成に失敗しました', error);
      this.loading = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return null;
    }
  }

  /**
   * チャンネルを更新
   * @param id チャンネルID
   * @param channelData 更新データ
   */
  async updateChannel(id: string, channelData: Partial<Omit<Channel, 'id' | 'createdAt' | 'updatedAt'>>) {
    if (!browser) return null;

    try {
      this.loading = true;
      this.error = null;

      // APIを使ってチャンネルを更新
      const response = await fetch(`/api/channels/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(channelData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      // ストアを更新
      this.channels = this.channels.map((channel) => channel.id === id ? data.channel : channel);
      this.loading = false;

      return data.channel;
    } catch (error) {
      console.error('チャンネルの更新に失敗しました', error);
      this.loading = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return null;
    }
  }

  /**
   * チャンネルを削除
   * @param id チャンネルID
   */
  async deleteChannel(id: string) {
    if (!browser) return false;

    try {
      this.loading = true;
      this.error = null;

      // APIを使ってチャンネルを削除
      const response = await fetch(`/api/channels/${id}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      // ストアを更新
      this.channels = this.channels.filter((channel) => channel.id !== id);

      // アクティブチャンネルが削除された場合は null にする
      if (this.activeChannelId === id) {
        this.activeChannelId = null;
      }

      this.loading = false;
      return true;
    } catch (error) {
      console.error('チャンネルの削除に失敗しました', error);
      this.loading = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return false;
    }
  }

  /**
   * アクティブチャンネルを設定
   * @param channelId チャンネルID
   */
  setActiveChannel(channelId: string | null) {
    this.activeChannelId = channelId;

    // ローカルストレージに保存
    if (browser && channelId) {
      localStorage.setItem('ninetn-active-channel', channelId);
    }

    // Electron環境の場合はIPCでメインプロセスに送信
    if (browser && window.electronAPI?.toolContext) {
      window.electronAPI.toolContext.setActiveChannelId(channelId)
        .catch((error: any) => {
          console.warn('Failed to send activeChannelId to main process:', error);
        });
    }
  }

  /**
   * 保存されたアクティブチャンネルを復元
   */
  restoreActiveChannel() {
    if (!browser) return;

    const activeChannelId = localStorage.getItem('ninetn-active-channel');
    if (activeChannelId) {
      this.activeChannelId = activeChannelId;

      // Electron環境の場合は復元したactiveChannelIdもメインプロセスに送信
      if (window.electronAPI?.toolContext) {
        window.electronAPI.toolContext.setActiveChannelId(activeChannelId)
          .catch((error: any) => {
            console.warn('Failed to send restored activeChannelId to main process:', error);
          });
      }
    }
  }

  /**
   * チャンネルのピン留め状態を切り替え
   * @param channelId チャンネルID
   * @param isPinned ピン留め状態
   */
  async togglePinned(channelId: string, isPinned: boolean) {
    return await this.updateChannel(channelId, { isPinned });
  }

  /**
   * チャンネルをフォルダに移動
   * @param channelId チャンネルID
   * @param folderId フォルダID (null の場合はルートに移動)
   */
  async moveChannelToFolder(channelId: string, folderId: string | null) {
    return this.updateChannel(channelId, { folderId });
  }

  /**
   * フォルダ内のチャンネル一覧を取得
   * @param folderId フォルダID (nullの場合はルートフォルダのチャンネルを取得)
   * @returns フォルダ内のチャンネル配列
   */
  getChannelsByFolderId(folderId: string | null): Channel[] {
    return this.channels.filter((channel) => channel.folderId === folderId)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * ピン留めチャンネルを取得
   * @returns ピン留めされたチャンネル配列
   */
  getPinnedChannels(): Channel[] {
    return this.channels
      .filter((channel) => channel.isPinned && !channel.isArchived)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * 特定のフォルダ内のチャンネル一覧を読み込み
   * @param folderId フォルダID
   * @param userId ユーザーID
   */
  async loadChannelsByFolderId(folderId: string | null, userId: string) {
    if (!browser) return [];

    if (!userId) {
      throw new Error('User ID is required');
    }

    try {
      this.loading = true;
      this.error = null;

      // クエリパラメータを構築（null の場合はルートレベルのチャンネルを取得）
      const folderParam = folderId === null ? 'rootOnly=true' : `folderId=${folderId}`;
      const response = await fetch(`/api/channels?${folderParam}&userId=${userId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      // 既存のチャンネル情報を更新
      if (data.channels && Array.isArray(data.channels)) {
        // フォルダに属する新しいチャンネル情報でストアを更新
        const channelMap = new SvelteMap(this.channels.map((c) => [c.id, c]));

        data.channels.forEach((newChannel: Channel) => {
          channelMap.set(newChannel.id, newChannel);
        });

        this.channels = Array.from(channelMap.values());
      }

      this.loading = false;
      return data.channels;
    } catch (error) {
      console.error('フォルダ内チャンネルの読み込みに失敗しました', error);
      this.loading = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return [];
    }
  }

  /**
   * エラー状態をクリア
   */
  clearError() {
    this.error = null;
  }

  /**
   * ストアをリセット
   */
  reset() {
    this.channels = [];
    this.activeChannelId = null;
    this.loading = false;
    this.error = null;
  }
}

// シングルトンとしてエクスポート
export const channelStore = new ChannelStore();
