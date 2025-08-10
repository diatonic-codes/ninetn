import { ChatOpenAI } from '@langchain/openai';
import { MemorySaver } from '@langchain/langgraph';
import { createReactAgent } from '@langchain/langgraph/prebuilt';
import { BaseLLMClient, type LLMClientConfig, createMessageTrimmerHook } from './client';

export class OpenAIClient extends BaseLLMClient {
  constructor(config: LLMClientConfig) {
    super(config);
  }

  /**
   * エージェントを初期化する
   */
  protected initializeAgent() {
    const config = this.config;

    if (!config.apiKey) {
      throw new Error('OpenAI API key is required');
    }

    const llm = new ChatOpenAI({
      apiKey: config.apiKey,
      model: config.modelName,
      temperature: config.settings?.temperature ?? 0.7,
      maxTokens: config.maxOutputTokens,
      topP: config.settings?.topP,
      presencePenalty: config.settings?.presencePenalty,
      frequencyPenalty: config.settings?.frequencyPenalty,
      streaming: true,
      ...(config.endpoint && { configuration: { baseURL: config.endpoint } }),
    });

    const checkpointSaver = new MemorySaver();

    const preModelHook = createMessageTrimmerHook({
      tokenCounter: llm,
      maxTokens: config.maxInputTokens ?? 8092,
    });

    const agent = createReactAgent({
      llm,
      checkpointSaver,
      tools: config.tools ?? [],
      interruptBefore: ['tools'],
      prompt: config.systemMessage ?? undefined,
      preModelHook,
    });

    return agent;
  }
}
