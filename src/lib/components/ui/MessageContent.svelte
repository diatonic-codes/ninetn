<script lang="ts">
import { snippetStore } from '$lib/stores/prompt/snippet.svelte';
import { parseTextWithSnippets } from '$lib/utils/snippet-expansion';

// プロパティ定義
let {
  content = '',
  originalContent,
  messageType = 'assistant',
} = $props<{
  content: string;
  originalContent?: string;
  messageType?: 'user' | 'assistant';
}>();

// ホバー状態
let hoveredSnippet = $state<string | null>(null);
let hoveredElement = $state<HTMLElement | null>(null);

// スニペット情報を含むテキストパーツに分割
let textParts = $derived.by(() => {
  // ユーザーメッセージでoriginalContentがある場合はそれを使用、そうでなければcontentを使用
  const textToProcess = (messageType === 'user' && originalContent) ? originalContent : content;
  return parseTextWithSnippets(textToProcess, snippetStore.snippets);
});

// ホバーされたスニペットの展開テキスト
let hoveredSnippetText = $derived.by(() => {
  if (!hoveredSnippet) return null;
  const part = textParts.find((p) => p.type === 'snippet' && p.snippetName === hoveredSnippet);
  return part?.expandedText || null;
});

// スニペットホバー開始
function handleSnippetMouseEnter(event: MouseEvent, snippetName: string) {
  hoveredSnippet = snippetName;
  hoveredElement = event.target as HTMLElement;
}

// スニペットホバー終了
function handleSnippetMouseLeave() {
  hoveredSnippet = null;
  hoveredElement = null;
}
</script>

<div class="message-content whitespace-pre-wrap">
  {#each textParts as part, index (index)}
    {#if part.type === 'text'}
      <span>{part.content}</span>
    {:else if part.type === 'snippet'}
      <span
        role="button"
        class="snippet-trigger underline decoration-dotted underline-offset-2 decoration-blue-400 dark:decoration-blue-500"
        onmouseenter={(e) => handleSnippetMouseEnter(e, part.snippetName!)}
        onmouseleave={handleSnippetMouseLeave}
        tabindex="0"
      >
        {part.content}
      </span>
    {/if}
  {/each}
</div>

<!-- スニペット展開ポップアップ -->
{#if hoveredSnippet && hoveredSnippetText && hoveredElement}
  {@const rect = hoveredElement.getBoundingClientRect()}
  <div
    class="fixed z-50 max-w-sm p-3 bg-gray-900 dark:bg-gray-800 text-white text-sm rounded-lg shadow-lg border border-gray-700 pointer-events-none"
    style={`left: ${rect.left}px; top: ${rect.bottom + 5}px;`}
  >
    <div class="whitespace-pre-wrap break-words">
      {hoveredSnippetText}
    </div>
  </div>
{/if}

<style>
.snippet-trigger {
  font-family: ui-monospace, SFMono-Regular, "SF Mono", Monaco, "Cascadia Code", "Roboto Mono", Consolas, "Courier New", monospace;
  font-size: 0.9em;
}
</style>
