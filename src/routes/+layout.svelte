<script lang="ts">
import '../app.css';
import { onMount } from 'svelte';
import { theme } from '$lib/stores/theme.svelte';
import { draftMemoStore } from '$lib/stores/draft-memo.svelte';

let { children } = $props();

// テーマとドラフトメモストアの初期化（ブラウザ環境でのみ実行）
onMount(() => {
  theme.initialize();
  draftMemoStore.initialize();
});
</script>

<div class="min-h-screen bg-white dark:bg-gray-900 text-gray-900 dark:text-white transition-colors duration-200">
  {@render children()}
</div>
