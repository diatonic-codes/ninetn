import { v4 as uuidv4 } from 'uuid';
import type { BaseMessage, StoredMessage } from '@langchain/core/messages';
import { HumanMessage, RemoveMessage, isHumanMessage, trimMessages } from '@langchain/core/messages';
import { createReactAgent } from '@langchain/langgraph/prebuilt';
import { tool } from '@langchain/core/tools';
import type { RunnableConfig } from '@langchain/core/runnables';
import type { StateSnapshot, StreamMode } from '@langchain/langgraph';
import type { BaseLanguageModel } from '@langchain/core/language_models/base';

export type Tool = ReturnType<typeof tool>;

export interface ChatReturn {
  response: { messages: BaseMessage[] };
  threadId: string;
}

export interface ChatStreamReturn {
  chunk?: StoredMessage;
  response?: { messages: StoredMessage[]; llmInputMessages?: StoredMessage[] };
  threadId?: string;
  done?: boolean;
  interrupted?: boolean;
}

export interface LLMClientConfig {
  id: string;
  apiKey: string;
  modelName: string;
  endpoint?: string;
  systemMessage?: string;
  maxInputTokens?: number;
  maxOutputTokens?: number;
  tools?: Tool[];
  timeout?: number;
  settings: Record<string, any>;
}

export abstract class BaseLLMClient {
  protected config: LLMClientConfig;
  protected agent: ReturnType<typeof createReactAgent>;

  constructor(config: LLMClientConfig) {
    this.config = config;
    this.agent = this.initializeAgent();
  }

  get id(): string {
    return this.config.id;
  }

  protected abstract initializeAgent(): ReturnType<typeof createReactAgent>;

  /**
   * チャットメッセージを送信し、応答を取得する
   * @param input ユーザーの入力メッセージ
   * @param options オプション（threadIdなど）
   * @returns チャットの応答
   */
  async chat(input: string | null, options: { threadId?: string } = {}): Promise<ChatReturn> {
    const threadId = options.threadId || uuidv4();

    try {
      const runnableConfig = {
        configurable: {
          thread_id: threadId,
          streamMode: ['values', 'messages'],
        },
      };

      const response = input
        ? await this.agent.invoke(
          { messages: [new HumanMessage(input)] },
          runnableConfig,
        )
        : await this.agent.invoke(null, runnableConfig);

      return {
        response: response as { messages: BaseMessage[] },
        threadId,
      };
    } catch (error) {
      console.error('Error in chat:', error);
      throw new Error(`Failed to generate response: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * ストリーミングでチャットメッセージを送信し、リアルタイムで応答を取得する
   * @param input ユーザーの入力メッセージ
   * @param options オプション（threadId、checkpointIdなど）
   * @returns チャットストリームの応答
   */
  async *chatStream(
    input: string | null,
    options: { threadId?: string; checkpointId?: string } = {},
  ): AsyncGenerator<ChatStreamReturn, void, unknown> {
    const threadId = options.threadId || uuidv4();

    try {
      const runnableConfig = {
        configurable: {
          thread_id: threadId,
          ...(options.checkpointId ? { checkpoint_id: options.checkpointId } : {}),
        },
        streamMode: ['values', 'messages', 'updates'] as StreamMode[],
      };

      const stream = input
        ? await this.agent.stream({ messages: [new HumanMessage(input)] }, runnableConfig)
        : await this.agent.stream(null, runnableConfig);

      let response: { messages: StoredMessage[]; llmInputMessages?: StoredMessage[] } | undefined;
      let interrupted = false;

      for await (const chunk of stream) {
        console.log('Received chunk:', chunk);
        if (chunk[0] === 'messages') {
          yield {
            chunk: (chunk[1][0] as BaseMessage).toDict(),
            done: false,
            interrupted: false,
          };
        } else if (chunk[0] === 'values') {
          if (chunk[1].__interrupt__) {
            continue; // 中断フラグが立っている場合はスキップ
          }
          const chunkData = chunk[1] as { messages: BaseMessage[]; llmInputMessages?: BaseMessage[] };
          response = {
            messages: chunkData.messages.map((msg) => msg.toDict()),
            ...(chunkData.llmInputMessages && { llmInputMessages: chunkData.llmInputMessages.map((msg) => msg.toDict()) }),
          };
        } else if (chunk[0] === 'updates') {
          if (chunk[1].__interrupt__) {
            interrupted = true;
          }
        }
      }

      // 最後のチャンクで完了を示す
      yield {
        response,
        threadId,
        done: true,
        interrupted,
      };
    } catch (error) {
      console.error('Error in chat stream:', error);
      throw new Error(`Failed to generate streaming response: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * 指定されたコンフィグの状態履歴を取得する
   * @param config 実行時コンフィグ
   * @returns 状態履歴のスナップショット配列
   */
  async getStateHistory(config: RunnableConfig): Promise<StateSnapshot[]> {
    const stateHistory: StateSnapshot[] = [];
    const states = await this.agent.getStateHistory(config);

    for await (const state of states) {
      stateHistory.push(state);
    }

    return stateHistory;
  }

  /**
   * 指定されたスレッドの過去の状態から再実行を行う（非ストリーミング版）
   * @param threadId スレッドID
   * @param newContent 新しい内容（nullの場合は既存の内容で再実行）
   * @returns チャットの応答
   */
  async replay(threadId: string, newContent: string | null = null): Promise<ChatReturn> {
    const updatedConfig = await this.prepareReplayConfig(threadId, newContent);

    // 更新されたステートから再実行（非ストリーミング）
    return this.chat(null, {
      threadId: updatedConfig.configurable!.thread_id,
    });
  }

  /**
   * 指定されたスレッドの過去の状態から再実行を行う
   * @param threadId スレッドID
   * @param newContent 新しい内容（nullの場合は既存の内容で再実行）
   * @returns チャットストリームの応答
   */
  async replayStream(threadId: string, newContent: string | null = null) {
    const updatedConfig = await this.prepareReplayConfig(threadId, newContent);

    // 更新されたステートから再実行（ストリーミング）
    return this.chatStream(null, {
      threadId: updatedConfig.configurable!.thread_id,
      checkpointId: updatedConfig.configurable!.checkpoint_id,
    });
  }

  /**
   * リプレイのための共通準備処理
   * @param threadId スレッドID
   * @param newContent 新しい内容（nullの場合は既存の内容で再実行）
   * @returns 更新されたコンフィグ
   */
  private async prepareReplayConfig(threadId: string, newContent: string | null): Promise<RunnableConfig> {
    try {
      const states = await this.getStateHistory({ configurable: { thread_id: threadId } });

      if (states.length === 0) {
        throw new Error('No state history found for the given thread ID');
      }

      // HumanMessageが最後のメッセージの状態を探す
      let targetState = states[0];
      for (const state of states) {
        if (state.values.messages && state.values.messages.length > 0) {
          const lastMessage = state.values.messages[state.values.messages.length - 1];
          if (isHumanMessage(lastMessage)) {
            targetState = state;
            break;
          }
        }
      }

      const messages = targetState.values.messages;
      if (!messages || messages.length === 0) {
        throw new Error('No messages found in the target state');
      }

      // newContentがnullでない場合、最後のHumanMessageを削除して新しいメッセージを追加
      const updatedConfig = newContent
        ? await this.agent.updateState(
          targetState.config,
          {
            messages: [
              new RemoveMessage({ id: messages[messages.length - 1].id }),
              new HumanMessage(newContent),
            ],
          },
        )
        : targetState.config;

      if (!updatedConfig?.configurable) {
        throw new Error('Failed to update state with new content');
      }

      return updatedConfig;
    } catch (error) {
      console.error('Error in prepareReplayConfig:', error);
      throw new Error(`Failed to prepare replay config: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}

/**
 * メッセージをトリミングするためのpreModelフックを作成する
 * @param options トリミングオプション
 * @param options.tokenCounter トークンカウンター（関数またはLanguageModel）
 * @param options.maxTokens 最大トークン数（デフォルト: 8092）
 * @returns preModelフック関数
 */
export function createMessageTrimmerHook({
  tokenCounter,
  maxTokens = 8092,
}: {
  tokenCounter:
    | ((messages: BaseMessage[]) => number)
    | ((messages: BaseMessage[]) => Promise<number>)
    | BaseLanguageModel;
  maxTokens?: number;
}) {
  return async (state: { messages: BaseMessage[] }) => {
    const trimmedMessages = await trimMessages(
      state.messages,
      {
        maxTokens,
        tokenCounter,
        strategy: 'last',
        endOn: ['human', 'tool'],
        includeSystem: true,
      },
    );

    return {
      llmInputMessages: trimmedMessages,
    };
  };
}
