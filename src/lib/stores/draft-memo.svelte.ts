import type { DraftMemo } from '@prisma/client';
import { SvelteSet } from 'svelte/reactivity';

/**
 * ドラフトメモの承認状態
 */
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

/**
 * ドラフトメモストア
 */
class DraftMemoStore {
  // 基本状態
  draftMemos = $state<DraftMemo[]>([]);
  isLoading = $state<boolean>(false);
  error = $state<string | null>(null);

  // ポーリング状態
  private pollingInterval: NodeJS.Timeout | null = null;
  private readonly POLLING_INTERVAL_MS = 10000; // 10秒間隔

  // フィルタリング状態
  filterChannelId = $state<string | null>(null);
  filterStatus = $state<ApprovalStatus | 'all'>('all');

  // 編集中状態管理
  private editingDraftIds = $state<Set<string>>(new Set());

  // 派生状態
  filteredDraftMemos = $derived(() => {
    let filtered = this.draftMemos;

    // チャンネルフィルタ
    if (this.filterChannelId) {
      filtered = filtered.filter((draft) => draft.channelId === this.filterChannelId);
    }

    // ステータスフィルタ
    if (this.filterStatus !== 'all') {
      filtered = filtered.filter((draft) => draft.approvalStatus === this.filterStatus);
    }

    // 作成日時の降順でソート
    return filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  });

  pendingDraftMemos = $derived.by(() => this.draftMemos.filter((draft) => draft.approvalStatus === 'pending'));

  hasPendingDrafts = $derived(() => this.pendingDraftMemos.length > 0);

  /**
   * チャンネルIDがドラフトメモを持つかの判定用マップ
   */
  channelHasDrafts = $derived(() => {
    const channelIds = new SvelteSet<string>();
    this.pendingDraftMemos.forEach((draft) => {
      if (draft.channelId) {
        channelIds.add(draft.channelId);
      }
    });
    return channelIds;
  });

  /**
   * 指定されたチャンネルIDがドラフトメモを持つかを判定
   */
  hasChannelDrafts(channelId: string): boolean {
    return this.channelHasDrafts().has(channelId);
  }

  /**
   * 指定されたフォルダID内のチャンネルのいずれかがドラフトメモを持つかを判定
   * channelStoreに依存するため、呼び出し時に動的に判定
   */
  hasFolderDrafts(folderId: string, getChannelsByFolderId: (folderId: string) => any[]): boolean {
    const folderChannels = getChannelsByFolderId(folderId);
    return folderChannels.some((channel) => this.hasChannelDrafts(channel.id));
  }

  /**
   * 初期化
   */
  async initialize(): Promise<void> {
    await this.loadDraftMemos();
    this.startPolling();
  }

  /**
   * 終了処理
   */
  destroy(): void {
    this.stopPolling();
  }

  /**
   * ポーリング開始
   */
  private startPolling(): void {
    if (this.pollingInterval) return;

    this.pollingInterval = setInterval(() => {
      this.loadDraftMemos();
    }, this.POLLING_INTERVAL_MS);
  }

  /**
   * ポーリング停止
   */
  private stopPolling(): void {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
  }

  /**
   * 全ドラフトメモを読み込み
   * 編集中のドラフトメモは更新しない
   */
  async loadDraftMemos(): Promise<void> {
    try {
      // 初回読み込み時のみローディング状態を表示
      if (this.draftMemos.length === 0) {
        this.isLoading = true;
      }
      this.error = null;

      const response = await fetch('/api/draft-memos?approvalStatus=pending');
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const serverDrafts: DraftMemo[] = await response.json();
      const serverDraftIds = new Set(serverDrafts.map((draft) => draft.id));

      // 現在のドラフトメモを処理
      const updatedDraftMemos: DraftMemo[] = [];

      // 新しいドラフトメモを追加
      const existingIds = new Set(this.draftMemos.map((draft) => draft.id));
      for (const serverDraft of serverDrafts) {
        if (!existingIds.has(serverDraft.id)) {
          updatedDraftMemos.push(serverDraft);
        }
      }

      // 既存のドラフトメモをチェック
      for (const existingDraft of this.draftMemos) {
        if (this.editingDraftIds.has(existingDraft.id)) {
          // 編集中の場合、既存のデータを保持（サーバーにまだ存在する場合のみ）
          if (serverDraftIds.has(existingDraft.id)) {
            updatedDraftMemos.push(existingDraft);
          }
        } else if (serverDraftIds.has(existingDraft.id)) {
          // 編集中でない場合、サーバーのデータで更新
          const serverDraft = serverDrafts.find((draft) => draft.id === existingDraft.id)!;
          updatedDraftMemos.push(serverDraft);
        }
        // サーバーに存在しないドラフトメモは自動的に除外される
      }

      this.draftMemos = updatedDraftMemos;
    } catch (e) {
      this.error = e instanceof Error ? e.message : '予期しないエラーが発生しました';
      console.error('ドラフトメモ読み込みエラー:', e);
    } finally {
      this.isLoading = false;
    }
  }

  /**
   * ドラフトメモを承認してメモに変換
   */
  async approveDraftMemo(draftId: string, editedContent?: string): Promise<boolean> {
    try {
      this.error = null;

      const response = await fetch(`/api/draft-memos/${draftId}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: editedContent,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      // ローカル状態から削除（承認されたドラフトは通常のメモになるため）
      this.draftMemos = this.draftMemos.filter((draft) => draft.id !== draftId);

      return true;
    } catch (e) {
      this.error = e instanceof Error ? e.message : '予期しないエラーが発生しました';
      console.error('ドラフトメモ承認エラー:', e);
      return false;
    }
  }

  /**
   * ドラフトメモを拒否
   */
  async rejectDraftMemo(draftId: string): Promise<boolean> {
    try {
      this.error = null;

      const response = await fetch(`/api/draft-memos/${draftId}/reject`, {
        method: 'POST',
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      // ローカル状態でステータスを更新
      this.draftMemos = this.draftMemos.map((draft) =>
        draft.id === draftId
          ? { ...draft, approvalStatus: 'rejected' as ApprovalStatus }
          : draft
      );

      return true;
    } catch (e) {
      this.error = e instanceof Error ? e.message : '予期しないエラーが発生しました';
      console.error('ドラフトメモ拒否エラー:', e);
      return false;
    }
  }

  /**
   * 特定のドラフトメモを取得
   */
  getDraftMemoById(draftId: string): DraftMemo | undefined {
    return this.draftMemos.find((draft) => draft.id === draftId);
  }

  /**
   * 特定のチャンネルのドラフトメモを取得
   */
  getDraftMemosByChannel(channelId: string): DraftMemo[] {
    return this.draftMemos.filter((draft) => draft.channelId === channelId);
  }

  /**
   * フィルタを設定
   */
  setChannelFilter(channelId: string | null): void {
    this.filterChannelId = channelId;
  }

  setStatusFilter(status: ApprovalStatus | 'all'): void {
    this.filterStatus = status;
  }

  /**
   * エラーをクリア
   */
  clearError(): void {
    this.error = null;
  }

  /**
   * 全てのフィルタをリセット
   */
  resetFilters(): void {
    this.filterChannelId = null;
    this.filterStatus = 'all';
  }

  /**
   * 手動でリフレッシュ
   */
  async refresh(): Promise<void> {
    await this.loadDraftMemos();
  }

  /**
   * ドラフトメモの編集開始
   */
  setEditing(draftId: string): void {
    this.editingDraftIds.add(draftId);
  }

  /**
   * ドラフトメモの編集終了
   */
  setNotEditing(draftId: string): void {
    this.editingDraftIds.delete(draftId);
  }

  /**
   * ドラフトメモが編集中かどうかを判定
   */
  isEditing(draftId: string): boolean {
    return this.editingDraftIds.has(draftId);
  }

  /**
   * 編集中のドラフトメモIDを取得
   */
  getEditingDraftIds(): string[] {
    return Array.from(this.editingDraftIds);
  }
}

// シングルトンインスタンス
export const draftMemoStore = new DraftMemoStore();
