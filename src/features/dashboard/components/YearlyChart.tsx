import { useEffect, useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { formatCount, formatSoles } from '@/shared/components/shell/format';

interface YearlyChartProps {
  values: number[];
  highlight: number | null;
  isCount: boolean;
}

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const COLOR_NAMES = ['primary', 'input', 'border', 'muted-foreground', 'foreground', 'popover'] as const;

function readColors() {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(
    COLOR_NAMES.map((name) => [name, `hsl(${style.getPropertyValue(`--${name}`).trim().replace(/ /g, ', ')})`])
  ) as Record<(typeof COLOR_NAMES)[number], string>;
}

// echarts paints on a canvas, which cannot resolve CSS variables: re-read them when the theme class flips.
function useThemeColors() {
  const [colors, setColors] = useState(readColors);
  useEffect(() => {
    const observer = new MutationObserver(() => setColors(readColors()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  return colors;
}

const compact = (value: number, isCount: boolean) => {
  if (isCount) return formatCount(value);
  if (value === 0) return 'S/ 0';
  if (value >= 1_000_000) return `S/ ${(value / 1_000_000).toFixed(1)} M`;
  return `S/ ${formatCount(Math.round(value / 1000))} mil`;
};

export function YearlyChart({ values, highlight, isCount }: YearlyChartProps) {
  const colors = useThemeColors();
  const option = useMemo(() => {
    const fontFamily = getComputedStyle(document.body).fontFamily;
    const text = { color: colors['muted-foreground'], fontSize: 11, fontFamily };
    return {
      animation: false,
      grid: { left: 8, right: 8, top: 28, bottom: 4, containLabel: true },
      xAxis: {
        type: 'category',
        data: MONTHS,
        axisTick: { show: false },
        axisLine: { lineStyle: { color: colors.border } },
        axisLabel: { ...text, interval: 0 }
      },
      yAxis: {
        type: 'value',
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: colors.border, width: 1 } },
        axisLabel: { ...text, formatter: (value: number) => compact(value, isCount) }
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'none' },
        backgroundColor: colors.popover,
        borderColor: colors.border,
        textStyle: { color: colors.foreground, fontSize: 12, fontFamily },
        formatter: (params: Array<{ name: string; value: number }>) =>
          `${params[0].name}<br/><b>${isCount ? formatCount(params[0].value) : formatSoles(params[0].value)}</b>`
      },
      series: [
        {
          type: 'bar',
          barWidth: '56%',
          data: values.map((value, index) => ({
            value,
            itemStyle: {
              color: index === highlight ? colors.primary : colors.input,
              borderRadius: [2, 2, 0, 0]
            },
            label:
              index === highlight && value > 0
                ? {
                    show: true,
                    position: 'top',
                    color: colors.primary,
                    fontWeight: 600,
                    fontSize: 11,
                    fontFamily,
                    formatter: () => (isCount ? formatCount(value) : `S/ ${formatCount(Math.round(value))}`)
                  }
                : { show: false }
          }))
        }
      ]
    };
  }, [colors, values, highlight, isCount]);

  return <ReactECharts option={option} notMerge style={{ height: 200, width: '100%' }} opts={{ renderer: 'canvas' }} />;
}
