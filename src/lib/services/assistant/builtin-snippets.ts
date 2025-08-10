import type { Prisma } from '@prisma/client';

// 組み込みプロンプトスニペットの定義（! 記法、遅延展開）
export const builtinSnippets: Prisma.PromptSnippetCreateInput[] = [
  {
    name: 'memo',
    expandedText: '以下の指示に従ってメモを作成してください：\n',
    isBuiltIn: true,
  },
  {
    name: 'translate_ja',
    expandedText: '次のテキストを日本語に翻訳してください：\n',
    isBuiltIn: true,
  },
  {
    name: 'websum',
    expandedText: `指定された URL のページを取得し、その内容を要約したメモを作成してください。

次の手順で実行してください。
1. web_fetch ツールを使用してページを取得
2. 内容を要約
3. memo_create ツールを使用してメモを作成

メモは次のフォーマットで作成してください。
\`\`\`
**タイトル**: {タイトルを入力}
**URL**: {URL を入力}

{要約文を入力}
\`\`\`
`,
    isBuiltIn: true,
  },
];
