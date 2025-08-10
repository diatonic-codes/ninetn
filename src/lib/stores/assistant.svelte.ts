import { tick } from 'svelte';
import type { StoredMessage } from '@langchain/core/messages';
import { modelStore } from './llm/model.svelte';
import { channelStore } from './channel.svelte';
import { draftMemoStore } from './draft-memo.svelte';

/**
 * APIレスポンス型定義
 */
export interface ChatStreamResponse {
  chunk?: StoredMessage;
  response?: {
    messages: StoredMessage[];
    llmInputMessages?: StoredMessage[];
  };
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
  };
  threadId?: string;
  done?: boolean;
  interrupted?: boolean;
  error?: string;
  message?: string; // エラーメッセージ
}

/**
 * Function Call状態
 */
export type FunctionCallStatus = 'pending' | 'accepted' | 'rejected';

/**
 * Function Call型定義
 */
export interface FunctionCall {
  id: string;
  name: string;
  args: any;
  status?: FunctionCallStatus;
  result?: string; // ツール実行結果
}

/**
 * 保留中のFunction Call
 */
export interface PendingFunctionCall {
  id: string;
  messageId: string;
  functionCalls: FunctionCall[]; // 複数のfunction callに対応
  timestamp: Date;
}

/**
 * チャットメッセージの型定義
 */
export interface ChatMessage {
  id: string;
  type: 'user' | 'assistant' | 'function-call';
  content: string | FunctionCall[]; // 複数のfunction callに対応
  originalContent?: string; // ユーザーメッセージの場合、スニペット未展開の元テキスト
  timestamp: Date;
}

/**
 * アシスタントストア
 */
class AssistantStore {
  // 基本状態
  messageInput = $state<string>('');

  // チャット状態
  input = $state<string>('');
  chatHistory = $state<ChatMessage[]>([]);
  isSubmitting = $state<boolean>(false);
  error = $state<string | null>(null);
  currentThreadId = $state<string | null>(null);

  // 使用量状態（最新の実行のトークン使用量）
  lastUsage = $state<
    {
      inputTokens?: number;
      outputTokens?: number;
      totalTokens?: number;
    } | null
  >(null);

  // Function Call状態
  pendingFunctionCall = $state<PendingFunctionCall | null>(null);
  isExecutingFunction = $state<boolean>(false);

  // 承認なしで実行するツール名のリスト
  private autoApproveTools: string[] = ['memo_search', 'memo_create', 'memo_list', 'memo_get'];

  // 派生状態
  hasActiveThread = $derived(this.currentThreadId !== null);
  canContinueChat = $derived(this.currentThreadId !== null && this.chatHistory.length > 0);
  hasPendingFunctionCall = $derived(this.pendingFunctionCall !== null);

  /**
   * 初期化
   */
  initialize(): void {
    // 必要に応じて初期化処理を実装
  }

  /**
   * 入力値を更新
   */
  updateInput(value: string): void {
    this.input = value;
  }

  /**
   * 新しいチャットセッションを開始
   */
  startNewChat(): void {
    this.currentThreadId = null;
    this.chatHistory = [];
    this.error = null;
    this.pendingFunctionCall = null;
  }

  /**
   * 既存のスレッドでチャットを継続
   */
  continueChat(threadId: string): void {
    this.currentThreadId = threadId;
    // 必要に応じて履歴を読み込む処理を追加
  }

  /**
   * メッセージ送信
   */
  async submitMessage(channelId: string, modelId: string): Promise<void> {
    if (!this.input.trim() || this.isSubmitting) return;

    const userMessage: ChatMessage = {
      id: this.generateId(),
      type: 'user',
      content: this.input.trim(),
      timestamp: new Date(),
    };

    // ユーザーメッセージを履歴に追加
    this.chatHistory = [...this.chatHistory, userMessage];

    // 入力をクリア
    const messageContent = this.input.trim();
    this.input = '';

    try {
      this.isSubmitting = true;
      this.error = null;

      // メモ参照を解決してLLMに送信
      const processedMessage = await this.resolveMessageReferences(messageContent, channelId);

      // アシスタント実行（ストリーミング）
      await this.executeAssistantStreaming(processedMessage, this.generateId(), modelId);
    } catch (e) {
      this.error = e instanceof Error ? e.message : '予期しないエラーが発生しました';
      console.error('メッセージ送信エラー:', e);
    } finally {
      this.isSubmitting = false;
    }
  }

  /**
   * オリジナルコンテンツ付きメッセージ送信
   */
  async submitMessageWithOriginal(channelId: string, modelId: string, originalContent: string, expandedContent: string): Promise<void> {
    if (!originalContent.trim() || this.isSubmitting) return;

    const userMessage: ChatMessage = {
      id: this.generateId(),
      type: 'user',
      content: expandedContent.trim(),
      originalContent: originalContent,
      timestamp: new Date(),
    };

    // ユーザーメッセージを履歴に追加
    this.chatHistory = [...this.chatHistory, userMessage];

    // 入力をクリア
    this.input = '';

    try {
      this.isSubmitting = true;
      this.error = null;

      // メモ参照を解決してLLMに送信（展開済みコンテンツを使用）
      const processedMessage = await this.resolveMessageReferences(expandedContent, channelId);

      // アシスタント実行（ストリーミング）
      await this.executeAssistantStreaming(processedMessage, this.generateId(), modelId);
    } catch (e) {
      this.error = e instanceof Error ? e.message : '予期しないエラーが発生しました';
      console.error('メッセージ送信エラー:', e);
    } finally {
      this.isSubmitting = false;
    }
  }

  /**
   * メモ参照解決
   */
  private async resolveMessageReferences(message: string, channelId: string): Promise<string> {
    const memoRefPattern = /@(\d+)|#([a-zA-Z0-9]+)/g;
    let resolvedMessage = message;

    const matches = Array.from(message.matchAll(memoRefPattern));
    for (const match of matches) {
      try {
        let memoContent = '';

        if (match[1]) {
          // @n 形式（最新n件のメモ）
          const count = parseInt(match[1], 10);
          const response = await fetch(`/api/memos?channelId=${channelId}&limit=${count}`);
          if (response.ok) {
            const memos = await response.json();
            memoContent = memos.map((memo: any) => memo.content).join('\n\n');
          }
        } else if (match[2]) {
          // #id 形式（特定IDのメモ）
          const memoId = match[2];
          const response = await fetch(`/api/memos/${memoId}`);
          if (response.ok) {
            const memo = await response.json();
            memoContent = memo.content;
          }
        }

        if (memoContent) {
          resolvedMessage = resolvedMessage.replace(match[0], memoContent);
        }
      } catch (e) {
        console.warn('メモ参照の解決に失敗:', match[0], e);
      }
    }

    return resolvedMessage;
  }

  /**
   * contentからテキストを抽出
   */
  private extractTextFromContent(content: any): string {
    if (typeof content === 'string') {
      return content;
    } else if (Array.isArray(content)) {
      return (content as any[]).map((item: any) => item.text ?? '').join('');
    } else {
      return (content as any)?.text ?? '';
    }
  }

  /**
   * メッセージのcontentからfunction callを抽出
   */
  private extractFunctionCallFromContent(data: any): { textContent: string; functionCalls: FunctionCall[] } {
    const content = data.content;

    // tool_callsが存在する場合
    if (data.tool_calls && Array.isArray(data.tool_calls)) {
      const functionCalls: FunctionCall[] = data.tool_calls.map((call) => ({
        id: call.id,
        name: call.name,
        args: call.args,
      }));
      return { textContent: '', functionCalls };
    }

    // 通常のメッセージの場合
    if (typeof content === 'string') {
      return { textContent: content, functionCalls: [] };
    }

    return { textContent: String(content), functionCalls: [] };
  }

  /**
   * Function Call承認
   */
  async approveFunctionCall(pendingCall: PendingFunctionCall): Promise<void> {
    if (!this.currentThreadId) {
      this.error = 'スレッドIDが見つかりません';
      return;
    }

    try {
      this.isExecutingFunction = true;

      // 保留中のFunction Callを削除
      this.pendingFunctionCall = null;

      // function callメッセージの状態を'accepted'に更新
      this.chatHistory = this.chatHistory.map((msg) => {
        if (msg.id === pendingCall.messageId && msg.type === 'function-call') {
          const functionCalls = msg.content as FunctionCall[];
          return {
            ...msg,
            content: functionCalls.map((fc) => ({
              ...fc,
              status: 'accepted' as FunctionCallStatus,
            })),
          };
        }
        return msg;
      });

      // nullを送信してinterrupt以降の処理を再開
      // 現在のモデルIDを取得
      const modelId = modelStore.currentModelId;
      if (!modelId) {
        throw new Error('モデルが選択されていません');
      }

      await this.executeAssistantStreaming(null, this.generateId(), modelId);
    } catch (error) {
      this.error = error instanceof Error ? error.message : 'Function call execution failed';
      console.error('Function call execution error:', error);
    } finally {
      this.isExecutingFunction = false;
    }
  }

  /**
   * Function Call実行の拒否
   */
  rejectFunctionCall(pendingCall: PendingFunctionCall): void {
    // 保留中のFunction Callを削除
    this.pendingFunctionCall = null;

    // function callメッセージの状態を'rejected'に更新
    this.chatHistory = this.chatHistory.map((msg) => {
      if (msg.id === pendingCall.messageId && msg.type === 'function-call') {
        const functionCalls = msg.content as FunctionCall[];
        return {
          ...msg,
          content: functionCalls.map((fc) => ({
            ...fc,
            status: 'rejected' as FunctionCallStatus,
          })),
        };
      }
      return msg;
    });
  }
  private async executeAssistantStreaming(
    message: string | null,
    assistantMessageId: string,
    modelId: string,
  ): Promise<void> {
    // モデル情報を取得
    const model = modelStore.getModelById(modelId);
    if (!model) {
      throw new Error(`モデルが見つかりません: ${modelId}`);
    }

    // APIキーの設定確認はサーバーサイドで行われるため、クライアントでは特に何もしない

    const requestBody: any = {
      messageInput: message,
      llmId: modelId,
      context: {
        activeChannelId: channelStore.activeChannelId,
      },
    };

    // 既存のthreadIdがある場合のみ含める
    if (this.currentThreadId) {
      requestBody.threadId = this.currentThreadId;
    }

    const response = await fetch('/api/assistant/chat-stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('ストリーミングレスポンスの読み込みに失敗しました');
    }

    const decoder = new TextDecoder();
    let buffer = ''; // JSON の断片を蓄積するバッファ

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        buffer += chunk;

        // 改行で分割してSSEのメッセージを処理
        const lines = buffer.split('\n');
        // 最後の行は不完全な可能性があるので残しておく
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.trim() === '') continue;

          if (line.startsWith('data: ')) {
            const data = line.slice(6);

            try {
              const parsed = JSON.parse(data) as ChatStreamResponse;

              // エラーレスポンスの場合
              if (parsed.error) {
                throw new Error(parsed.error);
              }

              // チャンクデータが存在する場合（StoredMessage形式）
              if (parsed.chunk) {
                const chunkType = parsed.chunk.type;
                const chunkId = parsed.chunk.data.id;
                const content = parsed.chunk.data.content ?? '';

                // chunkIdが存在しない場合はスキップ
                if (!chunkId || !content) {
                  continue;
                }

                // 最後のメッセージを取得
                const lastMessage = this.chatHistory[this.chatHistory.length - 1];

                if (chunkType === 'tool') {
                  const toolCallId = (parsed.chunk.data as any).tool_call_id || (parsed.chunk as any).tool_call_id;

                  if (toolCallId) {
                    // ツール実行結果の場合、tool_call_idに対応するFunction Callメッセージを探して結果を追加
                    this.chatHistory = this.chatHistory.map((msg) => {
                      if (msg.type === 'function-call' && Array.isArray(msg.content)) {
                        const functionCalls = msg.content as FunctionCall[];
                        return {
                          ...msg,
                          content: functionCalls.map((fc) => {
                            // function callにidが設定されていて、それがtool_call_idと一致する場合
                            if (fc.id === toolCallId && fc.status === 'accepted') {
                              const existingResult = fc.result || '';
                              return {
                                ...fc,
                                result: existingResult + content,
                              };
                            }
                            return fc;
                          }),
                        };
                      }
                      return msg;
                    });
                  }

                  // メモ作成ツールの場合、ドラフトメモストアを更新
                  // 編集中のドラフトメモは保護される
                  if (parsed.chunk.data.name === 'memo_create') {
                    await draftMemoStore.refresh();
                  }
                } else if (chunkType === 'ai') {
                  // AIメッセージの処理
                  if (lastMessage && lastMessage.id === chunkId) {
                    // 同じIDなら既存メッセージにコンテンツを連結
                    const existingContent = typeof lastMessage.content === 'string' ? lastMessage.content : '';
                    const newContentText = this.extractTextFromContent(content);
                    const newContent = existingContent + newContentText;
                    this.updateAssistantMessage(chunkId, newContent);
                  } else {
                    // 新しいIDの場合、新規アシスタントメッセージを作成
                    const contentText = this.extractTextFromContent(content);
                    const newMessage: ChatMessage = {
                      id: chunkId,
                      type: 'assistant',
                      content: contentText,
                      timestamp: new Date(),
                    };

                    this.chatHistory = [...this.chatHistory, newMessage];
                  }
                }

                await tick();
              }

              // 完了フラグが立っている場合
              if (parsed.done) {
                console.log('Streaming done:', parsed);

                if (parsed.usage && parsed.usage.totalTokens !== undefined && parsed.usage.totalTokens > 0) {
                  // 使用量データがある場合は保存
                  this.lastUsage = {
                    inputTokens: parsed.usage.inputTokens,
                    outputTokens: parsed.usage.outputTokens,
                    totalTokens: parsed.usage.totalTokens,
                  };
                } else {
                  // 使用量がない場合はnullに設定
                  this.lastUsage = null;
                }

                // threadIdを保存
                if (parsed.threadId) {
                  this.currentThreadId = parsed.threadId;
                }

                // レスポンスメッセージがある場合はfunction callをチェック
                if (parsed.response?.messages && parsed.response.messages.length > 0) {
                  const lastMessage = parsed.response.messages[parsed.response.messages.length - 1];

                  // contentからテキストとfunction callを抽出
                  const extracted = this.extractFunctionCallFromContent(lastMessage.data);

                  // interrupted = trueかつfunction callがある場合
                  if (parsed.interrupted && extracted.functionCalls.length > 0) {
                    // function callsに初期状態を設定
                    const functionCallsWithStatus: FunctionCall[] = extracted.functionCalls.map((fc) => ({
                      ...fc,
                      status: 'pending',
                    }));

                    // function callメッセージを作成
                    const functionCallMessage: ChatMessage = {
                      id: this.generateId(),
                      type: 'function-call',
                      content: functionCallsWithStatus,
                      timestamp: new Date(),
                    };

                    // function callメッセージをチャット履歴に追加
                    this.chatHistory = [...this.chatHistory, functionCallMessage];

                    // 自動承認対象のツールが含まれているかチェック
                    const hasAutoApproveTools = extracted.functionCalls.some((fc) => this.autoApproveTools.includes(fc.name));

                    // すべてのfunction callが自動承認対象の場合はそのまま承認
                    if (hasAutoApproveTools && extracted.functionCalls.every((fc) => this.autoApproveTools.includes(fc.name))) {
                      const pendingCall: PendingFunctionCall = {
                        id: this.generateId(),
                        messageId: functionCallMessage.id,
                        functionCalls: functionCallsWithStatus,
                        timestamp: new Date(),
                      };

                      // 承認なしで実行
                      await this.approveFunctionCall(pendingCall);
                    } else {
                      // 保留中のFunction Callを設定（ユーザー承認待ち）
                      this.pendingFunctionCall = {
                        id: this.generateId(),
                        messageId: functionCallMessage.id,
                        functionCalls: functionCallsWithStatus,
                        timestamp: new Date(),
                      };
                    }
                  }
                }

                return;
              }
            } catch (e) {
              console.warn('ストリーミングデータのパースに失敗:', data, e);

              // JSONパースが成功している場合、エラー情報を抽出
              try {
                const parsed = JSON.parse(data) as ChatStreamResponse;
                if (parsed.error || parsed.message) {
                  const errorMessage = parsed.error && parsed.message
                    ? `${parsed.error}: ${parsed.message}`
                    : (parsed.error || parsed.message || '不明なエラー');
                  this.error = errorMessage;
                  return; // ストリーミング処理を終了
                }
              } catch {
                // JSON パースに失敗した場合は元のエラーを使用
              }

              // その他のエラーの場合は再スロー
              throw e;
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  /**
   * アシスタントメッセージ更新
   */
  private updateAssistantMessage(messageId: string, content: string): void {
    this.chatHistory = this.chatHistory.map((msg) =>
      msg.id === messageId
        ? { ...msg, content }
        : msg
    );
  }

  /**
   * ID生成
   */
  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substring(2);
  }

  /**
   * エラークリア
   */
  clearError(): void {
    this.error = null;
  }

  /**
   * チャット履歴をクリア
   */
  clearChatHistory(): void {
    this.chatHistory = [];
    this.currentThreadId = null;
    this.pendingFunctionCall = null;
    this.lastUsage = null; // 使用量もリセット
  }

  /**
   * 入力をクリア
   */
  clearInput(): void {
    this.input = '';
  }
}

// シングルトンインスタンス
export const assistantStore = new AssistantStore();
