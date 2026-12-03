import type { ReactNode } from 'react';
import { PanelLeft } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';
import { useShell } from './ShellContext';
import { formatShortcut } from './format';

interface ToolbarProps {
  title: string;
  subtitle?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function Toolbar({ title, subtitle, children, className }: ToolbarProps) {
  const { sidebarOpen, toggleSidebar } = useShell();
  return (
    <header
      className={cn('flex h-[52px] min-w-0 shrink-0 items-center gap-1.5 border-b bg-toolbar pl-3.5 pr-3', className)}
      data-tauri-drag-region
    >
      {!sidebarOpen && (
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          title={`Mostrar barra lateral (${formatShortcut('\\')})`}
          aria-label="Mostrar barra lateral"
        >
          <PanelLeft />
        </Button>
      )}
      <div className="mr-1.5 flex min-w-0 max-w-[360px] shrink-0 flex-col leading-tight">
        <h1 className="truncate text-base font-semibold">{title}</h1>
        {subtitle && <span className="truncate text-2xs text-muted-foreground">{subtitle}</span>}
      </div>
      {children}
    </header>
  );
}

export function ToolbarSpacer() {
  return <div className="flex-1" />;
}

export function ToolbarSeparator() {
  return <div className="mx-0.5 h-5 w-px bg-border" />;
}

interface StatusBarProps {
  children?: ReactNode;
  end?: ReactNode;
}

export function StatusBar({ children, end }: StatusBarProps) {
  return (
    <footer
      className="flex h-[26px] shrink-0 items-center gap-4 overflow-hidden whitespace-nowrap border-t bg-toolbar px-3
        text-2xs text-muted-foreground"
    >
      {children}
      <div className="ml-auto flex items-center gap-4">{end ?? <span>Datos guardados solo en este equipo</span>}</div>
    </footer>
  );
}

export function StatusValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <span>
      {label} <b className="font-semibold text-foreground">{value}</b>
    </span>
  );
}
