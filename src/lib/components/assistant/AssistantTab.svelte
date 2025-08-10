<script lang="ts">
import { onMount, tick } from 'svelte';
import { browser } from '$app/environment';
import { assistantStore } from '$lib/stores/assistant.svelte';
import { userStore } from '$lib/stores/user.svelte';
import { modelStore } from '$lib/stores/llm/model.svelte';
import { templateStore } from '$lib/stores/prompt/template.svelte';
import { snippetStore } from '$lib/stores/prompt/snippet.svelte';
import type { PromptTemplate, PromptSnippet } from '@prisma/client';
import MessageContent from '$lib/components/ui/MessageContent.svelte';

// プロパティ定義
let {
  channelId = '',
  onMessageSaved,
} = $props<{
  channelId?: string;
  onMessageSaved?: (content: string) => void;
}>();

// DOM参照
let inputTextarea: HTMLTextAreaElement;
let chatContainer: HTMLDivElement;
let suggestionsContainer = $state<HTMLDivElement | null>(null);

// サジェスト関連の状態
let showSuggestions = $state(false);
let suggestions = $state<(PromptTemplate | PromptSnippet)[]>([]);
let selectedSuggestionIndex = $state(-1);
let suggestionType = $state<'template' | 'snippet' | null>(null);
let suggestionTrigger = $state<string>(''); // ? または ! の後の文字列

// ストアからの状態取得
let input = $derived(assistantStore.input);
let chatHistory = $derived(assistantStore.chatHistory);
let isSubmitting = $derived(assistantStore.isSubmitting);
let error = $derived(assistantStore.error);
let pendingFunctionCall = $derived(assistantStore.pendingFunctionCall);
let isExecutingFunction = $derived(assistantStore.isExecutingFunction);
let lastUsage = $derived(assistantStore.lastUsage);

// ユーザー名を取得
let userName = $derived(userStore.currentUser?.name || 'ユーザー');

// コンポーネント初期化
onMount(async () => {
  if (browser) {
    // モデルを読み込む
    await modelStore.loadModels();

    // アシスタントストアを初期化
    assistantStore.initialize();

    // テンプレートとスニペットを読み込む
    await Promise.all([
      templateStore.loadTemplates(),
      snippetStore.loadSnippets(),
    ]);
  }
});

// 入力変更時の処理
function handleInput() {
  adjustTextareaHeight();
  assistantStore.updateInput(inputTextarea.value);
  handleSuggestionTrigger();
}

// サジェスト機能の処理
function handleSuggestionTrigger() {
  const cursorPosition = inputTextarea.selectionStart;
  const textBeforeCursor = input.substring(0, cursorPosition);

  // 最後の ? または ! の位置を探す
  const lastQuestionMark = textBeforeCursor.lastIndexOf('?');
  const lastExclamation = textBeforeCursor.lastIndexOf('!');

  const lastTriggerPos = Math.max(lastQuestionMark, lastExclamation);

  if (lastTriggerPos >= 0) {
    const triggerChar = textBeforeCursor[lastTriggerPos];
    const afterTrigger = textBeforeCursor.substring(lastTriggerPos + 1);

    // トリガー文字以降にスペースがあったら無効
    if (afterTrigger.includes(' ') || afterTrigger.includes('\n')) {
      hideSuggestions();
      return;
    }

    if (triggerChar === '?' && templateStore.templates.length > 0) {
      suggestionType = 'template';
      suggestionTrigger = afterTrigger.toLowerCase();
      suggestions = templateStore.templates.filter((t) => t.name.toLowerCase().includes(suggestionTrigger));
      showSuggestions = suggestions.length > 0;
      selectedSuggestionIndex = showSuggestions ? 0 : -1;
    } else if (triggerChar === '!' && snippetStore.snippets.length > 0) {
      suggestionType = 'snippet';
      suggestionTrigger = afterTrigger.toLowerCase();
      suggestions = snippetStore.snippets.filter((s) => s.name.toLowerCase().includes(suggestionTrigger));
      showSuggestions = suggestions.length > 0;
      selectedSuggestionIndex = showSuggestions ? 0 : -1;
    } else {
      hideSuggestions();
    }
  } else {
    hideSuggestions();
  }
}

// サジェストを隠す
function hideSuggestions() {
  showSuggestions = false;
  suggestions = [];
  selectedSuggestionIndex = -1;
  suggestionType = null;
  suggestionTrigger = '';
}

// サジェストを選択
function selectSuggestion(index: number) {
  if (index < 0 || index >= suggestions.length) return;

  const selected = suggestions[index];
  const cursorPosition = inputTextarea.selectionStart;
  const textBeforeCursor = input.substring(0, cursorPosition);
  const textAfterCursor = input.substring(cursorPosition);

  // 最後の ? または ! の位置を探す
  const lastQuestionMark = textBeforeCursor.lastIndexOf('?');
  const lastExclamation = textBeforeCursor.lastIndexOf('!');
  const lastTriggerPos = Math.max(lastQuestionMark, lastExclamation);

  if (lastTriggerPos >= 0) {
    const triggerChar = suggestionType === 'template' ? '?' : '!';
    const beforeTrigger = textBeforeCursor.substring(0, lastTriggerPos);

    if (suggestionType === 'template') {
      // テンプレートの場合は即時展開
      const newText = beforeTrigger + selected.expandedText + textAfterCursor;
      assistantStore.updateInput(newText);
      inputTextarea.value = newText;

      // プレースホルダーがある場合は最初のプレースホルダーを選択
      const placeholders = templateStore.extractPlaceholders(selected.expandedText);
      if (placeholders.length > 0) {
        const firstPlaceholder = `{${placeholders[0]}}`;
        const placeholderIndex = newText.indexOf(firstPlaceholder, beforeTrigger.length);
        if (placeholderIndex >= 0) {
          setTimeout(() => {
            inputTextarea.focus();
            inputTextarea.setSelectionRange(
              placeholderIndex,
              placeholderIndex + firstPlaceholder.length,
            );
          }, 0);
        }
      }
    } else {
      // スニペットの場合はそのまま置換（遅延展開のため）
      const newText = beforeTrigger + triggerChar + selected.name + textAfterCursor;
      assistantStore.updateInput(newText);
      inputTextarea.value = newText;

      // カーソル位置を調整
      const newCursorPos = beforeTrigger.length + 1 + selected.name.length;
      setTimeout(() => {
        inputTextarea.focus();
        inputTextarea.setSelectionRange(newCursorPos, newCursorPos);
      }, 0);
    }
  }

  hideSuggestions();
}

// コマンド処理
async function handleCommand(command: string): Promise<boolean> {
  const trimmedCommand = command.trim();

  switch (trimmedCommand) {
    case '/clear':
      assistantStore.clearChatHistory();
      assistantStore.clearInput();
      if (inputTextarea) {
        inputTextarea.value = '';
        inputTextarea.style.height = 'auto';
        // コマンド実行後にフォーカスを維持
        await tick();
        inputTextarea.focus();
      }
      return true;

    case '/y':
    case '/approve':
      if (pendingFunctionCall) {
        await handleApproveFunctionCall();
        assistantStore.clearInput();
        if (inputTextarea) {
          inputTextarea.value = '';
          inputTextarea.style.height = 'auto';
          // コマンド実行後にフォーカスを維持
          await tick();
          inputTextarea.focus();
        }
        return true;
      } else {
        assistantStore.error = '承認待ちのFunction Callがありません';
        return true;
      }

    case '/n':
    case '/reject':
      if (pendingFunctionCall) {
        await handleRejectFunctionCall();
        assistantStore.clearInput();
        if (inputTextarea) {
          inputTextarea.value = '';
          inputTextarea.style.height = 'auto';
          // コマンド実行後にフォーカスを維持
          await tick();
          inputTextarea.focus();
        }
        return true;
      } else {
        assistantStore.error = '拒否できるFunction Callがありません';
        return true;
      }
  }

  return false;
}

// テキストエリアの高さを自動調整
async function adjustTextareaHeight() {
  if (inputTextarea) {
    await tick();
    inputTextarea.style.height = 'auto';
    const newHeight = Math.min(inputTextarea.scrollHeight, 200);
    inputTextarea.style.height = `${newHeight}px`;
  }
}

// キー押下処理
function handleKeyDown(event: KeyboardEvent) {
  // サジェストが表示されている場合のキー処理
  if (showSuggestions) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      selectedSuggestionIndex = Math.min(selectedSuggestionIndex + 1, suggestions.length - 1);
      scrollToSelectedSuggestion();
      return;
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      selectedSuggestionIndex = Math.max(selectedSuggestionIndex - 1, 0);
      scrollToSelectedSuggestion();
      return;
    } else if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault();
      if (selectedSuggestionIndex >= 0) {
        selectSuggestion(selectedSuggestionIndex);
      }
      return;
    } else if (event.key === 'Escape') {
      event.preventDefault();
      hideSuggestions();
      return;
    }
  }

  // 通常の送信処理
  if (event.key === 'Enter' && event.ctrlKey) {
    event.preventDefault();
    // 送信中は送信しない
    if (!isSubmitting) {
      submitMessage();
    }
  }
}

// 選択されたサジェストにスクロール
function scrollToSelectedSuggestion() {
  if (suggestionsContainer && selectedSuggestionIndex >= 0) {
    const selectedElement = suggestionsContainer.children[selectedSuggestionIndex] as HTMLElement;
    if (selectedElement) {
      selectedElement.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }
}

// メッセージ送信
async function submitMessage() {
  // サジェストを隠す
  hideSuggestions();

  // コマンドチェック
  if (input.startsWith('/')) {
    const commandHandled = await handleCommand(input);
    if (commandHandled) {
      return;
    }
  }

  if (!modelStore.currentModelId) {
    assistantStore.error = 'モデルが選択されていません';
    return;
  }

  // オリジナル入力を保存
  const originalInput = input.trim();

  // スニペット展開処理
  let processedInput = input;
  const snippetPattern = /!([a-zA-Z0-9_-]+)/g;
  let match: RegExpExecArray | null;
  while ((match = snippetPattern.exec(input)) !== null) {
    const snippetName = match[1];
    const snippet = snippetStore.snippets.find((s) => s.name === snippetName);
    if (snippet) {
      processedInput = processedInput.replace(match[0], snippet.expandedText);
    }
  }

  // テキストエリアをリセットして即座にフォーカスを戻す（送信直後）
  if (inputTextarea) {
    inputTextarea.style.height = 'auto';
    await tick();
    inputTextarea.focus();
  }

  // アシスタントストアの専用メソッドを呼び出す（オリジナルと展開後両方を渡す）
  await assistantStore.submitMessageWithOriginal(channelId, modelStore.currentModelId, originalInput, processedInput);

  // チャットを下部にスクロール
  await tick();
  scrollToBottom();
}

// チャットを下部にスクロール
function scrollToBottom() {
  if (chatContainer) {
    chatContainer.scrollTop = chatContainer.scrollHeight;
  }
}

// メッセージをメモとして保存
function saveAsMemo(content: string) {
  if (onMessageSaved) {
    onMessageSaved(content);
  }
}

// Function Call承認処理
async function handleApproveFunctionCall() {
  if (pendingFunctionCall) {
    assistantStore.approveFunctionCall(pendingFunctionCall);
    // 承認後にtextareaにフォーカス
    if (inputTextarea) {
      await tick();
      inputTextarea.focus();
    }
  }
}

// Function Call拒否処理
async function handleRejectFunctionCall() {
  if (pendingFunctionCall) {
    assistantStore.rejectFunctionCall(pendingFunctionCall);
    // 拒否後にtextareaにフォーカス
    if (inputTextarea) {
      await tick();
      inputTextarea.focus();
    }
  }
}

// JSON引数を整形表示
function formatFunctionArgs(args: any): string {
  try {
    return JSON.stringify(args, null, 2);
  } catch {
    return String(args);
  }
}

// 引数折りたたみ状態管理
let expandedArgs = $state<Record<string, boolean>>({});

// 実行結果折りたたみ状態管理
let expandedResults = $state<Record<string, boolean>>({});

// 引数表示の切り替え
function toggleArgs(messageId: string) {
  expandedArgs[messageId] = !expandedArgs[messageId];
}

// 実行結果表示の切り替え
function toggleResults(messageId: string) {
  expandedResults[messageId] = !expandedResults[messageId];
}

// フォーム送信処理
function handleSubmit(e: Event) {
  e.preventDefault();
  // 送信中は送信しない
  if (!isSubmitting) {
    submitMessage();
  }
}

// チャット履歴の変更を監視してスクロール
$effect(() => {
  if (chatHistory.length > 0) {
    tick().then(() => scrollToBottom());
  }
});
</script>

<div class="flex flex-col h-full bg-white dark:bg-gray-900">
  <!-- チャット履歴 -->
  <div bind:this={chatContainer} class="flex-1 overflow-y-auto p-4 space-y-4">
    {#if chatHistory.length === 0}
      <div class="text-center py-8">
        <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="text-gray-400 dark:text-gray-600"
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
          </svg>
        </div>
        <p class="text-gray-500 dark:text-gray-400 text-sm">AIアシスタントに質問してみましょう</p>
        <p class="text-gray-400 dark:text-gray-500 text-xs mt-1">? でテンプレート、! でスニペット、/ でコマンドが使用できます</p>
      </div>
    {/if}

    {#each chatHistory as message (message.id)}
      <div class="w-full">
        <!-- メッセージヘッダー -->
        <div class="flex items-center mb-1">
          <div class="text-xs text-gray-500 dark:text-gray-400">
            {message.type === 'user' ? userName : message.type === 'function-call' ? 'Function Call' : 'アシスタント'}
          </div>
          <div class="text-xs text-gray-400 dark:text-gray-500 ml-2">
            {message.timestamp.toLocaleTimeString()}
          </div>
        </div>

        <!-- メッセージ本文 -->
        <div class="relative group">
          {#if message.type === 'function-call' && Array.isArray(message.content)}
            <!-- Function Call メッセージ（複数対応） -->
            {@const functionCalls = message.content}
            <div class="space-y-2">
              {#each functionCalls as functionCall, index (index)}
                <div
                  class="
                    px-4 py-3 rounded-2xl text-sm border-2 {
                    functionCall.status === 'pending' ? 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-300 dark:border-yellow-600' :
                    functionCall.status === 'accepted' ? 'bg-green-50 dark:bg-green-900/20 border-green-300 dark:border-green-600' :
                    functionCall.status === 'rejected' ? 'bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-600' :
                    'bg-gray-50 dark:bg-gray-800 border-gray-300 dark:border-gray-600'
                    }
                  "
                >
                  <div class="flex items-center mb-2">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      class="mr-2 text-blue-500"
                    >
                      <path d="M12 2L2 7l10 5 10-5-10-5z"></path>
                      <path d="M2 17l10 5 10-5"></path>
                      <path d="M2 12l10 5 10-5"></path>
                    </svg>
                    <span class="font-semibold text-gray-900 dark:text-gray-100">Function Call: {functionCall.name}</span>
                    {#if functionCall.status}
                      <span
                        class="
                          ml-2 px-2 py-1 text-xs rounded-full {
                          functionCall.status === 'pending' ? 'bg-yellow-100 dark:bg-yellow-800 text-yellow-800 dark:text-yellow-200' :
                          functionCall.status === 'accepted' ? 'bg-green-100 dark:bg-green-800 text-green-800 dark:text-green-200' :
                          functionCall.status === 'rejected' ? 'bg-red-100 dark:bg-red-800 text-red-800 dark:text-red-200' :
                          'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
                          }
                        "
                      >
                        {
                          functionCall.status === 'pending'
                          ? '承認待ち'
                          : functionCall.status === 'accepted'
                          ? '実行済み'
                          : functionCall.status === 'rejected'
                          ? '拒否済み'
                          : functionCall.status
                        }
                      </span>
                    {/if}
                  </div>

                  <!-- 引数表示 -->
                  {#if functionCall.args && Object.keys(functionCall.args).length > 0}
                    <div class="mt-2">
                      <button
                        onclick={() => toggleArgs(`${message.id}-${index}`)}
                        class="flex items-center text-xs text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          class="mr-1 transition-transform {expandedArgs[`${message.id}-${index}`] ? 'rotate-90' : ''}"
                        >
                          <polyline points="9 18 15 12 9 6"></polyline>
                        </svg>
                        引数 ({Object.keys(functionCall.args).length}個)
                      </button>

                      {#if expandedArgs[`${message.id}-${index}`]}
                        <div class="mt-1">
                          <pre class="text-xs bg-gray-100 dark:bg-gray-700 p-2 rounded overflow-x-auto text-gray-800 dark:text-gray-200">{formatFunctionArgs(functionCall.args)}</pre>
                        </div>
                      {/if}
                    </div>
                  {/if}

                  <!-- 実行結果表示（accepted状態で結果がある場合のみ） -->
                  {#if functionCall.status === 'accepted' && functionCall.result}
                    <div class="mt-2">
                      <button
                        onclick={() => toggleResults(`${message.id}-${index}`)}
                        class="flex items-center text-xs text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          class="mr-1 transition-transform {expandedResults[`${message.id}-${index}`] ? 'rotate-90' : ''}"
                        >
                          <polyline points="9 18 15 12 9 6"></polyline>
                        </svg>
                        実行結果
                      </button>

                      {#if expandedResults[`${message.id}-${index}`]}
                        <div class="mt-1">
                          <pre class="text-xs bg-gray-100 dark:bg-gray-700 p-2 rounded overflow-x-auto text-gray-800 dark:text-gray-200 whitespace-pre-wrap">{functionCall.result}</pre>
                        </div>
                      {/if}
                    </div>
                  {/if}
                </div>
              {/each}

              <!-- 承認・拒否ボタン（全てのfunction callがpending状態の場合のみ） -->
              {#if functionCalls.some((fc) => fc.status === 'pending') && pendingFunctionCall}
                <div class="mt-3 flex space-x-2">
                  <button
                    onclick={handleApproveFunctionCall}
                    disabled={isExecutingFunction}
                    class="px-3 py-1 text-sm rounded-md bg-green-500 hover:bg-green-600 disabled:bg-green-300 text-white transition-colors"
                  >
                    {#if isExecutingFunction}
                      <svg class="animate-spin w-4 h-4 inline mr-1" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                        <path
                          class="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        >
                        </path>
                      </svg>
                      実行中...
                    {:else}
                      承認
                    {/if}
                  </button>
                  <button
                    onclick={handleRejectFunctionCall}
                    disabled={isExecutingFunction}
                    class="px-3 py-1 text-sm rounded-md bg-red-500 hover:bg-red-600 disabled:bg-red-300 text-white transition-colors"
                  >
                    拒否
                  </button>
                </div>
              {/if}
            </div>
          {:else}
            <!-- 通常メッセージ -->
            <div
              class="
                px-4 py-3 rounded-2xl text-sm {
                message.type === 'user'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100'
                }
              "
            >
              {#if typeof message.content === 'string'}
                {#if message.content.length === 0}
                  <div class="whitespace-pre-wrap">...</div>
                {:else}
                  <!-- この文脈では function-call は除外されているため user か assistant のみ -->
                  <MessageContent
                    content={message.content}
                    originalContent={message.originalContent}
                    messageType={message.type === 'user' ? 'user' : 'assistant'}
                  />
                {/if}
              {:else}
                <div class="text-gray-500 dark:text-gray-400">不正なメッセージ形式</div>
              {/if}
            </div>
          {/if}

          <!-- アシスタントメッセージのアクション -->
          {#if message.type === 'assistant' && typeof message.content === 'string'}
            <div class="absolute right-0 top-0 -mr-2 -mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onclick={() => saveAsMemo(message.content as string)}
                class="p-1.5 rounded-full bg-white dark:bg-gray-700 shadow-lg border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400"
                aria-label="メモとして保存"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                  <polyline points="17 21 17 13 7 13 7 21"></polyline>
                  <polyline points="7 3 7 8 15 8"></polyline>
                </svg>
              </button>
            </div>
          {/if}
        </div>
      </div>
    {/each}

    <!-- 最新のトークン使用量表示 -->
    {#if !isSubmitting && lastUsage && chatHistory.length > 0}
      <div class="w-full mt-2 px-4">
        <div class="text-xs text-gray-400 dark:text-gray-400 rounded-lg px-3 py-2">
          <div class="flex items-center justify-center space-x-3">
            <span class="flex items-center space-x-2">
              <span class="inline-flex items-center space-x-1">
                <span>↓</span>
                <span>{lastUsage.inputTokens || 0} tokens</span>
              </span>
              <span class="inline-flex items-center space-x-1">
                <span>/</span>
              </span>
              <span class="inline-flex items-center space-x-1">
                <span>↑</span>
                <span>{lastUsage.outputTokens || 0} tokens</span>
              </span>
            </span>
          </div>
        </div>
      </div>
    {/if}
  </div>

  <!-- 入力エリア -->
  <div class="border-t border-gray-200 dark:border-gray-700 p-4">
    <!-- サジェスト表示 -->
    {#if showSuggestions}
      <div
        bind:this={suggestionsContainer}
        class="mb-3 border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 shadow-lg max-h-48 overflow-y-auto"
      >
        {#each suggestions as suggestion, index (index)}
          <button
            type="button"
            onclick={() => selectSuggestion(index)}
            class="
              w-full px-3 py-2 text-left hover:bg-gray-50 dark:hover:bg-gray-600 border-b border-gray-100 dark:border-gray-600 last:border-b-0 {
              index === selectedSuggestionIndex ? 'bg-blue-50 dark:bg-blue-900/20' : ''
              }
            "
          >
            <div class="text-sm text-gray-900 dark:text-gray-100">
              {suggestionType === 'template' ? '?' : '!'}{suggestion.name}
            </div>
            {#if suggestion.category}
              <div class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {suggestion.category}
              </div>
            {/if}
          </button>
        {/each}
      </div>
    {/if}

    <!-- 入力フォーム -->
    <form onsubmit={handleSubmit} class="flex flex-col">
      <!-- エラー表示 -->
      {#if error}
        <div
          role="alert"
          class="mb-3 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 flex justify-between items-center"
        >
          <span class="text-sm wrap-anywhere flex-1 mr-2">{error}</span>
          <button
            onclick={() => assistantStore.clearError()}
            class="ml-2 text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-200"
            aria-label="エラーメッセージを閉じる"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      {/if}

      <!-- テキストエリア（フルワイド） -->
      <div class="w-full">
        <textarea
          bind:this={inputTextarea}
          bind:value={input}
          oninput={handleInput}
          onkeydown={handleKeyDown}
          placeholder="メッセージを入力... (Ctrl+Enter で送信)"
          rows="1"
          class="w-full resize-none rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-4 py-3 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        ></textarea>
      </div>

      <!-- モデルセレクターと送信ボタン -->
      <div class="flex items-center space-x-3">
        <select
          id="model-selector"
          bind:value={modelStore.currentModelId}
          onchange={(e) => {
            const target = e.target as HTMLSelectElement;
            modelStore.setCurrentModel(target.value || null);
          }}
          class="flex-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md px-2 py-1 bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">モデルを選択</option>
          {#each modelStore.models as model (model.id)}
            <option value={model.id}>{model.displayName}</option>
          {/each}
        </select>

        <button
          type="submit"
          disabled={!input.trim() || isSubmitting}
          class="
            flex-shrink-0 px-1 py-1 rounded-md transition-colors {
            !input.trim() || isSubmitting
            ? 'bg-gray-300 dark:bg-gray-600 cursor-not-allowed'
            : 'bg-blue-500 hover:bg-blue-600 dark:bg-blue-600 dark:hover:bg-blue-700'
            } text-white
          "
        >
          {#if isSubmitting}
            <svg class="animate-spin w-5 h-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path
                class="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              >
              </path>
            </svg>
          {:else}
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <line x1="22" y1="2" x2="11" y2="13"></line>
              <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
            </svg>
          {/if}
        </button>
      </div>
    </form>
  </div>
</div>
