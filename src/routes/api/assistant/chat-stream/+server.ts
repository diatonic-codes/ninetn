import { type RequestHandler, json } from '@sveltejs/kit';
import type { BaseLLMClient } from '$lib/services/assistant/llm/client';
import { LLMClientFactory } from '$lib/services/assistant/llm/client-factory';
import { getAllTools } from '$lib/services/assistant/tools';
import { llmRepository } from '$lib/services/db/repository';
import { assistantExecutionRepository } from '$lib/services/db/repository/assistant-execution-repository';
import { toolContextManager, type ToolContext } from '$lib/services/assistant/tool-context';
import { apiKeyStorage } from '$lib/services/server-api-key-storage';

let llmClient: BaseLLMClient | null = null;

/**
 * ストリーミングテキスト生成リクエスト
 * Server-Sent Events (SSE) を使用してストリーミング応答を返す
 */
export const POST: RequestHandler = async ({ request }) => {
  try {
    // リクエストボディからmessageInput、llmId、contextを取得
    const requestData = await request.json();
    const { messageInput, llmId, threadId, checkpointId, context } = requestData;

    if (typeof messageInput !== 'string' && messageInput !== null) {
      return json({ error: 'messageInput must be a string or null' }, { status: 400 });
    }

    if (!llmId) {
      return json({ error: 'llmId is required' }, { status: 400 });
    }

    // 指定されたモデルIDでモデルを検索
    const model = await llmRepository.findById(llmId);
    if (!model) {
      return json({ error: `Specified model ID not found: ${llmId}` }, { status: 404 });
    }

    // APIキーをストレージから取得
    let apiKey: string | null = null;
    if (model.apiKeyName) {
      apiKey = await apiKeyStorage.getAPIKey(model.apiKeyName);

      if (!apiKey) {
        return json({
          error: `API key '${model.apiKeyName}' not found in storage. Please configure the API key in settings.`,
          success: false,
        }, { status: 400 });
      }
    } else {
      return json({
        error: 'No API key name configured for this LLM model',
        success: false,
      }, { status: 400 });
    }

    // LLMクライアントを生成
    if (!llmClient || llmClient.id !== llmId) {
      llmClient = LLMClientFactory.createClient({
        model,
        apiKey,
        tools: await getAllTools(toolContextManager) as any, // 型の不一致を回避
      });
    }

    // コンテキストを設定してストリーミング処理を実行
    const toolContext: ToolContext = context || {};

    return await toolContextManager.runWithContext(toolContext, async () => {
      // SSEストリームを作成
      const encoder = new TextEncoder(); // ストリーム開始
      const stream = new ReadableStream({
        async start(controller) {
          try {
            // 実行開始時間を記録
            const executionStartTime = Date.now();

            // 非同期ジェネレータを生成
            const chatStream = llmClient!.chatStream(messageInput, {
              threadId,
              checkpointId,
            });

            try {
              // 非同期ジェネレータからチャンク単位でデータを逐次処理
              for await (const chunk of chatStream) {
                // テキストチャンクが存在する場合
                if (chunk.chunk) {
                  // メッセージ内容をJSONとしてエンコード
                  controller.enqueue(encoder.encode(`data: ${
                    JSON.stringify({
                      chunk: chunk.chunk,
                      done: chunk.done || false,
                      interrupted: chunk.interrupted || false,
                    })
                  }\n\n`));
                }

                // 完了フラグが立っている場合
                if (chunk.done) {
                  console.log('LLM generation completed:', JSON.stringify(chunk, null, 2));
                  // 実行終了時間を記録
                  const executionEndTime = Date.now();

                  // 最後のメッセージからトークン使用量を取得
                  const lastMessage = chunk.response?.messages?.slice(-1)[0];
                  // 型チェックを回避して usage_metadata にアクセス
                  const usageMetadata = (lastMessage?.data as any)?.usage_metadata;
                  const inputTokens = usageMetadata?.input_tokens || 0;
                  const outputTokens = usageMetadata?.output_tokens || 0;
                  const totalTokens = usageMetadata?.total_tokens || inputTokens + outputTokens;

                  // AssistantExecutionレコードを作成
                  await assistantExecutionRepository.create({
                    llmId,
                    rawInput: messageInput || '',
                    parameters: {},
                    memoReferences: [],
                    request: null,
                    response: chunk.response ? JSON.stringify(chunk.response) : null,
                    inputTokens,
                    outputTokens,
                    totalTokens,
                    executionTimeMs: executionEndTime - executionStartTime,
                    status: chunk.interrupted ? 'interrupted' : 'success',
                    errorMessage: null,
                    generationSettings: null,
                  });

                  // 完了ステータスを送信
                  controller.enqueue(encoder.encode(`data: ${
                    JSON.stringify({
                      response: chunk.response,
                      threadId: chunk.threadId,
                      done: true,
                      interrupted: chunk.interrupted,
                      usage: {
                        inputTokens,
                        outputTokens,
                        totalTokens,
                      },
                    })
                  }\n\n`));

                  // ストリームを閉じる
                  controller.close();
                }
              }
            } catch (streamErr) {
              console.error('Stream processing error:', streamErr);
              controller.enqueue(encoder.encode(`data: ${
                JSON.stringify({
                  error: 'Stream processing error',
                  message: streamErr instanceof Error ? streamErr.message : 'Unknown error',
                })
              }\n\n`));
              controller.close();
            }
          } catch (error) {
            console.error('Error during LLM generation:', error);
            controller.enqueue(encoder.encode(`data: ${
              JSON.stringify({
                error: 'LLM generation error',
                message: error instanceof Error ? error.message : 'Unknown error',
              })
            }\n\n`));
            controller.close();
          }
        },
      });

      // SSEレスポンスを返す
      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      });
    });
  } catch (err) {
    console.error('Error in chat stream:', err);
    return json({ error: 'Internal server error' }, { status: 500 });
  }
};
