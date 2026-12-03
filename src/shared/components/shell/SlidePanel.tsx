import { useEffect, useState, type ReactNode } from 'react';

interface SlidePanelProps {
  open: boolean;
  width: number;
  children: ReactNode;
}

export function SlidePanel({ open, width, children }: SlidePanelProps) {
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) setMounted(true);
  }, [open]);

  return (
    <div
      className="flex shrink-0 overflow-hidden transition-[width] duration-200 ease-[cubic-bezier(0.2,0,0,1)]
        motion-reduce:transition-none"
      style={{ width: open ? width : 0 }}
      inert={!open}
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && !open) setMounted(false);
      }}
    >
      <div className="flex h-full shrink-0" style={{ width }}>
        {mounted && children}
      </div>
    </div>
  );
}
