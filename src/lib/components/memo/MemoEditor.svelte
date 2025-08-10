<script lang="ts">
// メモ編集コンポーネント
// 既存のメモを編集するためのコンポーネント
import type { Memo } from '@prisma/client';

// プロパティ定義（現在は未使用だが、将来の拡張のために型定義を保持）
let {
  onEditComplete = undefined,
  onEditCancel = undefined,
} = $props<{
  onEditComplete?: (memo: Memo) => void;
  onEditCancel?: () => void;
}>();

// 未使用を防ぐため
void onEditComplete;
void onEditCancel;
</script>

<!-- このコンポーネントはUIを持たず、親コンポーネントで MemoInput と MemoItem を使って編集状態を表現します -->
<!-- 空のDOMノードだけ返す -->
<div class="hidden"></div>

<style>
.hidden {
  display: none;
}
</style>
