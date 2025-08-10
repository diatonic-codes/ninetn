/**
 * AssistantExecution Repository
 * AIアシスタントの実行履歴を管理するリポジトリ
 */
import { prisma } from '$lib/services/db/client';
import type { BaseRepository, FindManyOptions, TransactionContext } from './base-repository';
import type { AssistantExecution, Prisma } from '@prisma/client';

/**
 * AssistantExecution Repository実装
 */
export class AssistantExecutionRepository implements BaseRepository<AssistantExecution> {
  /**
   * 新しいAssistantExecutionを作成
   */
  async create(data: Omit<AssistantExecution, 'id' | 'createdAt' | 'updatedAt'>, context?: TransactionContext): Promise<AssistantExecution> {
    const client = context?.tx || prisma;

    // Prismaの型要件を満たすように変換
    const { llmId, ...baseData } = data;
    const createData: Prisma.AssistantExecutionCreateInput = {
      ...baseData,
      // JSON フィールドの null → undefined 変換
      parameters: data.parameters === null ? undefined : data.parameters as Prisma.InputJsonValue,
      memoReferences: data.memoReferences === null ? undefined : data.memoReferences as Prisma.InputJsonValue,
      request: data.request === null ? undefined : data.request as Prisma.InputJsonValue,
      response: data.response === null ? undefined : data.response as Prisma.InputJsonValue,
      generationSettings: data.generationSettings === null ? undefined : data.generationSettings as Prisma.InputJsonValue,
      // リレーション
      llm: {
        connect: { id: llmId },
      },
    };

    return client.assistantExecution.create({
      data: createData,
    });
  }

  /**
   * IDでAssistantExecutionを検索
   */
  async findById(id: string, context?: TransactionContext): Promise<AssistantExecution | null> {
    const client = context?.tx || prisma;
    return client.assistantExecution.findUnique({
      where: { id },
      include: {
        llm: true,
      },
    });
  }

  /**
   * すべてのAssistantExecutionを取得
   */
  async findAll(context?: TransactionContext): Promise<AssistantExecution[]> {
    const client = context?.tx || prisma;
    return client.assistantExecution.findMany({
      include: {
        llm: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * 条件に一致するAssistantExecutionを検索
   */
  async findMany(criteria: Partial<AssistantExecution>, options?: FindManyOptions, context?: TransactionContext): Promise<AssistantExecution[]> {
    const client = context?.tx || prisma;
    return client.assistantExecution.findMany({
      where: criteria as Prisma.AssistantExecutionWhereInput,
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy as Prisma.AssistantExecutionOrderByWithRelationInput,
      include: options?.include as Prisma.AssistantExecutionInclude,
    });
  }

  /**
   * AssistantExecutionを更新
   */
  async update(
    id: string,
    data: Partial<Omit<AssistantExecution, 'id' | 'createdAt' | 'updatedAt'>>,
    context?: TransactionContext,
  ): Promise<AssistantExecution> {
    const client = context?.tx || prisma;

    // Prismaの型要件を満たすように変換
    const updateData: Prisma.AssistantExecutionUpdateInput = {};

    // 基本フィールド
    if (data.rawInput !== undefined) updateData.rawInput = data.rawInput;
    if (data.inputTokens !== undefined) updateData.inputTokens = data.inputTokens;
    if (data.outputTokens !== undefined) updateData.outputTokens = data.outputTokens;
    if (data.totalTokens !== undefined) updateData.totalTokens = data.totalTokens;
    if (data.executionTimeMs !== undefined) updateData.executionTimeMs = data.executionTimeMs;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.errorMessage !== undefined) updateData.errorMessage = data.errorMessage;

    // JSON フィールド
    if (data.parameters !== undefined) {
      updateData.parameters = data.parameters === null ? undefined : data.parameters as Prisma.InputJsonValue;
    }
    if (data.memoReferences !== undefined) {
      updateData.memoReferences = data.memoReferences === null ? undefined : data.memoReferences as Prisma.InputJsonValue;
    }
    if (data.request !== undefined) {
      updateData.request = data.request === null ? undefined : data.request as Prisma.InputJsonValue;
    }
    if (data.response !== undefined) {
      updateData.response = data.response === null ? undefined : data.response as Prisma.InputJsonValue;
    }
    if (data.generationSettings !== undefined) {
      updateData.generationSettings = data.generationSettings === null ? undefined : data.generationSettings as Prisma.InputJsonValue;
    }

    // リレーション
    if (data.llmId !== undefined) {
      updateData.llm = { connect: { id: data.llmId } };
    }

    return client.assistantExecution.update({
      where: { id },
      data: updateData,
    });
  }

  /**
   * AssistantExecutionを削除
   */
  async delete(id: string, context?: TransactionContext): Promise<AssistantExecution> {
    const client = context?.tx || prisma;
    return client.assistantExecution.delete({
      where: { id },
    });
  }

  /**
   * 複数のAssistantExecutionを作成
   */
  async createMany(dataList: Array<Omit<AssistantExecution, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<AssistantExecution[]> {
    const results: AssistantExecution[] = [];

    for (const data of dataList) {
      const result = await this.create(data, context);
      results.push(result);
    }

    return results;
  }

  /**
   * 条件に一致する複数のAssistantExecutionを更新
   */
  async updateMany(
    criteria: Partial<AssistantExecution>,
    data: Partial<Omit<AssistantExecution, 'id' | 'createdAt' | 'updatedAt'>>,
    context?: TransactionContext,
  ): Promise<number> {
    const client = context?.tx || prisma;
    const result = await client.assistantExecution.updateMany({
      where: criteria as Prisma.AssistantExecutionWhereInput,
      data: data as Prisma.AssistantExecutionUpdateManyMutationInput,
    });
    return result.count;
  }

  /**
   * 条件に一致する複数のAssistantExecutionを削除
   */
  async deleteMany(criteria: Partial<AssistantExecution>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    const result = await client.assistantExecution.deleteMany({
      where: criteria as Prisma.AssistantExecutionWhereInput,
    });
    return result.count;
  }

  /**
   * AssistantExecutionの件数を取得
   */
  async count(criteria?: Partial<AssistantExecution>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    return client.assistantExecution.count({
      where: criteria as Prisma.AssistantExecutionWhereInput,
    });
  }

  // === カスタムメソッド ===

  /**
   * ステータスでAssistantExecutionを検索
   */
  async findByStatus(status: string, context?: TransactionContext): Promise<AssistantExecution[]> {
    const client = context?.tx || prisma;
    return client.assistantExecution.findMany({
      where: { status },
      include: {
        llm: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}

// シングルトンインスタンス
export const assistantExecutionRepository = new AssistantExecutionRepository();
