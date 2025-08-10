import type { LLM } from '@prisma/client';
import { BaseLLMClient, type LLMClientConfig, type Tool } from './client';
import { GoogleGenAIClient } from './google-genai-client';
import { OpenAIClient } from './openai-client';
import { ClaudeClient } from './claude-client';

export class LLMClientFactory {
  /**
   * LLMクライアントを生成する
   * @param model モデル情報
   * @param apiKey APIキー
   * @returns LLMクライアントインスタンス
   */
  static createClient({
    model,
    apiKey,
    tools = [],
  }: {
    model: LLM;
    apiKey: string;
    tools?: Tool[];
  }): BaseLLMClient {
    // 共通のクライアント設定を作成
    const config: LLMClientConfig = {
      id: model.id,
      apiKey,
      modelName: model.modelName,
      endpoint: model.endpoint || undefined,
      systemMessage: model.systemMessage || undefined,
      maxInputTokens: model.maxInputTokens,
      maxOutputTokens: model.maxOutputTokens,
      tools,
      settings: model.settings as Record<string, any>,
    };

    // プロバイダーに応じたクライアントを生成
    switch (model.provider) {
      case 'openai':
        return new OpenAIClient(config);
      case 'anthropic':
        return new ClaudeClient(config);
      case 'google-genai':
        return new GoogleGenAIClient(config);
      default:
        throw new Error(`Unsupported provider: ${model.provider}`);
    }
  }
}
