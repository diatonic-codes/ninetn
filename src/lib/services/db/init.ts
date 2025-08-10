import { prisma } from './client';
import { UserRepository, PromptTemplateRepository, PromptSnippetRepository } from './repository';
import { builtinTemplates } from '../assistant/builtin-templates';
import { builtinSnippets } from '../assistant/builtin-snippets';

/**
 * データベースの初期化とシードデータの挿入を行う
 * アプリケーション起動時に実行される
 */
export async function initializeDatabase(): Promise<void> {
  try {
    // データベース接続テスト
    await prisma.$connect();
    console.log('✅ データベース接続に成功しました');

    // 初期ユーザーの作成（デフォルトユーザーがない場合）
    const userRepository = new UserRepository();
    const userCount = await userRepository.count();

    if (userCount === 0) {
      await createDefaultUser(userRepository);
    }

    // 組み込みプロンプトテンプレート・スニペットの初期化
    await initializeBuiltinTemplates();
    await initializeBuiltinSnippets();
  } catch (error) {
    console.error('❌ データベース初期化エラー:', error);
    throw error;
  }
}

/**
 * デフォルトユーザーの作成
 */
async function createDefaultUser(userRepository: UserRepository): Promise<void> {
  try {
    const defaultUser = await userRepository.create({
      name: 'ユーザー',
      settings: {},
    });

    console.log('✅ デフォルトユーザーを作成しました:', defaultUser.id);
  } catch (error) {
    console.error('❌ デフォルトユーザー作成エラー:', error);
    throw error;
  }
}

/**
 * 組み込みプロンプトテンプレートの初期化
 */
async function initializeBuiltinTemplates(): Promise<void> {
  try {
    const templateRepository = new PromptTemplateRepository();

    for (const template of builtinTemplates) {
      await templateRepository.upsertByName(template.name, template);
    }

    console.log(`✅ 組み込みプロンプトテンプレートを初期化しました (${builtinTemplates.length}個)`);
  } catch (error) {
    console.error('❌ 組み込みプロンプトテンプレート初期化エラー:', error);
    throw error;
  }
}

/**
 * 組み込みプロンプトスニペットの初期化
 */
async function initializeBuiltinSnippets(): Promise<void> {
  try {
    const snippetRepository = new PromptSnippetRepository();

    for (const snippet of builtinSnippets) {
      await snippetRepository.upsertByName(snippet.name, snippet);
    }

    console.log(`✅ 組み込みプロンプトスニペットを初期化しました (${builtinSnippets.length}個)`);
  } catch (error) {
    console.error('❌ 組み込みプロンプトスニペット初期化エラー:', error);
    throw error;
  }
}
