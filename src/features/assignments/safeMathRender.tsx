import katex from 'katex';
import 'katex/dist/katex.min.css';
import { useEffect, useRef } from 'react';

const MAX_MATH_LENGTH = 1000;
const DATA_IMAGE_PATTERN = /^\s*data:image\//i;

function sanitizeMathLatex(input: string): string {
  let stripped = '';
  const source = String(input ?? '');
  for (let i = 0; i < source.length; i += 1) {
    const code = source.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      stripped += source[i];
    }
  }
  const cleaned = stripped.trim();
  if (!cleaned || DATA_IMAGE_PATTERN.test(cleaned)) return '';
  return cleaned.slice(0, MAX_MATH_LENGTH);
}

/**
 * Safe read-only KaTeX renderer for student-submitted mathematical expressions.
 * Uses KaTeX DOM rendering directly (no dangerouslySetInnerHTML) with
 * trust: false and strict macro/size caps to prevent XSS or macro bombs.
 */
export function SafeMath({
  latex,
  displayMode = false,
  className,
  fallback = '—',
}: {
  latex: string;
  displayMode?: boolean;
  className?: string;
  fallback?: string;
}) {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const sanitized = sanitizeMathLatex(latex);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    if (!sanitized) {
      node.textContent = fallback;
      return;
    }
    try {
      katex.render(sanitized, node, {
        displayMode,
        throwOnError: false,
        strict: false,
        trust: false,
        maxSize: 10,
        maxExpand: 100,
      });
    } catch {
      node.textContent = sanitized;
    }
  }, [sanitized, displayMode, fallback]);

  return (
    <span
      ref={containerRef}
      className={className ? `safe-math ${className}` : 'safe-math'}
    />
  );
}
