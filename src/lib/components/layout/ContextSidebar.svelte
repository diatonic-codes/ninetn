<script lang="ts">
// プロップス定義
let { isOpen = false, isMobile = false, onClose } = $props<{
  isOpen?: boolean;
  isMobile?: boolean;
  onClose?: () => void;
}>();

// サイドバー閉じる関数
function closeSidebar() {
  if (onClose) onClose();
}
</script>

<aside
  class="
    flex flex-col h-full bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-700
    {isMobile ? 'fixed inset-y-0 right-0 z-40 shadow-lg transition-all duration-300 ease-in-out transform' : 'relative'}
    {isOpen && isMobile ? 'translate-x-0' : ''}
    {!isOpen && isMobile ? 'translate-x-full' : ''}
    {isOpen ? 'w-80' : 'w-0'}
  "
>
  <!-- サイドバーの中身がオーバーフローしたらスクロール可能に -->
  <div class="flex flex-col h-full overflow-y-auto">
    <!-- ヘッダー -->
    <div class="flex items-center justify-between p-4 h-16 border-b border-gray-200 dark:border-gray-700">
      <div class="font-semibold">コンテキスト</div>

      <button
        type="button"
        class="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800"
        onclick={closeSidebar}
        aria-label="コンテキストサイドバーを閉じる"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-5 h-5">
          <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>

    <!-- コンテンツ -->
    <div class="flex-1 p-4">
      <!-- チャンネル概要 -->
      <div class="mb-6">
        <h3 class="text-sm font-medium uppercase mb-2 text-gray-500 dark:text-gray-400">
          チャンネル概要
        </h3>
        <div class="rounded-lg p-4 bg-gray-50 dark:bg-gray-800">
          <p class="text-gray-700 dark:text-gray-300">
            一般的な話題についての議論やアイデアを共有するチャンネルです。
          </p>
        </div>
      </div>

      <!-- 関連メモ -->
      <div class="mb-6">
        <h3 class="text-sm font-medium uppercase mb-2 text-gray-500 dark:text-gray-400">
          関連メモ
        </h3>

        <div class="space-y-2">
          <!-- 関連メモアイテム -->
          <div class="rounded-lg p-3 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700">
            <div class="text-sm font-medium mb-1 text-gray-800 dark:text-gray-200">
              プロジェクトMのアイデア
            </div>
            <div class="text-xs text-gray-500 dark:text-gray-400">
              3日前
            </div>
          </div>

          <div class="rounded-lg p-3 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700">
            <div class="text-sm font-medium mb-1 text-gray-800 dark:text-gray-200">
              会議のメモ
            </div>
            <div class="text-xs text-gray-500 dark:text-gray-400">
              1週間前
            </div>
          </div>
        </div>
      </div>

      <!-- タグ -->
      <div>
        <h3 class="text-sm font-medium uppercase mb-2 text-gray-500 dark:text-gray-400">
          タグ
        </h3>

        <div class="flex flex-wrap gap-2">
          <span class="px-3 py-1 text-sm rounded-full bg-blue-100 text-blue-800">アイデア</span>
          <span class="px-3 py-1 text-sm rounded-full bg-green-100 text-green-800">タスク</span>
          <span class="px-3 py-1 text-sm rounded-full bg-purple-100 text-purple-800">会議</span>
        </div>
      </div>
    </div>
  </div>
</aside>

{#if isMobile && isOpen}
  <div
    class="fixed inset-0 bg-black/50 backdrop-blur-sm z-30"
    onclick={closeSidebar}
    onkeydown={(e) => e.key === 'Escape' && closeSidebar()}
    role="button"
    tabindex="0"
    aria-label="サイドバーを閉じる"
  >
  </div>
{/if}
