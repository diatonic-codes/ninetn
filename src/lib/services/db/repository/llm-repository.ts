import type { BaseRepository, FindManyOptions, TransactionContext } from './base-repository';
import { prisma } from '../client';
import type { LLM, Prisma } from '@prisma/client';

/**
 * LLMモデル用リポジトリ
 */
export class LLMRepository implements BaseRepository<LLM> {
  /**
   * 新しいLLMを作成
   */
  async create(data: Omit<LLM, 'id' | 'createdAt' | 'updatedAt'>, ctx?: TransactionContext): Promise<LLM> {
    const client = ctx?.tx || prisma;
    return client.lLM.create({
      data: data as Prisma.LLMCreateInput,
    });
  }

  /**
   * IDによるLLMの取得
   */
  async findById(id: string, ctx?: TransactionContext): Promise<LLM | null> {
    const client = ctx?.tx || prisma;
    return client.lLM.findUnique({
      where: { id },
    });
  }

  /**
   * すべてのLLMを取得
   */
  async findAll(ctx?: TransactionContext): Promise<LLM[]> {
    const client = ctx?.tx || prisma;
    return client.lLM.findMany();
  }

  /**
   * 条件に一致するLLMを取得
   */
  async findMany(criteria: Partial<LLM>, options?: FindManyOptions, ctx?: TransactionContext): Promise<LLM[]> {
    const client = ctx?.tx || prisma;
    return client.lLM.findMany({
      where: criteria as Prisma.LLMWhereInput,
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy as Prisma.LLMOrderByWithRelationInput,
      include: options?.include,
    });
  }

  /**
   * 件数をカウント
   */
  async count(criteria?: Partial<LLM>, ctx?: TransactionContext): Promise<number> {
    const client = ctx?.tx || prisma;
    return client.lLM.count({
      where: criteria as Prisma.LLMWhereInput,
    });
  }

  /**
   * LLMを更新
   */
  async update(
    id: string,
    data: Partial<Omit<LLM, 'id' | 'createdAt' | 'updatedAt'>>,
    ctx?: TransactionContext,
  ): Promise<LLM> {
    const client = ctx?.tx || prisma;
    return client.lLM.update({
      where: { id },
      data: data as Prisma.LLMUpdateInput,
    });
  }

  /**
   * LLMを削除
   */
  async delete(id: string, ctx?: TransactionContext): Promise<LLM> {
    const client = ctx?.tx || prisma;
    return client.lLM.delete({
      where: { id },
    });
  }

  /**
   * 複数のLLMを削除
   */
  async deleteMany(criteria?: Partial<LLM>, ctx?: TransactionContext): Promise<number> {
    const client = ctx?.tx || prisma;
    const result = await client.lLM.deleteMany({
      where: criteria as Prisma.LLMWhereInput,
    });
    return result.count;
  }

  /**
   * 複数LLMを作成
   */
  async createMany(dataList: Array<Omit<LLM, 'id' | 'createdAt' | 'updatedAt'>>, ctx?: TransactionContext): Promise<LLM[]> {
    const client = ctx?.tx || prisma;
    // SQLiteはcreateMany未対応なので、トランザクション内で個別に作成
    const results: LLM[] = [];

    for (const data of dataList) {
      const llm = await client.lLM.create({
        data: data as Prisma.LLMCreateInput,
      });
      results.push(llm);
    }

    return results;
  }

  /**
   * 条件に一致するLLMを一括更新
   */
  async updateMany(criteria: Partial<LLM>, data: Partial<Omit<LLM, 'id' | 'createdAt' | 'updatedAt'>>, ctx?: TransactionContext): Promise<number> {
    const client = ctx?.tx || prisma;
    const result = await client.lLM.updateMany({
      where: criteria as Prisma.LLMWhereInput,
      data: data as Prisma.LLMUpdateManyMutationInput,
    });

    return result.count;
  }

  /**
   * トランザクション実行
   */
  async transaction<T>(callback: (ctx: TransactionContext) => Promise<T>): Promise<T> {
    return prisma.$transaction(async (tx) => {
      return callback({ tx });
    });
  }
}

export const llmRepository = new LLMRepository();
