import type { Prisma } from '@prisma/client';

// 組み込みプロンプトテンプレートの定義（? 記法、即時展開）
export const builtinTemplates: Prisma.PromptTemplateCreateInput[] = [
  {
    name: 'translate',
    expandedText: '次の文章を{lang}に翻訳してください：\n{text}',
    isBuiltIn: true,
  },
  {
    name: 'rememo',
    expandedText: '以下の指示に従ってID: {memo_id}のReMemoを作成してください：\n{instruction}',
    isBuiltIn: true,
  },
];
