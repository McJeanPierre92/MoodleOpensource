'use client';

import { useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  className?: string;
}

/**
 * Editor de markdown minimalista con preview en vivo.
 * Sin librerías externas: usa un parser simple (negrita **x**, cursiva *x*,
 * títulos # ## ###, listas - y 1., links [txt](url), código `x` y bloques ```).
 * Para producción, sustituir por `react-markdown` + `remark-gfm`.
 */
export function MarkdownEditor({
  value,
  onChange,
  placeholder = 'Escribe markdown…',
  rows = 8,
  className,
}: MarkdownEditorProps) {
  const [tab, setTab] = useState<'edit' | 'preview' | 'split'>('split');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const insertAround = (before: string, after: string = before) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.substring(start, end);
    const newValue = value.substring(0, start) + before + selected + after + value.substring(end);
    onChange(newValue);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + before.length, end + before.length);
    }, 0);
  };

  const insertLinePrefix = (prefix: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    // Encontrar inicio de la línea
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const newValue = value.substring(0, lineStart) + prefix + value.substring(lineStart);
    onChange(newValue);
  };

  return (
    <div className={cn('border border-border rounded-md bg-bg-base overflow-hidden', className)}>
      <div className="flex items-center gap-1 border-b border-border bg-bg-subtle px-2 py-1">
        <button
          type="button"
          onClick={() => setTab('edit')}
          className={cn(
            'px-2 py-1 text-xs font-medium rounded',
            tab === 'edit' ? 'bg-bg-base text-text-primary' : 'text-text-muted hover:text-text-primary',
          )}
        >
          Editar
        </button>
        <button
          type="button"
          onClick={() => setTab('preview')}
          className={cn(
            'px-2 py-1 text-xs font-medium rounded',
            tab === 'preview' ? 'bg-bg-base text-text-primary' : 'text-text-muted hover:text-text-primary',
          )}
        >
          Vista previa
        </button>
        <button
          type="button"
          onClick={() => setTab('split')}
          className={cn(
            'px-2 py-1 text-xs font-medium rounded',
            tab === 'split' ? 'bg-bg-base text-text-primary' : 'text-text-muted hover:text-text-primary',
          )}
        >
          Dividido
        </button>
        <div className="ml-auto flex items-center gap-1">
          <ToolbarButton title="Negrita (Ctrl+B)" onClick={() => insertAround('**')}>
            <strong>B</strong>
          </ToolbarButton>
          <ToolbarButton title="Cursiva (Ctrl+I)" onClick={() => insertAround('*')}>
            <em>I</em>
          </ToolbarButton>
          <ToolbarButton title="Código" onClick={() => insertAround('`')}>
            {'</>'}
          </ToolbarButton>
          <ToolbarButton title="Título" onClick={() => insertLinePrefix('## ')}>
            H
          </ToolbarButton>
          <ToolbarButton title="Lista" onClick={() => insertLinePrefix('- ')}>
            •
          </ToolbarButton>
          <ToolbarButton title="Link" onClick={() => insertAround('[', '](https://)')}>
            🔗
          </ToolbarButton>
        </div>
      </div>

      <div className={cn('grid', tab === 'split' && 'grid-cols-2 divide-x divide-border')}>
        {(tab === 'edit' || tab === 'split') && (
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            rows={rows}
            className="w-full px-3 py-2 text-sm font-mono bg-bg-base text-text-primary placeholder:text-text-muted focus:outline-none resize-y"
          />
        )}
        {(tab === 'preview' || tab === 'split') && (
          <div className="px-3 py-2 text-sm bg-bg-base min-h-[100px] overflow-auto">
            {value.trim() ? (
              <MarkdownPreview source={value} />
            ) : (
              <p className="text-text-muted italic">La vista previa aparecerá aquí…</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ToolbarButton({
  children,
  onClick,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="px-2 py-0.5 text-xs text-text-secondary hover:bg-bg-base rounded"
    >
      {children}
    </button>
  );
}

/**
 * Parser minimalista de markdown. Soporta:
 *  - Encabezados: # ## ### #### ##### ######
 *  - Negrita: **texto**
 *  - Cursiva: *texto*
 *  - Código inline: `texto`
 *  - Bloque de código: ```lang ... ```
 *  - Listas no ordenadas: - item
 *  - Listas ordenadas: 1. item
 *  - Links: [texto](url)
 *  - Blockquote: > texto
 *  - Saltos de párrafo
 */
export function MarkdownPreview({ source }: { source: string }) {
  const lines = source.split('\n');
  const out: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  const inline = (text: string, keyBase: string): React.ReactNode[] => {
    const parts: React.ReactNode[] = [];
    let rest = text;
    let k = 0;
    // Procesa inline en orden: code blocks, bold, italic, links
    const regex =
      /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*]+\*)|(\[[^\]]+\]\([^)]+\))/g;
    let lastIdx = 0;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(rest)) !== null) {
      if (m.index > lastIdx) {
        parts.push(rest.substring(lastIdx, m.index));
      }
      const tok = m[0];
      if (tok.startsWith('`')) {
        parts.push(
          <code key={`${keyBase}-c${k++}`} className="px-1 bg-bg-muted rounded font-mono text-xs">
            {tok.slice(1, -1)}
          </code>,
        );
      } else if (tok.startsWith('**')) {
        parts.push(<strong key={`${keyBase}-b${k++}`}>{tok.slice(2, -2)}</strong>);
      } else if (tok.startsWith('*')) {
        parts.push(<em key={`${keyBase}-i${k++}`}>{tok.slice(1, -1)}</em>);
      } else if (tok.startsWith('[')) {
        const linkMatch = tok.match(/\[([^\]]+)\]\(([^)]+)\)/);
        if (linkMatch) {
          parts.push(
            <a
              key={`${keyBase}-l${k++}`}
              href={linkMatch[2]}
              target="_blank"
              rel="noreferrer"
              className="text-primary-600 hover:underline"
            >
              {linkMatch[1]}
            </a>,
          );
        }
      }
      lastIdx = m.index + tok.length;
    }
    if (lastIdx < rest.length) parts.push(rest.substring(lastIdx));
    return parts;
  };

  while (i < lines.length) {
    const line = lines[i];
    // Bloque de código
    if (line.startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip ```
      out.push(
        <pre
          key={key++}
          className="my-2 p-3 bg-bg-muted rounded text-xs font-mono overflow-x-auto"
        >
          {codeLines.join('\n')}
        </pre>,
      );
      continue;
    }
    // Encabezados
    const hMatch = line.match(/^(#{1,6})\s+(.*)/);
    if (hMatch) {
      const level = hMatch[1].length;
      const text = hMatch[2];
      const cls = ['text-2xl font-bold', 'text-xl font-bold', 'text-lg font-semibold', 'text-base font-semibold', 'text-sm font-semibold', 'text-xs font-semibold'][level - 1];
      out.push(
        <div key={key++} className={`${cls} text-text-primary mt-2 mb-1`}>
          {inline(text, `h${key}`)}
        </div>,
      );
      i++;
      continue;
    }
    // Blockquote
    if (line.startsWith('> ')) {
      const bqLines: string[] = [line.slice(2)];
      i++;
      while (i < lines.length && lines[i].startsWith('> ')) {
        bqLines.push(lines[i].slice(2));
        i++;
      }
      out.push(
        <blockquote
          key={key++}
          className="my-2 pl-3 border-l-4 border-border text-text-secondary italic"
        >
          {inline(bqLines.join(' '), `bq${key}`)}
        </blockquote>,
      );
      continue;
    }
    // Lista no ordenada
    if (line.match(/^[-*]\s+/)) {
      const items: string[] = [];
      while (i < lines.length && lines[i].match(/^[-*]\s+/)) {
        items.push(lines[i].replace(/^[-*]\s+/, ''));
        i++;
      }
      out.push(
        <ul key={key++} className="my-2 list-disc pl-6 space-y-0.5">
          {items.map((it, idx) => (
            <li key={idx}>{inline(it, `ul${key}-${idx}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }
    // Lista ordenada
    if (line.match(/^\d+\.\s+/)) {
      const items: string[] = [];
      while (i < lines.length && lines[i].match(/^\d+\.\s+/)) {
        items.push(lines[i].replace(/^\d+\.\s+/, ''));
        i++;
      }
      out.push(
        <ol key={key++} className="my-2 list-decimal pl-6 space-y-0.5">
          {items.map((it, idx) => (
            <li key={idx}>{inline(it, `ol${key}-${idx}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }
    // Línea vacía = separador
    if (line.trim() === '') {
      i++;
      continue;
    }
    // Párrafo normal
    const paraLines: string[] = [line];
    i++;
    while (i < lines.length && lines[i].trim() !== '' && !lines[i].match(/^(#{1,6}\s|[-*]\s|>\s|```|\d+\.\s)/)) {
      paraLines.push(lines[i]);
      i++;
    }
    out.push(
      <p key={key++} className="my-2 text-text-primary">
        {inline(paraLines.join(' '), `p${key}`)}
      </p>,
    );
  }

  return <>{out}</>;
}
