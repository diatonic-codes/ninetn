<script lang="ts">
import { theme } from '$lib/stores/theme.svelte';

// サイズの型定義
type SizeType = 'sm' | 'md' | 'lg';

// プロップスの定義
let { size = 'md' } = $props<{
  size?: SizeType;
}>();

// サイズに応じたクラス
const sizeClass: Record<SizeType, string> = {
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
};

// 型安全なクラスの取得
function getSizeClass(currentSize: SizeType): string {
  return sizeClass[currentSize];
}

// 現在のテーマを取得
const currentTheme = () => theme.theme;

// クリックハンドラー関数
function handleClick() {
  console.log(theme.theme);
  theme.toggle();
}
</script>

<button
  type="button"
  class="rounded-full p-1.5 transition-colors duration-200 {getSizeClass(size)} bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600"
  onclick={handleClick}
  aria-label={currentTheme() === 'dark' ? 'ライトモードに切り替え' : 'ダークモードに切り替え'}
>
  {#if currentTheme() === 'dark'}
    <!-- 太陽アイコン（ライトモードに切り替えるボタン） -->
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-full h-full text-yellow-300">
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z"
      />
    </svg>
  {:else}
    <!-- 月アイコン（ダークモードに切り替えるボタン） -->
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-full h-full text-blue-700">
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z"
      />
    </svg>
  {/if}
</button>
