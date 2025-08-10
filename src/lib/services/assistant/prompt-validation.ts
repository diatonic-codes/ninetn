/**
 * プロンプトテンプレート・スニペット用のバリデーションとサニタイゼーション
 */

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

/**
 * HTMLエスケープ処理
 */
export function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return text.replace(/[&<>"']/g, (m) => map[m]);
}

/**
 * プロンプトテンプレート名のバリデーション
 */
export function validateTemplateName(name: string): ValidationResult {
  const trimmedName = name.trim();

  if (!trimmedName) {
    return { isValid: false, error: '名前は必須です' };
  }

  if (trimmedName.length > 50) {
    return { isValid: false, error: '名前は50文字以内で入力してください' };
  }

  if (trimmedName.length < 2) {
    return { isValid: false, error: '名前は2文字以上で入力してください' };
  }

  // 英数字、ハイフン、アンダースコアのみ許可
  if (!/^[a-zA-Z0-9_-]+$/.test(trimmedName)) {
    return { isValid: false, error: '名前には英数字、ハイフン、アンダースコアのみ使用できます' };
  }

  // 予約語のチェック
  const reservedWords = ['admin', 'system', 'root', 'default', 'builtin'];
  if (reservedWords.includes(trimmedName.toLowerCase())) {
    return { isValid: false, error: 'この名前は予約されているため使用できません' };
  }

  return { isValid: true };
}

/**
 * プロンプトスニペット名のバリデーション
 */
export function validateSnippetName(name: string): ValidationResult {
  // テンプレート名と同じルールを適用
  return validateTemplateName(name);
}

/**
 * 展開テキストのバリデーション
 */
export function validateExpandedText(text: string): ValidationResult {
  const trimmedText = text.trim();

  if (!trimmedText) {
    return { isValid: false, error: '展開テキストは必須です' };
  }

  if (trimmedText.length > 5000) {
    return { isValid: false, error: '展開テキストは5000文字以内で入力してください' };
  }

  // 潜在的に危険なHTMLタグのチェック
  const dangerousTags = /<(script|iframe|object|embed|form|input|button|link|style)[^>]*>/i;
  if (dangerousTags.test(trimmedText)) {
    return { isValid: false, error: '危険なHTMLタグが含まれています' };
  }

  return { isValid: true };
}

/**
 * カテゴリのバリデーション
 */
export function validateCategory(category: string | null | undefined): ValidationResult {
  if (!category || category.trim() === '') {
    return { isValid: true }; // カテゴリはオプションなので空でもOK
  }

  const trimmedCategory = category.trim();

  if (trimmedCategory.length > 100) {
    return { isValid: false, error: 'カテゴリは100文字以内で入力してください' };
  }

  // 基本的な文字のみ許可（日本語、英数字、スペース、一部記号）
  if (!/^[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF\u3400-\u4DBFa-zA-Z0-9\s\-_()（）]+$/.test(trimmedCategory)) {
    return { isValid: false, error: 'カテゴリに使用できない文字が含まれています' };
  }

  return { isValid: true };
}

/**
 * プレースホルダー名のバリデーション
 */
export function validatePlaceholderName(placeholder: string): ValidationResult {
  const trimmedPlaceholder = placeholder.trim();

  if (!trimmedPlaceholder) {
    return { isValid: false, error: 'プレースホルダー名は必須です' };
  }

  if (trimmedPlaceholder.length > 30) {
    return { isValid: false, error: 'プレースホルダー名は30文字以内で入力してください' };
  }

  // 英数字、アンダースコアのみ許可
  if (!/^[a-zA-Z0-9_]+$/.test(trimmedPlaceholder)) {
    return { isValid: false, error: 'プレースホルダー名には英数字とアンダースコアのみ使用できます' };
  }

  // 数字で始まることを禁止
  if (/^[0-9]/.test(trimmedPlaceholder)) {
    return { isValid: false, error: 'プレースホルダー名は数字で始めることはできません' };
  }

  return { isValid: true };
}

/**
 * テキストのサニタイゼーション
 */
export function sanitizeText(text: string): string {
  // 基本的なHTMLエスケープ
  let sanitized = escapeHtml(text.trim());

  // 連続する空白文字を正規化
  sanitized = sanitized.replace(/\s+/g, ' ');

  // 改行文字の正規化
  sanitized = sanitized.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  return sanitized;
}

/**
 * 展開テキスト内のプレースホルダーをバリデーション
 */
export function validatePlaceholdersInText(text: string): ValidationResult {
  const placeholderRegex = /\{([^}]+)\}/g;
  const placeholders: string[] = [];
  let match;

  while ((match = placeholderRegex.exec(text)) !== null) {
    const placeholderName = match[1];

    // 各プレースホルダー名をバリデーション
    const validation = validatePlaceholderName(placeholderName);
    if (!validation.isValid) {
      return { isValid: false, error: `プレースホルダー "{${placeholderName}}" が無効です: ${validation.error}` };
    }

    placeholders.push(placeholderName);
  }

  // 重複チェック
  const uniquePlaceholders = new Set(placeholders);
  if (placeholders.length !== uniquePlaceholders.size) {
    return { isValid: false, error: '重複するプレースホルダーが含まれています' };
  }

  // プレースホルダー数の制限
  if (placeholders.length > 10) {
    return { isValid: false, error: 'プレースホルダーは10個以内で指定してください' };
  }

  return { isValid: true };
}

/**
 * プロンプトテンプレート全体のバリデーション
 */
export function validatePromptTemplate(data: {
  name: string;
  expandedText: string;
  category?: string | null;
}): ValidationResult {
  // 名前のバリデーション
  const nameValidation = validateTemplateName(data.name);
  if (!nameValidation.isValid) {
    return nameValidation;
  }

  // 展開テキストのバリデーション
  const textValidation = validateExpandedText(data.expandedText);
  if (!textValidation.isValid) {
    return textValidation;
  }

  // プレースホルダーのバリデーション
  const placeholderValidation = validatePlaceholdersInText(data.expandedText);
  if (!placeholderValidation.isValid) {
    return placeholderValidation;
  }

  // カテゴリのバリデーション
  const categoryValidation = validateCategory(data.category);
  if (!categoryValidation.isValid) {
    return categoryValidation;
  }

  return { isValid: true };
}

/**
 * プロンプトスニペット全体のバリデーション
 */
export function validatePromptSnippet(data: {
  name: string;
  expandedText: string;
  category?: string | null;
}): ValidationResult {
  // 名前のバリデーション
  const nameValidation = validateSnippetName(data.name);
  if (!nameValidation.isValid) {
    return nameValidation;
  }

  // 展開テキストのバリデーション
  const textValidation = validateExpandedText(data.expandedText);
  if (!textValidation.isValid) {
    return textValidation;
  }

  // カテゴリのバリデーション
  const categoryValidation = validateCategory(data.category);
  if (!categoryValidation.isValid) {
    return categoryValidation;
  }

  return { isValid: true };
}
