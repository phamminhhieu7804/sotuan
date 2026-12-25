import React, { useEffect, useRef } from 'react';

interface AutoResizeTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string;
}

/**
 * Textarea that automatically grows/shrinks to display its full content without clipping.
 */
export const AutoResizeTextarea: React.FC<AutoResizeTextareaProps> = ({
  value,
  className,
  onChange,
  ...rest
}) => {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const resize = () => {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [value]);

  return (
    <textarea
      ref={ref}
      className={className ? `auto-resize-textarea ${className}` : 'auto-resize-textarea'}
      value={value}
      rows={1}
      onChange={(e) => {
        onChange?.(e);
      }}
      {...rest}
    />
  );
};
