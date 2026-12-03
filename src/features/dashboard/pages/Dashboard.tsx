import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from 'next-themes';
import { ArrowLeftRight, Building2, History, Moon, Sun } from 'lucide-react';
import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { StatusBar, StatusValue, Toolbar, ToolbarSeparator, ToolbarSpacer } from '@/shared/components/shell/Toolbar';
import { PeriodStepper } from '@/shared/components/shell/PeriodStepper';
import { useShell } from '@/shared/components/shell/ShellContext';
import { formatCount, formatShortcut } from '@/shared/components/shell/format';
import { InvoiceCard } from '../components/InvoiceCard';
import { FinancialSummary } from '../components/FinancialSummary';
import { PeriodHeadline } from '../components/PeriodHeadline';
import { RecentPeriodsCard } from '../components/RecentPeriodsCard';
import { YearlyAnalysis } from '../components/YearlyAnalysisSection';
import type { MonthlyData, YearlyTotals } from '../components/yearly.types';
import { useCompany } from '@/core/presentation/contexts/company.context';
import { usePeriod } from '@/core/presentation/contexts/period.context';
import { RepositoryFactory } from '@/core/infrastructure/repositories/repository.factory';
import { PeriodUtils } from '@/core/domain/entities/period.entity';
import { useDataChangeListener } from '@/shared/lib/events/data-events';
import { removeStorageValue, StorageKeys } from '@/shared/lib/storage/local-storage';

interface PeriodMetrics {
  totalSales: number;
  totalPurchases: number;
  salesCount: number;
  purchasesCount: number;
  salesVat: number;
  purchasesVat: number;
  maxSale: number;
  maxPurchase: number;
}

const EMPTY_METRICS: PeriodMetrics = {
  totalSales: 0,
  totalPurchases: 0,
  salesCount: 0,
  purchasesCount: 0,
  salesVat: 0,
  purchasesVat: 0,
  maxSale: 0,
  maxPurchase: 0
};

const EMPTY_TOTALS: YearlyTotals = { totalSales: 0, totalPurchases: 0, totalSalesVat: 0, totalPurchasesVat: 0 };
const MONTH_NAMES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const calculateComparisonPeriod = (currentPeriod: string, monthsBack: number): string => {
  const date = new Date(parseInt(currentPeriod.substring(0, 4)), parseInt(currentPeriod.substring(4, 6)) - 1, 1);
  date.setMonth(date.getMonth() - monthsBack);
  return `${date.getFullYear()}${(date.getMonth() + 1).toString().padStart(2, '0')}`;
};

const calculateTrend = (current: number, comparison: number) => {
  const value = current - comparison;
  return { value, percentage: comparison === 0 ? 0 : (value / comparison) * 100, isPositive: value >= 0 };
};

const loadPeriodMetrics = async (companyId: number, period: string): Promise<PeriodMetrics> => {
  const analytics = RepositoryFactory.getAnalyticsRepository();
  const [sales, purchases] = await Promise.all([
    analytics.getPeriodSummary(companyId, period, 'sales'),
    analytics.getPeriodSummary(companyId, period, 'purchases')
  ]);
  return {
    totalSales: sales?.totalAmount || 0,
    totalPurchases: purchases?.totalAmount || 0,
    salesCount: sales?.recordCount || 0,
    purchasesCount: purchases?.recordCount || 0,
    salesVat: sales?.vatTotal || 0,
    purchasesVat: purchases?.vatTotal || 0,
    maxSale: sales?.maxTransaction || 0,
    maxPurchase: purchases?.maxTransaction || 0
  };
};

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { company } = useCompany();
  const { selectedPeriod } = usePeriod();
  const { periods, openHistory, goToPeriod } = useShell();
  const { resolvedTheme, setTheme } = useTheme();
  const [tab, setTab] = useState<'period' | 'general'>('period');
  const [refreshKey, setRefreshKey] = useState(0);
  const [metrics, setMetrics] = useState<PeriodMetrics>(EMPTY_METRICS);
  const [comparisonOffset, setComparisonOffset] = useState(1);
  const [comparison, setComparison] = useState<PeriodMetrics | null>(null);
  const [yearChoice, setYearChoice] = useState<number | null>(null);
  const [yearlyData, setYearlyData] = useState<MonthlyData[]>([]);
  const [yearlyTotals, setYearlyTotals] = useState<YearlyTotals>(EMPTY_TOTALS);

  useDataChangeListener(() => setRefreshKey((prev) => prev + 1), []);

  const years = useMemo(() => {
    const withData = new Set<number>();
    for (const p of [...periods.sales, ...periods.purchases]) if (p.hasData) withData.add(p.year);
    return [...withData].sort((a, b) => b - a);
  }, [periods]);
  const year =
    yearChoice ??
    (selectedPeriod && years.includes(Number(selectedPeriod.slice(0, 4)))
      ? Number(selectedPeriod.slice(0, 4))
      : (years[0] ?? new Date().getFullYear()));

  const companyId = company?.id;
  const comparisonPeriod = selectedPeriod ? calculateComparisonPeriod(selectedPeriod, comparisonOffset) : null;

  useEffect(() => {
    if (!companyId || !selectedPeriod) return;
    let cancelled = false;
    loadPeriodMetrics(companyId, selectedPeriod)
      .then((next) => !cancelled && setMetrics(next))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [companyId, selectedPeriod, refreshKey]);

  useEffect(() => {
    if (!companyId || !comparisonPeriod) {
      setComparison(null);
      return;
    }
    let cancelled = false;
    loadPeriodMetrics(companyId, comparisonPeriod)
      .then((next) => !cancelled && setComparison(next))
      .catch(() => !cancelled && setComparison(null));
    return () => {
      cancelled = true;
    };
  }, [companyId, comparisonPeriod, refreshKey]);

  useEffect(() => {
    if (!companyId || tab !== 'general') return;
    let cancelled = false;
    const analytics = RepositoryFactory.getAnalyticsRepository();
    Promise.all([
      analytics.getMonthlyTrend(companyId, year, 'sales'),
      analytics.getMonthlyTrend(companyId, year, 'purchases')
    ])
      .then(([sales, purchases]) => {
        if (cancelled) return;
        const data = MONTH_NAMES.map((month, index) => {
          const code = `${year}${(index + 1).toString().padStart(2, '0')}`;
          const s = sales.find((m) => m.periodCode === code);
          const p = purchases.find((m) => m.periodCode === code);
          return {
            month,
            sales: s?.totalAmount || 0,
            purchases: p?.totalAmount || 0,
            salesCount: s?.recordCount || 0,
            purchasesCount: p?.recordCount || 0,
            salesVat: s?.vatTotal || 0,
            purchasesVat: p?.vatTotal || 0,
            salesBI: s?.taxableBaseTotal || 0,
            purchasesBI: p?.taxableBaseTotal || 0
          };
        });
        setYearlyData(data);
        setYearlyTotals(
          data.reduce(
            (acc, m) => ({
              totalSales: acc.totalSales + m.sales,
              totalPurchases: acc.totalPurchases + m.purchases,
              totalSalesVat: acc.totalSalesVat + m.salesVat,
              totalPurchasesVat: acc.totalPurchasesVat + m.purchasesVat
            }),
            EMPTY_TOTALS
          )
        );
      })
      .catch(() => {
        if (cancelled) return;
        setYearlyData([]);
        setYearlyTotals(EMPTY_TOTALS);
      });
    return () => {
      cancelled = true;
    };
  }, [companyId, year, tab, refreshKey]);

  const chooseCompany = useCallback(() => {
    removeStorageValue(StorageKeys.ACTIVE_COMPANY_ID);
    window.location.reload();
  }, []);

  if (!company) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="space-y-3 text-center">
          <Building2 className="mx-auto h-10 w-10 text-muted-foreground" />
          <h2 className="text-base font-semibold">No hay empresa registrada</h2>
          <p className="text-muted-foreground">Por favor, registra una empresa para comenzar</p>
          <Button onClick={() => window.location.reload()}>Recargar aplicación</Button>
        </div>
      </div>
    );
  }

  const periodLabel = selectedPeriod ? PeriodUtils.formatPeriodLabel(selectedPeriod) : '';
  const declaredOf = (book: 'sales' | 'purchases', code: string | null) =>
    periods[book].find((p) => p.code === code)?.declared;
  const sireCheckOf = (book: 'sales' | 'purchases', code: string | null) =>
    periods[book].find((p) => p.code === code)?.sireCheck;
  const monthsWithData = yearlyData.flatMap((m, i) => (m.salesCount + m.purchasesCount > 0 ? [i] : []));
  const highlight =
    selectedPeriod && Number(selectedPeriod.slice(0, 4)) === year
      ? Number(selectedPeriod.slice(4, 6)) - 1
      : (monthsWithData[monthsWithData.length - 1] ?? null);
  const salesDeclared = Array.from({ length: 12 }, (_, i) =>
    Boolean(declaredOf('sales', `${year}${String(i + 1).padStart(2, '0')}`))
  );
  const trendOf = (current: number, previous?: number) =>
    comparison && previous !== undefined ? calculateTrend(current, previous) : undefined;
  const isDark = resolvedTheme === 'dark';

  return (
    <>
      <Toolbar title="Resumen" subtitle={`${company.businessName} · RUC ${company.ruc}`}>
        <Tabs value={tab} onValueChange={(next) => setTab(next as typeof tab)}>
          <TabsList>
            <TabsTrigger value="period">Por Periodo</TabsTrigger>
            <TabsTrigger value="general">General</TabsTrigger>
          </TabsList>
        </Tabs>
        {tab === 'period' ? (
          <PeriodStepper value={selectedPeriod} onChange={(code) => void goToPeriod(code)} />
        ) : (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Año:</span>
            <Select value={year.toString()} onValueChange={(v) => setYearChoice(parseInt(v))}>
              <SelectTrigger className="w-[90px]" aria-label="Año">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(years.length > 0 ? years : [year]).map((y) => (
                  <SelectItem key={y} value={y.toString()}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <ToolbarSpacer />
        <Button
          variant="ghost"
          size="icon"
          onClick={openHistory}
          title="Historial de exports"
          aria-label="Historial de exports"
        >
          <History />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(isDark ? 'light' : 'dark')}
          title="Cambiar tema"
          aria-label="Cambiar tema"
        >
          {isDark ? <Sun /> : <Moon />}
        </Button>
        <ToolbarSeparator />
        <Button
          variant="ghost"
          size="icon"
          onClick={chooseCompany}
          title={`Cambiar de empresa (${formatShortcut('O', { shift: true })})`}
          aria-label="Cambiar de empresa"
        >
          <ArrowLeftRight />
        </Button>
      </Toolbar>

      <div className="min-h-0 flex-1 overflow-auto">
        {tab === 'general' ? (
          <div className="mx-auto max-w-[1280px] p-6">
            <YearlyAnalysis
              year={year}
              yearlyData={yearlyData}
              yearlyTotals={yearlyTotals}
              highlight={highlight}
              salesDeclared={salesDeclared}
            />
          </div>
        ) : !selectedPeriod ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-center">
            <Building2 className="mb-2 h-10 w-10 text-faint" />
            <h2 className="text-base font-semibold">Elige un periodo</h2>
            <p className="text-muted-foreground">
              Usa el selector de periodo de la barra superior para ver el resumen.
            </p>
          </div>
        ) : (
          <div
            className="mx-auto grid max-w-[1280px] grid-cols-1 items-start gap-4 p-6
              min-[1440px]:grid-cols-[minmax(0,1fr)_340px]"
          >
            <div className="flex min-w-0 flex-col gap-4">
              <PeriodHeadline
                periodLabel={periodLabel}
                salesTotal={metrics.totalSales}
                purchasesTotal={metrics.totalPurchases}
                salesVat={metrics.salesVat}
                purchasesVat={metrics.purchasesVat}
                salesDeclared={declaredOf('sales', selectedPeriod)}
                purchasesDeclared={declaredOf('purchases', selectedPeriod)}
                salesSireCheck={sireCheckOf('sales', selectedPeriod)}
                purchasesSireCheck={sireCheckOf('purchases', selectedPeriod)}
              />
              <Card className="grid grid-cols-2 divide-x">
                <InvoiceCard
                  type="sales"
                  title="Registro de Ventas"
                  description="Gestiona facturas, boletas y comprobantes emitidos"
                  recordCount={metrics.salesCount}
                  onOpen={() => navigate('/sales')}
                />
                <InvoiceCard
                  type="purchases"
                  title="Registro de Compras"
                  description="Gestiona facturas y comprobantes recibidos"
                  recordCount={metrics.purchasesCount}
                  onOpen={() => navigate('/purchases')}
                />
              </Card>
              <FinancialSummary
                periodLabel={periodLabel}
                comparisonLabel={comparisonPeriod ? PeriodUtils.formatPeriodLabel(comparisonPeriod) : ''}
                comparisonOffset={comparisonOffset}
                onComparisonOffsetChange={(value) => setComparisonOffset(parseInt(value))}
                salesMetrics={{
                  total: metrics.totalSales,
                  vat: metrics.salesVat,
                  max: metrics.maxSale,
                  trend: trendOf(metrics.totalSales, comparison?.totalSales),
                  vatTrend: trendOf(metrics.salesVat, comparison?.salesVat),
                  maxTrend: trendOf(metrics.maxSale, comparison?.maxSale)
                }}
                purchasesMetrics={{
                  total: metrics.totalPurchases,
                  vat: metrics.purchasesVat,
                  max: metrics.maxPurchase,
                  trend: trendOf(metrics.totalPurchases, comparison?.totalPurchases),
                  vatTrend: trendOf(metrics.purchasesVat, comparison?.purchasesVat),
                  maxTrend: trendOf(metrics.maxPurchase, comparison?.maxPurchase)
                }}
              />
            </div>
            <RecentPeriodsCard periods={periods} onPeriodClick={(code, book) => void goToPeriod(code, book)} />
          </div>
        )}
      </div>

      <StatusBar>
        {tab === 'general' ? (
          <span>Año {year}</span>
        ) : selectedPeriod ? (
          <>
            <span>{periodLabel}</span>
            <span>
              <StatusValue label="Ventas" value={formatCount(metrics.salesCount)} /> ·{' '}
              <StatusValue label="Compras" value={formatCount(metrics.purchasesCount)} /> registros
            </span>
          </>
        ) : (
          <span>Sin periodo seleccionado</span>
        )}
      </StatusBar>
    </>
  );
};
