import { useEffect, useRef } from 'react';

interface EditableTextProps {
  value: string;
  onChange: (nextValue: string) => void;
  isEditing: boolean;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span';
  className?: string;
  label: string;
  multiline?: boolean;
}

export function EditableText({
  value,
  onChange,
  isEditing,
  as = 'p',
  className = '',
  label,
  multiline = false,
}: EditableTextProps) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (ref.current && document.activeElement !== ref.current) {
      if (ref.current.textContent !== value) {
        ref.current.textContent = value;
      }
    }
  }, [value]);

  const Tag = as;

  if (!isEditing) {
    return <Tag className={className}>{value}</Tag>;
  }

  return (
    <Tag
      ref={ref as never}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={`Editar ${label}`}
      aria-multiline={multiline || undefined}
      title={`Haz clic para editar ${label}`}
      onBlur={(event) => {
        const text = (event.currentTarget.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (text && text !== value) {
          onChange(text);
        } else if (!text && ref.current) {
          ref.current.textContent = value;
        }
      }}
      onKeyDown={(event) => {
        if (!multiline && event.key === 'Enter') {
          event.preventDefault();
          event.currentTarget.blur();
        } else if (event.key === 'Escape') {
          event.preventDefault();
          if (ref.current) {
            ref.current.textContent = value;
          }
          event.currentTarget.blur();
        }
      }}
      className={`${className} imag-editable-outline cursor-text`.trim()}
    >
      {value}
    </Tag>
  );
}
