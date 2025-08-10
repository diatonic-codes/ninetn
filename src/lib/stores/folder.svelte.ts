import { browser } from '$app/environment';
import type { Folder } from '@prisma/client';

/**
 * フォルダストア - Svelte 5 ルーン実装
 */
class FolderStore {
  // リアクティブな状態
  folders = $state<Folder[]>([]);
  expandedFolderIds = $state<string[]>([]);
  loading = $state<boolean>(false);
  error = $state<string | null>(null);

  /**
   * フォルダ一覧を読み込み
   * @param userId ユーザーID
   */
  async loadFolders(userId: string) {
    if (!browser) return;

    try {
      this.loading = true;
      this.error = null;

      // APIからフォルダ階層を取得
      const response = await fetch(`/api/folders?userId=${userId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      this.folders = data.folders;
      this.loading = false;
    } catch (error) {
      console.error('フォルダの読み込みに失敗しました', error);
      this.loading = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
    }
  }

  /**
   * ルートフォルダを読み込み
   */
  async loadRootFolders() {
    if (!browser) return;

    try {
      this.loading = true;
      this.error = null;

      // APIからルートフォルダを取得
      const response = await fetch('/api/folders/root');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      this.folders = data.folders;
      this.loading = false;
    } catch (error) {
      console.error('ルートフォルダの読み込みに失敗しました', error);
      this.loading = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
    }
  }

  // /**
  //  * サブフォルダを読み込み
  //  * @param parentId 親フォルダID
  //  */
  // async loadSubFolders(parentId: string) {
  //   if (!browser) return [];

  //   try {
  //     this.loading = true;
  //     this.error = null;

  //     // APIからサブフォルダを取得
  //     const response = await fetch(`/api/folders/${parentId}/subfolders`);
  //     const data = await response.json();

  //     if (!response.ok) {
  //       throw new Error(data.error || '不明なエラーが発生しました');
  //     }

  //     const subFolders = data.folders;

  //     // 親フォルダを維持しながらサブフォルダを追加
  //     this.folders = [
  //       ...this.folders.filter(f => f.parentId !== parentId),
  //       ...subFolders
  //     ];
  //     this.loading = false;

  //     return subFolders;
  //   } catch (error) {
  //     console.error('サブフォルダの読み込みに失敗しました', error);
  //     this.loading = false;
  //     this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
  //     return [];
  //   }
  // }

  /**
   * 特定の親フォルダに属するサブフォルダを取得
   * @param parentId 親フォルダID
   * @returns サブフォルダの配列
   */
  getSubFolders(parentId: string): Folder[] {
    return this.folders.filter((folder) => folder.parentId === parentId);
  }

  /**
   * フォルダを作成
   * @param folderData フォルダデータ
   */
  async createFolder(folderData: Omit<Folder, 'id' | 'createdAt' | 'updatedAt'>) {
    if (!browser) return null;

    try {
      this.loading = true;
      this.error = null;

      // APIを使ってフォルダを作成
      const response = await fetch('/api/folders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(folderData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      // ストアを更新
      this.folders = [...this.folders, data.folder];
      this.loading = false;

      return data.folder;
    } catch (error) {
      console.error('フォルダの作成に失敗しました', error);
      this.loading = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return null;
    }
  }

  /**
   * フォルダを更新
   * @param id フォルダID
   * @param folderData 更新データ
   */
  async updateFolder(id: string, folderData: Partial<Omit<Folder, 'id' | 'createdAt' | 'updatedAt'>>) {
    if (!browser) return null;

    try {
      this.loading = true;
      this.error = null;

      // APIを使ってフォルダを更新
      const response = await fetch(`/api/folders/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(folderData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      // ストアを更新
      this.folders = this.folders.map((folder) => folder.id === id ? data.folder : folder);
      this.loading = false;

      return data.folder;
    } catch (error) {
      console.error('フォルダの更新に失敗しました', error);
      this.loading = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return null;
    }
  }

  /**
   * フォルダを削除
   * @param id フォルダID
   */
  async deleteFolder(id: string) {
    if (!browser) return false;

    try {
      this.loading = true;
      this.error = null;

      // APIを使ってフォルダを削除
      const response = await fetch(`/api/folders/${id}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '不明なエラーが発生しました');
      }

      // ストアを更新
      this.folders = this.folders.filter((folder) => folder.id !== id);

      // 展開状態からも削除
      this.expandedFolderIds = this.expandedFolderIds.filter((folderId) => folderId !== id);

      this.loading = false;
      return true;
    } catch (error) {
      console.error('フォルダの削除に失敗しました', error);
      this.loading = false;
      this.error = error instanceof Error ? error.message : '不明なエラーが発生しました';
      return false;
    }
  }

  /**
   * フォルダの展開状態を切り替え
   * @param folderId フォルダID
   * @param isExpanded 展開状態
   */
  toggleFolderExpanded(folderId: string, isExpanded?: boolean) {
    const currentlyExpanded = this.expandedFolderIds.includes(folderId);
    const newExpanded = isExpanded !== undefined ? isExpanded : !currentlyExpanded;

    if (newExpanded) {
      this.expandedFolderIds = [...this.expandedFolderIds, folderId];
    } else {
      this.expandedFolderIds = this.expandedFolderIds.filter((id) => id !== folderId);
    }

    // ローカルストレージに状態を保存
    if (browser) {
      localStorage.setItem('ninetn-expanded-folders', JSON.stringify(this.expandedFolderIds));
    }
  }

  /**
   * 展開状態を復元
   */
  restoreExpandedState() {
    if (!browser) return;

    try {
      const storedState = localStorage.getItem('ninetn-expanded-folders');
      if (storedState) {
        const expandedIds = JSON.parse(storedState);
        if (Array.isArray(expandedIds)) {
          this.expandedFolderIds = expandedIds;
        }
      }
    } catch (error) {
      console.error('フォルダ展開状態の復元に失敗しました', error);
    }
  }

  /**
   * フォルダを移動（親フォルダの変更）
   * @param folderId フォルダID
   * @param parentId 親フォルダID (null の場合はルートに移動)
   */
  async moveFolder(folderId: string, parentId: string | null) {
    return this.updateFolder(folderId, { parentId });
  }

  /**
   * 名前順でソートされたフォルダを取得
   * @param parentId 親フォルダID
   */
  getFoldersSorted(parentId: string | null = null): Folder[] {
    return this.folders
      .filter((f) => f.parentId === parentId)
      .sort((a, b) => a.name.localeCompare(b.name));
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
    this.folders = [];
    this.expandedFolderIds = [];
    this.loading = false;
    this.error = null;
  }
}

// シングルトンとしてエクスポート
export const folderStore = new FolderStore();
