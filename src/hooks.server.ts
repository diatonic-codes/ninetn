import { initializeDatabase } from '$lib/services/db/init';

// データベースの初期化
try {
  initializeDatabase().then(() => {
    console.log('データベース初期化完了');
  }).catch((error) => {
    console.error('データベース初期化エラー:', error);
  });
} catch (e) {
  console.error('データベース初期化中に例外が発生しました:', e);
}
