import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileText,
  GraduationCap,
  History,
  Package,
  PanelLeft,
  Plus,
  Settings
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger
} from '@/shared/components/ui/dropdown-menu';
import { Button } from '@/shared/components/ui/button';
import { useCompany } from '@/core/presentation/contexts/company.context';
import { usePeriod } from '@/core/presentation/contexts/period.context';
import type { AvailablePeriod } from '@/core/domain/entities/period.entity';
import { cn } from '@/shared/lib/utils';
import { useShell } from '@/shared/components/shell/ShellContext';
import { formatCount, formatShortcut } from '@/shared/components/shell/format';

const RECENT_PERIODS = 4;

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((w) => /^[A-Za-zÁÉÍÓÚÑ]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}

interface NavItemProps {
  icon?: React.ReactNode;
  label: string;
  active?: boolean;
  level?: 0 | 1;
  end?: React.ReactNode;
  onClick: () => void;
  muted?: boolean;
  disclosure?: { open: boolean; onToggle: () => void };
}

function NavItem({ icon, label, active, level = 0, end, onClick, muted, disclosure }: NavItemProps) {
  return (
    <div
      className={cn(
        'group relative flex h-[26px] items-center gap-1.5 rounded-ctl pr-2 text-sm transition-colors duration-100',
        level === 1 ? 'pl-3' : disclosure ? 'pl-0.5' : 'pl-2',
        active ? 'bg-nav-active' : 'hover:bg-foreground/5'
      )}
    >
      {disclosure && (
        <button
          type="button"
          onClick={disclosure.onToggle}
          className="grid w-4 place-items-center text-faint"
          aria-label={disclosure.open ? `Contraer ${label}` : `Expandir ${label}`}
          aria-expanded={disclosure.open}
        >
          {disclosure.open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        </button>
      )}
      <button
        type="button"
        onClick={onClick}
        aria-current={active ? 'page' : undefined}
        className="flex h-full min-w-0 flex-1 items-center gap-1.5 text-left"
      >
        {icon && (
          <span className={cn('grid place-items-center', level === 1 ? 'text-muted-foreground' : 'text-primary')}>
            {icon}
          </span>
        )}
        <span className={cn('flex-1 truncate', muted && 'text-muted-foreground')}>{label}</span>
        {end}
      </button>
    </div>
  );
}

interface BookTreeProps {
  book: 'sales' | 'purchases';
  label: string;
  icon: React.ReactNode;
  periods: AvailablePeriod[];
}

function BookTree({ book, label, icon, periods }: BookTreeProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { selectedPeriod } = usePeriod();
  const { goToPeriod } = useShell();
  const [open, setOpen] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const path = book === 'sales' ? '/sales' : '/purchases';
  const onBook = location.pathname === path;
  const withData = periods.filter((p) => p.hasData);
  const visible = showAll ? withData : withData.slice(0, RECENT_PERIODS);
  const hidden = withData.length - visible.length;

  return (
    <>
      <div data-tour={`book-${book}`}>
        <NavItem
          icon={icon}
          label={label}
          onClick={() => navigate(path)}
          active={onBook && !withData.some((p) => p.code === selectedPeriod)}
          disclosure={{ open, onToggle: () => setOpen((o) => !o) }}
        />
      </div>
      {open && (
        <div className="ml-[15px] border-l border-border pl-1.5">
          {visible.map((p) => (
            <NavItem
              key={p.code}
              level={1}
              icon={<Calendar className="h-3.5 w-3.5" />}
              label={p.label}
              active={onBook && p.code === selectedPeriod}
              onClick={() => void goToPeriod(p.code, book)}
              end={
                <span className="flex items-center gap-1.5 text-2xs text-muted-foreground">
                  {p.declared && <CheckCircle2 className="h-3 w-3" aria-label="Declarado" />}
                  {formatCount(p.recordCount ?? 0)}
                </span>
              }
            />
          ))}
          {hidden > 0 && (
            <NavItem
              level={1}
              muted
              icon={<Calendar className="h-3.5 w-3.5" />}
              label={`${hidden} ${hidden === 1 ? 'periodo anterior' : 'periodos anteriores'}…`}
              onClick={() => setShowAll(true)}
            />
          )}
          {showAll && withData.length > RECENT_PERIODS && (
            <NavItem level={1} muted label="Mostrar menos" onClick={() => setShowAll(false)} />
          )}
          {withData.length === 0 && <p className="py-1 pl-3 text-2xs text-faint">Sin periodos con datos</p>}
        </div>
      )}
    </>
  );
}

interface SidebarProps {
  onAddCompany: () => void;
  onChooseCompany: () => void;
}

export function Sidebar({ onAddCompany, onChooseCompany }: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { company, companies, switchCompany } = useCompany();
  const { periods, toggleSidebar, openHistory, openSettings, startTour } = useShell();

  return (
    <aside className="flex min-h-0 w-full flex-col border-r bg-sidebar" aria-label="Navegación">
      <div className="flex h-[52px] shrink-0 items-center justify-between pl-4 pr-2.5">
        <span className="text-sm font-bold">Libros Electrónicos</span>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          title={`Ocultar barra lateral (${formatShortcut('\\')})`}
          aria-label="Ocultar barra lateral"
        >
          <PanelLeft />
        </Button>
      </div>

      {company && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              data-tour="company"
              className="mx-2.5 mb-2.5 flex items-center gap-2.5 rounded-lg bg-foreground/5 px-2 py-1.5 text-left
                hover:bg-foreground/[0.08]"
              title={`Cambiar de empresa (${formatShortcut('O', { shift: true })})`}
            >
              <span
                className="grid h-7 w-7 shrink-0 place-items-center rounded-[7px] bg-primary text-xs font-bold
                  text-primary-foreground"
              >
                {initials(company.businessName)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold leading-tight">{company.businessName}</span>
                <span className="block text-2xs text-muted-foreground">RUC {company.ruc}</span>
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-faint" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-[260px]" align="start">
            <DropdownMenuLabel className="text-2xs font-semibold text-faint">Empresas</DropdownMenuLabel>
            {companies.map((c) => (
              <DropdownMenuItem key={c.id} onSelect={() => void switchCompany(c.id)}>
                <span className="w-4">{c.id === company.id && <Check className="h-3.5 w-3.5" />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{c.businessName}</span>
                  <span className="block text-2xs opacity-70">RUC {c.ruc}</span>
                </span>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onAddCompany}>
              <Plus /> Agregar empresa…
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onChooseCompany}>
              Ver todas las empresas…
              <DropdownMenuShortcut>{formatShortcut('O', { shift: true })}</DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      <nav className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-2.5">
        <NavItem
          icon={<BarChart3 className="h-4 w-4" />}
          label="Resumen"
          active={location.pathname === '/'}
          onClick={() => navigate('/')}
        />
        <p className="px-2 pb-1 pt-3.5 text-2xs font-semibold text-faint">Libros</p>
        <div data-tour="books">
          <BookTree
            book="sales"
            label="Registro de Ventas"
            icon={<FileText className="h-4 w-4" />}
            periods={periods.sales}
          />
          <BookTree
            book="purchases"
            label="Registro de Compras"
            icon={<Package className="h-4 w-4" />}
            periods={periods.purchases}
          />
        </div>
        <p className="px-2 pb-1 pt-3.5 text-2xs font-semibold text-faint">Empresa</p>
        <NavItem icon={<History className="h-4 w-4" />} label="Historial de exports" onClick={openHistory} />
        <div data-tour="settings">
          <NavItem
            icon={<Settings className="h-4 w-4" />}
            label="Configuración"
            onClick={openSettings}
            end={<span className="text-2xs text-faint">{formatShortcut(',')}</span>}
          />
        </div>
        <div data-tour="tutorial">
          <NavItem icon={<GraduationCap className="h-4 w-4" />} label="Tutorial" onClick={startTour} />
        </div>
      </nav>

      <div className="flex flex-col gap-0.5 border-t px-2.5 py-2">
        <NavItem
          icon={<Plus className="h-4 w-4 text-muted-foreground" />}
          label="Agregar empresa…"
          onClick={onAddCompany}
        />
        <p className="px-2 pt-1 text-2xs text-faint">Datos guardados solo en este equipo</p>
      </div>
    </aside>
  );
}
