<script lang="ts">
import { browser } from '$app/environment';
import { marked } from 'marked';

// マークダウンオプションを設定
marked.setOptions({
  breaks: true,
  gfm: true,
});

// プロパティ定義
let { markdown = '' } = $props<{
  markdown?: string;
}>();

// マークダウン変換用の要素への参照
let markdownContainer: HTMLDivElement;

// マークダウンをHTMLに変換する関数
async function renderMarkdown(md: string) {
  if (!browser || !md || !markdownContainer) return;

  try {
    // マークダウンをHTMLに変換
    const html = await Promise.resolve(marked.parse(md));

    // markdownContainer が null でないことを再確認
    if (!markdownContainer) {
      console.warn('markdownContainer が null のため、レンダリングをスキップ');
      return;
    }

    markdownContainer.innerHTML = html;

    // リンクに target="_blank" を追加
    const links = markdownContainer.querySelectorAll('a');
    links.forEach((link) => {
      // 外部リンクに対してのみ適用
      if (link.hostname !== window.location.hostname) {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
      }

      // リンククリック時のバブリングを停止（メモ全体のクリックイベントを発火させない）
      link.addEventListener('click', (e) => e.stopPropagation());
    });
  } catch (error) {
    console.error('Markdownのレンダリングに失敗しました:', error);
    // エラーが発生した場合はプレーンテキストとして表示
    if (markdownContainer) {
      markdownContainer.textContent = md;
    }
  }
}

// マウント時またはmarkdownプロパティが変更された時にレンダリング
$effect(() => {
  if (markdownContainer) {
    renderMarkdown(markdown);
  }
});
</script>

<div class="markdown-content" bind:this={markdownContainer}></div>

<style>
.markdown-content {
  width: 100%;
  overflow-wrap: break-word;
}

/* マークダウンスタイル */
/* 最初の要素のmargin-topを0にする */
:global(.markdown-content > *:first-child) {
  margin-top: 0;
}

:global(.markdown-content h1) {
  font-size: 1.4rem;
  margin: 1rem 0 0.75rem;
}

:global(.markdown-content h2) {
  font-size: 1.3rem;
  margin: 0.9rem 0 0.7rem;
}

:global(.markdown-content h3) {
  font-size: 1.2rem;
  margin: 0.8rem 0 0.6rem;
}

:global(.markdown-content h4, .markdown-content h5, .markdown-content h6) {
  font-size: 1.1rem;
  margin: 0.7rem 0 0.5rem;
}

:global(.markdown-content p) {
  margin: 0.5rem 0;
}

:global(.markdown-content ul, .markdown-content ol) {
  padding-left: 1.5rem;
}

:global(.markdown-content ul) {
  list-style-type: disc;
}

:global(.markdown-content ul ul) {
  list-style-type: circle;
}

:global(.markdown-content ul ul ul) {
  list-style-type: disc;
}

:global(.markdown-content ul ul ul ul) {
  list-style-type: circle;
}

:global(.markdown-content ol) {
  list-style-type: decimal;
}

:global(.markdown-content li) {
  margin: 0.25rem 0;
  display: list-item;
}

:global(.markdown-content a) {
  color: #3b82f6;
  text-decoration: none;
  border-bottom: 1px solid transparent;
  transition: all 0.2s ease;
}

:global(.markdown-content a:hover) {
  color: #1d4ed8;
  border-bottom-color: #3b82f6;
  text-decoration: none;
}

:global(.markdown-content img) {
  max-width: 100%;
  height: auto;
}

:global(.markdown-content blockquote) {
  border-left: 3px solid #e5e7eb;
  padding-left: 1rem;
  margin: 0.75rem 0;
  color: #6b7280;
}

:global(.markdown-content pre) {
  background-color: #f3f4f6;
  padding: 0.75rem;
  border-radius: 0.25rem;
  overflow-x: auto;
  margin: 0.75rem 0;
}

:global(.markdown-content code) {
  font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
  font-size: 0.9em;
  padding: 0.15em 0.3em;
  border-radius: 0.2em;
  background-color: #f3f4f6;
  color: #dc2626;
}

:global(.markdown-content pre code) {
  padding: 0;
  background-color: transparent;
  color: inherit;
}

:global(.markdown-content table) {
  width: 100%;
  border-collapse: collapse;
  margin: 0.75rem 0;
}

:global(.markdown-content th) {
  background-color: #f9fafb;
  border: 1px solid #e5e7eb;
  padding: 0.5rem;
  text-align: left;
}

:global(.markdown-content td) {
  border: 1px solid #e5e7eb;
  padding: 0.5rem;
}

:global(.markdown-content tr:nth-child(even)) {
  background-color: #f9fafb;
}

:global(.markdown-content hr) {
  border: 0;
  border-top: 1px solid #e5e7eb;
  margin: 1rem 0;
}

/* ダークモード対応 */
@media (prefers-color-scheme: dark) {
  :global(.markdown-content a) {
    color: #60a5fa;
  }

  :global(.markdown-content a:hover) {
    color: #93c5fd;
    border-bottom-color: #60a5fa;
  }

  :global(.markdown-content code) {
    background-color: #374151;
    color: #f87171;
  }

  :global(.markdown-content pre) {
    background-color: #374151;
  }

  :global(.markdown-content pre code) {
    color: inherit;
  }

  :global(.markdown-content blockquote) {
    border-left-color: #4b5563;
    color: #9ca3af;
  }

  :global(.markdown-content th) {
    background-color: #374151;
    border-color: #4b5563;
  }

  :global(.markdown-content td) {
    border-color: #4b5563;
  }

  :global(.markdown-content tr:nth-child(even)) {
    background-color: #374151;
  }

  :global(.markdown-content hr) {
    border-top-color: #4b5563;
  }

  /* ダークモード時のタスクリスト */
  :global(.markdown-content input[type="checkbox"]) {
    accent-color: #10b981; /* ダークモード時のチェックマークをより明るい緑色に */
  }

  :global(.markdown-content input[type="checkbox"]:checked + *) {
    color: #6b7280; /* ダークモード時のチェック済みテキスト */
  }
}
</style>
