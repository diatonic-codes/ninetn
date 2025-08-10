import type { Folder, Channel, Memo } from '@prisma/client';
import { folderStore } from './folder.svelte';
import { channelStore } from './channel.svelte';
import { memoStore } from './memo.svelte';

export type DragItemType = 'folder' | 'channel' | 'memo';

export interface DraggedItem {
  type: DragItemType;
  item: Folder | Channel | Memo;
}

/**
 * ドラッグアンドドロップストア - Svelte 5 ルーン実装
 */
class DragDropStore {
  // リアクティブな状態
  draggedItem = $state<DraggedItem | null>(null);
  isDragging = $state<boolean>(false);
  dropTargetId = $state<string | null>(null);

  /**
   * ドラッグ開始
   */
  setDraggedItem(type: DragItemType, item: Folder | Channel | Memo) {
    this.draggedItem = { type, item };
    this.isDragging = true;
  }

  /**
   * ドラッグ終了
   */
  clearDraggedItem() {
    this.draggedItem = null;
    this.isDragging = false;
    this.dropTargetId = null;
  }

  /**
   * ドロップターゲット設定
   */
  setDropTarget(targetId: string | null) {
    this.dropTargetId = targetId;
  }

  /**
   * フォルダ内にアイテムをドロップ
   */
  async dropItemIntoFolder(draggedItem: Folder | Channel | Memo, targetFolder: Folder): Promise<void> {
    if (!this.draggedItem) {
      throw new Error('Invalid drag state: No item being dragged');
    }

    if (this.draggedItem.type === 'folder') {
      // フォルダを別のフォルダの子に移動
      const success = await folderStore.moveFolder(draggedItem.id, targetFolder.id);
      if (!success) {
        const folder = draggedItem as Folder;
        throw new Error(`Failed to move folder "${folder.name}" into folder "${targetFolder.name}"`);
      }
    } else if (this.draggedItem.type === 'channel') {
      // チャンネルをフォルダに移動
      const success = await channelStore.moveChannelToFolder(draggedItem.id, targetFolder.id);
      if (!success) {
        const channel = draggedItem as Channel;
        throw new Error(`Failed to move channel "${channel.name}" into folder "${targetFolder.name}"`);
      }
    } else if (this.draggedItem.type === 'memo') {
      // メモはチャンネルに属するため、フォルダに直接移動することはできない
      throw new Error('Invalid operation: Memos cannot be moved to folders. Memos belong to channels.');
    } else {
      throw new Error(`Unsupported drag item type: ${this.draggedItem.type}`);
    }
  }

  /**
   * メモをチャンネルにドロップ
   */
  async dropMemoToChannel(draggedMemo: Memo, targetChannelId: string): Promise<void> {
    if (!this.draggedItem || this.draggedItem.type !== 'memo') {
      throw new Error('Invalid drag state: No memo being dragged');
    }

    // メモの現在のチャンネルと同じ場合は移動不要
    if (draggedMemo.channelId === targetChannelId) {
      throw new Error('Cannot drop memo on same channel');
    }

    const success = await memoStore.moveMemoToChannel(draggedMemo.id, targetChannelId);
    if (!success) {
      throw new Error(`Failed to move memo to channel ${targetChannelId}`);
    }
  }

  /**
   * ルートレベルにアイテムをドロップ
   */
  async dropItemToRoot(draggedItem: Folder | Channel | Memo, type: DragItemType): Promise<void> {
    if (!this.draggedItem) {
      throw new Error('Invalid drag state: No item being dragged');
    }

    if (type === 'folder') {
      const success = await folderStore.moveFolder(draggedItem.id, null);
      if (!success) {
        throw new Error(`Failed to move folder "${(draggedItem as Folder).name}" to root level`);
      }
    } else if (type === 'channel') {
      const success = await channelStore.moveChannelToFolder(draggedItem.id, null);
      if (!success) {
        throw new Error(`Failed to move channel "${(draggedItem as Channel).name}" to root level`);
      }
    } else if (type === 'memo') {
      // メモはチャンネルに属するため、ルートレベルに移動することはできない
      throw new Error('Invalid operation: Memos cannot be moved to root level. Memos belong to channels.');
    } else {
      throw new Error(`Unsupported drag item type: ${type}`);
    }
  }

  /**
   * ドラッグが有効かどうかを判定
   */
  canDrop(targetType: DragItemType, targetItem?: Folder | Channel): boolean {
    if (!this.draggedItem) return false;

    // 自分自身にはドロップできない
    if (targetItem && this.draggedItem.item.id === targetItem.id) {
      return false;
    }

    // フォルダを自分の子フォルダにはドロップできない（循環参照防止）
    if (this.draggedItem.type === 'folder' && targetType === 'folder' && targetItem) {
      return !this.isDescendantFolder(targetItem.id, this.draggedItem.item.id);
    }

    // メモのドロップ判定
    if (this.draggedItem.type === 'memo') {
      // メモはチャンネルにのみドロップ可能（フォルダやルートレベルには移動不可）
      return targetType === 'channel';
    }

    return true;
  }

  /**
   * フォルダが指定フォルダの子孫かどうかを判定
   */
  private isDescendantFolder(checkFolderId: string, ancestorFolderId: string): boolean {
    const checkFolder = folderStore.folders.find((f) => f.id === checkFolderId);
    if (!checkFolder || !checkFolder.parentId) return false;

    if (checkFolder.parentId === ancestorFolderId) return true;

    return this.isDescendantFolder(checkFolder.parentId, ancestorFolderId);
  }

  /**
   * ドラッグ中の視覚的フィードバック用のユーティリティ
   */
  getDraggedItemName(): string {
    if (!this.draggedItem) return '';

    const item = this.draggedItem.item;
    if (this.draggedItem.type === 'memo') {
      // メモの場合はcontentの最初の30文字を表示
      const memo = item as Memo;
      return memo.content.slice(0, 30) + (memo.content.length > 30 ? '...' : '');
    } else {
      // フォルダ・チャンネルの場合はnameを表示
      const namedItem = item as Folder | Channel;
      return namedItem.name;
    }
  }

  getDraggedItemType(): DragItemType | null {
    return this.draggedItem?.type || null;
  }

  isDraggingType(type: DragItemType): boolean {
    return this.isDragging && this.draggedItem?.type === type;
  }

  isDraggingItem(itemId: string): boolean {
    return this.isDragging && this.draggedItem?.item.id === itemId;
  }

  isDropTarget(itemId: string): boolean {
    return this.dropTargetId === itemId;
  }
}

// シングルトンとしてエクスポート
export const dragDropStore = new DragDropStore();
