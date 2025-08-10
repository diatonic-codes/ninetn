/**
 * 日付フォーマット関数
 * 日付を読みやすい形式に変換する
 */

/**
 * 日付を '2025年5月11日 14:30' 形式にフォーマット
 * @param date フォーマットする日付（Date型またはISOフォーマット文字列）
 */
export function formatDate(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date);

  if (isNaN(d.getTime())) {
    return '無効な日付';
  }

  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, '0');

  return `${year}年${month}月${day}日 ${hours}:${minutes}`;
}

/**
 * 日付を相対時間形式（例：「3分前」など）にフォーマット
 * @param date フォーマットする日付
 */
export function formatRelativeTime(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date);

  if (isNaN(d.getTime())) {
    return '無効な日付';
  }

  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) {
    return 'たった今';
  } else if (diffMin < 60) {
    return `${diffMin}分前`;
  } else if (diffHour < 24) {
    return `${diffHour}時間前`;
  } else if (diffDay < 7) {
    return `${diffDay}日前`;
  } else {
    return formatDate(d);
  }
}
