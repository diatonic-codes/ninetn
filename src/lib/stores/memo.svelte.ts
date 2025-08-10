import { browser } from '$app/environment';
import type { Memo } from '@prisma/client';
import { SvelteURLSearchParams } from 'svelte/reactivity';

/**
 * メモストア - Svelte 5 ルーン実装
 */
class MemoStore {
  // リアクティブな状態
  memos = $state<Memo[]>([]);
  selectedMemoId = $state<string | null>(null);
  loading = $state<boolean>(false);
  error = $state<string | null>(null);
  searchQuery = $state<string | null>(null);
  searchResults = $state<Memo[]>([]);
  isSearching = $state<boolean>(false);

  // 無限スクロール用の状態
  hasMore = $state<boolean>(true);
  currentPage = $state<number>(0);
  pageSize = $state<number>(50);
  loadingMore = $state<boolean>(false);

  memoCount = $derived.by(() => this.memos.length);

  // 選択されたメモオブジェクトを取得
  selectedMemo = $derived.by(() => {
    if (!this.selectedMemoId) return null;
    return this.memos.find((memo) => memo.id === this.selectedMemoId) || null;
  });

  /**
   * チャンネルのメモ一覧を読み込み
   * @param channelId チャンネルID
   */
  async loadMemosByChannel(channelId: string) {
    if (!browser) return;

    try {
      this.loading = true;
      this.error = null;

      // 無限スクロール用の状態をリセット
      this.currentPage = 0;
      this.hasMore = true;
      this.memos = [];

      // APIを通じてメモを取得（直接実装）
      const response = await fetch(`/api/memos?channelId=${channelId}&skip=0&take=${this.pageSize}&orderBy=createdAt&orderDirection=desc`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      const newMemos = data.memos;

      // 取得したメモ数がpageSizeより少ない場合、これ以上のメモがない
      if (newMemos.length < this.pageSize) {
        this.hasMore = false;
      }

      this.memos = newMemos;
      this.currentPage = 1; // 次回は1ページ目から
      this.loading = false;
    } catch (error) {
      console.error('メモの読み込みに失敗しました', error);
      this.loading = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
    }
  }

  /**
   * 追加のメモを読み込み（無限スクロール用）
   * @param channelId チャンネルID
   */
  async loadMoreMemos(channelId: string) {
    if (!browser || !this.hasMore || this.loadingMore) {
      return;
    }

    try {
      this.loadingMore = true;
      this.error = null;

      const skip = this.currentPage * this.pageSize;

      // APIを通じてメモを取得
      const response = await fetch(
        `/api/memos?channelId=${channelId}&skip=${skip}&take=${this.pageSize}&orderBy=createdAt&orderDirection=desc`,
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      const newMemos = data.memos;

      // 取得したメモ数がpageSizeより少ない場合、これ以上のメモがない
      if (newMemos.length < this.pageSize) {
        this.hasMore = false;
      }

      // 重複を避けて既存のメモに新しいメモを追加
      const existingMemoIds = new Set(this.memos.map((memo) => memo.id));
      const uniqueNewMemos = newMemos.filter((memo: Memo) => !existingMemoIds.has(memo.id));
      this.memos = [...this.memos, ...uniqueNewMemos];
      this.currentPage++;
      this.loadingMore = false;
    } catch (error) {
      console.error('追加メモの読み込みに失敗しました', error);
      this.loadingMore = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
    }
  }

  /**
   * 単一のメモを読み込み
   * @param memoId メモID
   */
  async loadMemo(memoId: string) {
    if (!browser) return null;

    try {
      this.loading = true;
      this.error = null;

      // fetchMemoを使用してメモを取得
      const memo = await this.fetchMemo(memoId);

      if (memo) {
        // 既存のメモがあれば更新、なければ追加
        if (this.memos.some((m) => m.id === memoId)) {
          this.memos = this.memos.map((m) => m.id === memoId ? memo : m);
        } else {
          this.memos = [...this.memos, memo];
        }

        this.selectedMemoId = memoId;
        this.loading = false;
        return memo;
      } else {
        throw new Error('メモが見つかりませんでした');
      }
    } catch (error) {
      console.error('メモの読み込みに失敗しました', error);
      this.loading = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return null;
    }
  }

  /**
   * 単一のメモを取得（選択状態を変更しない）
   * @param memoId メモID
   */
  async fetchMemo(memoId: string) {
    if (!browser) return null;

    try {
      // APIを通じてメモを取得
      const response = await fetch(`/api/memos/${memoId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      return data.memo || null;
    } catch (error) {
      console.error('メモの取得に失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return null;
    }
  }

  /**
   * メモを作成
   * @param memoData メモデータ
   */
  async createMemo(memoData: Omit<Memo, 'id' | 'createdAt' | 'updatedAt'>) {
    if (!browser) return null;

    try {
      this.loading = true;
      this.error = null;

      // APIを通じてメモを作成
      const response = await fetch('/api/memos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(memoData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      const newMemo = data.memo;

      // 新しいメモを先頭に追加
      this.memos = [newMemo, ...this.memos];

      // 新規作成したメモを選択状態に
      this.selectedMemoId = newMemo.id;
      this.loading = false;

      return newMemo;
    } catch (error) {
      console.error('メモの作成に失敗しました', error);
      this.loading = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return null;
    }
  }

  /**
   * メモを更新
   * @param id メモID
   * @param memoData 更新データ
   * @param skipDbWrite データベース書き込みをスキップするかどうか（ストリーミング更新時など）
   */
  async updateMemo(id: string, memoData: Partial<Omit<Memo, 'id' | 'createdAt' | 'updatedAt'>>, skipDbWrite = false) {
    if (!browser) return null;

    try {
      this.loading = true;
      this.error = null;

      let updatedMemo: Memo;

      if (skipDbWrite) {
        // ストリーミング更新中はDBへの書き込みをスキップし、UIだけ更新
        const existingMemo = this.memos.find((memo) => memo.id === id);
        if (!existingMemo) {
          throw new Error('メモが見つかりませんでした');
        }

        updatedMemo = {
          ...existingMemo,
          ...memoData,
          updatedAt: new Date(), // Dateオブジェクトとして設定
        };
      } else {
        // 通常の更新処理（APIを通じてDBに書き込む）
        const response = await fetch(`/api/memos/${id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(memoData),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || '不明なエラーが発生しました');
        }

        updatedMemo = data.memo;
      }

      // メモリスト内のメモを更新
      this.memos = this.memos.map((memo) => memo.id === id ? updatedMemo : memo);
      this.loading = false;

      return updatedMemo;
    } catch (error) {
      console.error('メモの更新に失敗しました', error);
      this.loading = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return null;
    }
  }

  /**
   * ReMemoを作成（元のメモを参照する新しいメモ）
   * @param originalId 元のメモID
   * @param content メモの内容
   * @param userId ユーザーID
   * @param channelId チャンネルID（省略時は元のメモと同じチャンネル）
   */
  async createReMemo(originalId: string, content: string, channelId?: string) {
    if (!browser) return null;

    try {
      this.loading = true;
      this.error = null;

      // APIを通じてReMemoを作成
      const response = await fetch('/api/memos/rememo', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          originalId,
          content,
          channelId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      const { newMemo, original } = data;

      // 新しいメモを追加し、元のメモを更新
      this.memos = [
        newMemo,
        ...this.memos.map((memo) => memo.id === originalId ? original : memo),
      ];

      this.selectedMemoId = newMemo.id;
      this.loading = false;

      return newMemo;
    } catch (error) {
      console.error('ReMemoの作成に失敗しました', error);
      this.loading = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return null;
    }
  }

  /**
   * メモを削除
   * @param id メモID
   */
  async deleteMemo(id: string) {
    if (!browser) return false;

    try {
      this.loading = true;
      this.error = null;

      // APIを通じてメモを削除
      const response = await fetch(`/api/memos/${id}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      // メモを配列から削除
      this.memos = this.memos.filter((memo) => memo.id !== id);

      // 選択中のメモが削除された場合は選択を解除
      if (this.selectedMemoId === id) {
        this.selectedMemoId = null;
      }

      this.loading = false;
      return true;
    } catch (error) {
      console.error('メモの削除に失敗しました', error);
      this.loading = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return false;
    }
  }

  /**
   * メモを選択
   * @param memoId メモID
   */
  selectMemo(memoId: string | null) {
    this.selectedMemoId = memoId;
  }

  /**
   * メモを検索
   * @param userId ユーザーID
   * @param query 検索クエリ
   * @param options 検索オプション
   */
  async searchMemos(
    userId: string,
    query: string,
    options?: {
      channelIds?: string[];
      types?: ('user' | 'assistant' | 'api')[];
      tagIds?: string[];
      startDate?: Date;
      endDate?: Date;
      includeHidden?: boolean;
    },
  ) {
    if (!browser || !query.trim()) return [];

    try {
      this.isSearching = true;
      this.searchQuery = query;
      this.error = null;

      // 検索URLパラメータを構築
      const params = new SvelteURLSearchParams();
      params.append('userId', userId);
      params.append('query', query);

      // 追加の検索オプションを設定
      if (options?.channelIds?.length) {
        options.channelIds.forEach((id) => params.append('channelIds', id));
      }

      if (options?.types?.length) {
        options.types.forEach((type) => params.append('types', type));
      }

      if (options?.tagIds?.length) {
        options.tagIds.forEach((id) => params.append('tagIds', id));
      }

      if (options?.startDate) {
        params.append('startDate', options.startDate.toISOString());
      }

      if (options?.endDate) {
        params.append('endDate', options.endDate.toISOString());
      }

      if (options?.includeHidden) {
        params.append('includeHidden', 'true');
      }

      // APIを通じてメモを検索
      const response = await fetch(`/api/memos/search?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      this.searchResults = data.memos;
      this.isSearching = false;

      return data.memos;
    } catch (error) {
      console.error('メモの検索に失敗しました', error);
      this.searchResults = [];
      this.isSearching = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return [];
    }
  }

  /**
   * 検索状態をクリア
   */
  clearSearch() {
    this.searchQuery = null;
    this.searchResults = [];
    this.isSearching = false;
  }

  /**
   * エラー状態をクリア
   */
  clearError() {
    this.error = null;
  }

  /**
   * メモのアタッチメント一覧を取得
   * @param memoId メモID
   * @returns アタッチメント一覧
   */
  async loadMemoAttachments(memoId: string) {
    if (!browser) return [];

    try {
      const response = await fetch(`/api/memos/${memoId}/attachments`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'アタッチメント取得に失敗しました');
      }

      return data.attachments || [];
    } catch (error) {
      console.error('アタッチメント取得エラー:', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return [];
    }
  }

  /**
   * メモの関連メモ（派生ReMemo）を取得
   * @param memoId メモID
   * @returns 関連メモ一覧
   */
  async loadRelatedMemos(memoId: string) {
    if (!browser) return [];

    try {
      const response = await fetch(`/api/memos/${memoId}/related`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '関連メモ取得に失敗しました');
      }

      return data.memos || [];
    } catch (error) {
      console.error('関連メモ取得エラー:', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return [];
    }
  }

  /**
   * メモのチャンネルを移動
   * @param memoId メモID
   * @param targetChannelId 移動先チャンネルID
   */
  async moveMemoToChannel(memoId: string, targetChannelId: string) {
    if (!browser) return false;

    try {
      // 既存のupdateMemoメソッドを使用してチャンネルを更新
      const updatedMemo = await this.updateMemo(memoId, { channelId: targetChannelId });

      return updatedMemo !== null;
    } catch (error) {
      console.error('メモのチャンネル移動に失敗しました', error);
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return false;
    }
  }

  /**
   * 特定のメモIDが現在のメモリストに存在するかチェック
   * @param memoId メモID
   * @returns メモが存在する場合は true
   */
  hasMemo(memoId: string): boolean {
    return this.memos.some((memo) => memo.id === memoId);
  }

  /**
   * 対象メモが見つかるまで段階的に読み込み
   * @param channelId チャンネルID
   * @param targetMemoId 検索対象のメモID
   * @param maxAttempts 最大試行回数（デフォルト: 20）
   * @returns メモが見つかった場合は true
   */
  async loadUntilMemoFound(channelId: string, targetMemoId: string, maxAttempts: number = 20): Promise<boolean> {
    if (!browser) return false;

    let attempts = 0;

    while (attempts < maxAttempts && this.hasMore) {
      if (this.hasMemo(targetMemoId)) {
        return true;
      }

      await this.loadMoreMemos(channelId);
      attempts++;
    }

    return this.hasMemo(targetMemoId);
  }

  /**
   * ストアをリセット
   */
  reset() {
    this.memos = [];
    this.selectedMemoId = null;
    this.loading = false;
    this.error = null;
    this.searchQuery = null;
    this.searchResults = [];
    this.isSearching = false;
    // 無限スクロール用の状態もリセット
    this.hasMore = true;
    this.currentPage = 0;
    this.loadingMore = false;
  }
}

// シングルトンとしてエクスポート
export const memoStore = new MemoStore();
