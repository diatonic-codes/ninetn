import { prisma } from '../client';
import type { PromptSnippet, Prisma } from '@prisma/client';
import type { BaseRepository, FindManyOptions, TransactionContext } from './base-repository';

export class PromptSnippetRepository implements BaseRepository<PromptSnippet> {
  // BaseRepositoryインターフェース実装
  async create(data: Omit<PromptSnippet, 'id' | 'createdAt' | 'updatedAt'>, context?: TransactionContext): Promise<PromptSnippet> {
    const client = context?.tx || prisma;
    return client.promptSnippet.create({
      data: data as Prisma.PromptSnippetCreateInput,
    });
  }

  async findById(id: string, context?: TransactionContext): Promise<PromptSnippet | null> {
    const client = context?.tx || prisma;
    return client.promptSnippet.findUnique({
      where: { id },
    });
  }

  async findAll(context?: TransactionContext): Promise<PromptSnippet[]> {
    const client = context?.tx || prisma;
    return client.promptSnippet.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async findMany(criteria: Partial<PromptSnippet>, options?: FindManyOptions, context?: TransactionContext): Promise<PromptSnippet[]> {
    const client = context?.tx || prisma;
    return client.promptSnippet.findMany({
      where: criteria,
      skip: options?.skip,
      take: options?.take,
      orderBy: options?.orderBy,
    });
  }

  async update(id: string, data: Partial<Omit<PromptSnippet, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<PromptSnippet> {
    const client = context?.tx || prisma;
    return client.promptSnippet.update({
      where: { id },
      data: data as Prisma.PromptSnippetUpdateInput,
    });
  }

  async delete(id: string, context?: TransactionContext): Promise<PromptSnippet> {
    const client = context?.tx || prisma;
    return client.promptSnippet.delete({
      where: { id },
    });
  }

  async createMany(dataList: Array<Omit<PromptSnippet, 'id' | 'createdAt' | 'updatedAt'>>, context?: TransactionContext): Promise<PromptSnippet[]> {
    const client = context?.tx || prisma;
    await client.promptSnippet.createMany({
      data: dataList as Prisma.PromptSnippetCreateInput[],
    });
    return this.findAll(context);
  }

  async updateMany(
    criteria: Partial<PromptSnippet>,
    data: Partial<Omit<PromptSnippet, 'id' | 'createdAt' | 'updatedAt'>>,
    context?: TransactionContext,
  ): Promise<number> {
    const client = context?.tx || prisma;
    const result = await client.promptSnippet.updateMany({
      where: criteria,
      data: data as Prisma.PromptSnippetUpdateInput,
    });
    return result.count;
  }

  async deleteMany(criteria: Partial<PromptSnippet>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    const result = await client.promptSnippet.deleteMany({
      where: criteria,
    });
    return result.count;
  }

  async count(criteria?: Partial<PromptSnippet>, context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    return client.promptSnippet.count({
      where: criteria,
    });
  }

  // 追加メソッド
  async findByName(name: string, context?: TransactionContext): Promise<PromptSnippet | null> {
    const client = context?.tx || prisma;
    return client.promptSnippet.findUnique({
      where: { name },
    });
  }

  async findBuiltins(context?: TransactionContext): Promise<PromptSnippet[]> {
    const client = context?.tx || prisma;
    return client.promptSnippet.findMany({
      where: { isBuiltIn: true },
      orderBy: { name: 'asc' },
    });
  }

  async findUserDefined(context?: TransactionContext): Promise<PromptSnippet[]> {
    const client = context?.tx || prisma;
    return client.promptSnippet.findMany({
      where: { isBuiltIn: false },
      orderBy: { name: 'asc' },
    });
  }

  async upsertByName(name: string, data: Prisma.PromptSnippetCreateInput, context?: TransactionContext): Promise<PromptSnippet> {
    const client = context?.tx || prisma;
    return client.promptSnippet.upsert({
      where: { name },
      update: {
        expandedText: data.expandedText,
        category: data.category,
        updatedAt: new Date(),
      },
      create: data,
    });
  }

  async countBuiltins(context?: TransactionContext): Promise<number> {
    const client = context?.tx || prisma;
    return client.promptSnippet.count({
      where: { isBuiltIn: true },
    });
  }
}
