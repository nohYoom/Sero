import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/* Markdown renderer, code-split out of the initial chunk: it is only
   needed once Dot starts replying, so App lazy-loads it (and preloads it
   on idle / on send). Visuals and behaviour are unchanged. */

/* Streaming reveal: wrap each newly rendered word in a span so CSS can
   blur-rise it into place. Existing words keep the same tree position, so
   React reuses their DOM nodes and their animation does not restart.
   Only the tail is wrapped: on a long reply, words older than the last
   STREAM_WORD_TAIL render as plain text, so the span count (and the
   will-change/filter layers they create) stays bounded no matter how
   long the reply gets. A word leaves the tail only after ~48 newer words
   have streamed in — at the demo/real streaming pace that is well past
   its 640ms blur-rise, so dropping its span is not visible. */
const STREAM_WORD_TAIL = 24;

function rehypeStreamWords() {
  type HastNode = {
    type: string;
    tagName?: string;
    value?: string;
    properties?: Record<string, unknown>;
    children?: HastNode[];
  };
  const countWords = (node: HastNode, parentTag = ''): number => {
    if (!node.children) return 0;
    let n = 0;
    for (const child of node.children) {
      if (child.type === 'text' && child.value?.trim() && parentTag !== 'code' && parentTag !== 'pre') {
        n += child.value.split(/\s+/).filter(Boolean).length;
      } else {
        n += countWords(child, child.tagName ?? parentTag);
      }
    }
    return n;
  };
  return (tree: HastNode) => {
    // Words before this index render plain; the last STREAM_WORD_TAIL wrap.
    let skip = Math.max(0, countWords(tree) - STREAM_WORD_TAIL);
    const visit = (node: HastNode, parentTag = '') => {
      if (!node.children) return;
      const next: HastNode[] = [];
      for (const child of node.children) {
        if (child.type === 'text' && child.value?.trim() && parentTag !== 'code' && parentTag !== 'pre') {
          for (const token of child.value.split(/(\s+)/)) {
            if (!token) continue;
            if (/^\s+$/.test(token)) {
              next.push({ type: 'text', value: token });
            } else if (skip > 0) {
              skip -= 1;
              next.push({ type: 'text', value: token });
            } else {
              next.push({
                type: 'element', tagName: 'span',
                properties: { className: ['stream-word'] },
                children: [{ type: 'text', value: token }],
              });
            }
          }
        } else {
          visit(child, child.tagName ?? parentTag);
          next.push(child);
        }
      }
      node.children = next;
    };
    visit(tree);
  };
}

export default function Markdown({ text }: { text: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeStreamWords]}>
      {text}
    </ReactMarkdown>
  );
}
