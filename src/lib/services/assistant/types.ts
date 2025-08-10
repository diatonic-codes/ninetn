// プロンプトテンプレート定義（? 記法、即時展開、プレースホルダー対応）
export interface PromptTemplate {
  id: string;
  name: string; // '?' を除いた名前（例: "translate"）
  expandedText: string; // 展開されるテキスト（例: "次の文章を{lang}に翻訳して：\n{text}"）
  placeholders?: string[]; // プレースホルダーのリスト（例: ["lang", "text"]）
  isBuiltIn: boolean; // ビルトインテンプレートかユーザー定義か
  category?: string; // テンプレートのカテゴリ（オプション）
}

// プロンプトスニペット定義（! 記法、遅延展開）
export interface PromptSnippet {
  id: string;
  name: string; // '!' を除いた名前（例: "summary"）
  expandedText: string; // 展開されるテキスト（例: "次のURLの内容を要約してください"）
  isBuiltIn: boolean; // ビルトインスニペットかユーザー定義か
  category?: string; // スニペットのカテゴリ（オプション）
}

// プレースホルダー処理のためのユーティリティ
export interface PlaceholderState {
  currentIndex: number;
  placeholders: string[];
  values: Record<string, string>;
}
