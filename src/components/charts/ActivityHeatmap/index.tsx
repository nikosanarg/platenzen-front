'use client';

import React from 'react';
import type { DiaPublico } from '@/lib/heroProfile';
import { Categoria, ETIQUETA_CATEGORIA } from '@/lib/sports';
import { secPerKmToString } from '@/utils/pace';
import { calculateTooltipPosition, updateTooltipPosition } from '../shared/heatmapTooltip';
import {
  HeatmapCard,
  HeatmapBody,
  HeatmapCell,
  HeatmapContent,
  HeatmapGrid,
  HeatmapMonthCell,
  HeatmapMonthsRow,
  HeatmapViewport,
  HeatmapTooltip,
  HeatmapWeekColumn,
} from './styled';

const MONTH_LABELS = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const TOOLTIP_WIDTH = 118;
const TOOLTIP_HEIGHT = 52;
/** Lo que suma cada renglón de deporte al tooltip de la ficha. */
const TOOLTIP_RENGLON = 16;
const TOOLTIP_ANCHO_CON_DEPORTES = 190;

const DIAS_ANIO = 365;

interface ActivityHeatmapProps {
  /** Con `deportes` (la ficha), el tooltip desglosa el día por deporte. */
  data: DiaPublico[];
  /** Cuántos días hacia atrás desde hoy. La Home muestra el año; la ficha pública, 90 días. */
  days?: number;
}

type HeatmapTooltipState = {
  x: number;
  y: number;
  date: string;
  km: number;
  renglones: string[];
} | null;

function buildDayMap(data: DiaPublico[]): Map<string, DiaPublico> {
  const dayMap = new Map<string, DiaPublico>();
  for (const d of data) dayMap.set(d.date, d);
  return dayMap;
}

function formatDuracion(segundos: number): string {
  const minutos = Math.round(segundos / 60);
  if (minutos < 60) return `${minutos} min`;
  return `${Math.floor(minutos / 60)} h ${String(minutos % 60).padStart(2, '0')} min`;
}

/**
 * Un renglón por deporte: running con km y ritmo; lo que no tiene distancia
 * (fútbol, gimnasio), con el tiempo en movimiento.
 */
function renglonesDeportes(dia: DiaPublico | undefined): string[] {
  if (!dia?.deportes) return [];
  return (Object.entries(dia.deportes) as [Categoria, NonNullable<DiaPublico['deportes']>[Categoria]][])
    .filter(([, v]) => v && v.actividades > 0)
    .map(([cat, v]) => {
      const nombre = ETIQUETA_CATEGORIA[cat];
      if (!v) return nombre;
      if (v.distanciaKm <= 0) return `${nombre}: ${formatDuracion(v.segundos)}`;
      const km = `${formatKm(v.distanciaKm)} km`;
      if (cat === 'running' && v.segundos > 0) return `${nombre}: ${km}, ${secPerKmToString(v.segundos / v.distanciaKm)}`;
      return `${nombre}: ${km}`;
    });
}

function getWeeksInLastDays(days: number): string[][] {
  const today = new Date();
  const start = new Date(today);
  start.setDate(start.getDate() - days);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // alinear a lunes

  const weeks: string[][] = [];
  const cur = new Date(start);
  while (cur <= today) {
    const week: string[] = [];
    for (let d = 0; d < 7; d++) {
      week.push(cur.toISOString().slice(0, 10));
      cur.setDate(cur.getDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}

function getMonthLabelsByWeek(weeks: string[]): string[] {
  let lastMonth = '';
  return weeks.map((date) => {
    const month = date.slice(5, 7);
    if (month === lastMonth) return '';
    lastMonth = month;
    return MONTH_LABELS[parseInt(month, 10) - 1];
  });
}

/**
 * Por km relativos al día más largo. Un día con actividad pero sin distancia
 * (fútbol, gimnasio) va en el primer nivel: hubo actividad, aunque no sume km.
 */
function getCellLevel(distanceKm: number, maxDistanceKm: number, count: number): number {
  if (distanceKm <= 0 || maxDistanceKm <= 0) return count > 0 ? 1 : 0;
  const ratio = distanceKm / maxDistanceKm;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

function formatDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  }).format(new Date(year, month - 1, day));
}

function formatKm(km: number): string {
  return Number.isInteger(km) ? km.toFixed(0) : km.toFixed(1);
}

function formatWeekday(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('es-AR', { weekday: 'long' }).format(new Date(year, month - 1, day));
}

function isFutureDate(date: string): boolean {
  const today = new Date().toISOString().slice(0, 10);
  return date > today;
}

const ActivityHeatmap: React.FC<ActivityHeatmapProps> = ({ data, days = DIAS_ANIO }) => {
  const weeks = React.useMemo(() => getWeeksInLastDays(days), [days]);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = React.useState<HeatmapTooltipState>(null);

  const { dayMap, maxDistanceKm } = React.useMemo(() => {
    const dayMap = buildDayMap(data);
    return { dayMap, maxDistanceKm: Math.max(...data.map((d) => d.distance), 0) };
  }, [data]);

  const monthLabelsByWeek = React.useMemo(
    () => getMonthLabelsByWeek(weeks.map((week) => week[0])),
    [weeks]
  );
  const getTooltipPosition = React.useCallback((clientX: number, clientY: number, renglones = 0) => {
    const rect = containerRef.current?.getBoundingClientRect();
    const ancho = renglones > 0 ? TOOLTIP_ANCHO_CON_DEPORTES : TOOLTIP_WIDTH;
    return calculateTooltipPosition(rect, clientX, clientY, ancho, TOOLTIP_HEIGHT + renglones * TOOLTIP_RENGLON);
  }, []);

  return (
    <HeatmapCard>
      <HeatmapViewport
        ref={containerRef}
        style={{ '--weeks': weeks.length } as React.CSSProperties}
      >
        <HeatmapContent>
          <HeatmapBody>
            <HeatmapMonthsRow>
              {monthLabelsByWeek.map((monthLabel, weekIdx) => (
                <HeatmapMonthCell key={`${monthLabel}-${weekIdx}`}>{monthLabel}</HeatmapMonthCell>
              ))}
            </HeatmapMonthsRow>

            <HeatmapGrid
              role="grid"
              aria-label={
                days === DIAS_ANIO
                  ? 'Mapa anual de actividad por día'
                  : `Mapa de actividad por día, últimos ${days} días`
              }
            >
              {weeks.map((week, weekIdx) => (
                <HeatmapWeekColumn key={`week-${weekIdx}`}>
                  {week.map((date) => {
                    const dia = dayMap.get(date);
                    const distanceKm = dia?.distance ?? 0;
                    const count = dia?.count ?? 0;
                    const renglones = renglonesDeportes(dia);
                    const level = getCellLevel(distanceKm, maxDistanceKm, count);
                    const future = isFutureDate(date);
                    return (
                      <HeatmapCell
                        key={date}
                        $level={level}
                        $future={future}
                        type="button"
                        role="gridcell"
                        disabled={future}
                        tabIndex={future ? -1 : 0}
                        aria-label={
                          future
                            ? undefined
                            : renglones.length > 0
                            ? `${formatDate(date)}: ${renglones.join('; ')}`
                            : distanceKm > 0
                            ? `${formatDate(date)}: ${formatKm(distanceKm)} km`
                            : count > 0
                            ? `${formatDate(date)}: ${count} ${count === 1 ? 'actividad' : 'actividades'} sin distancia`
                            : `${formatDate(date)}: Sin actividad`
                        }
                        onMouseEnter={(e) => {
                          if (future) return;
                          const coords = getTooltipPosition(e.clientX, e.clientY, renglones.length);
                          setTooltip({
                            x: coords.x,
                            y: coords.y,
                            date,
                            km: distanceKm,
                            renglones,
                          });
                        }}
                        onMouseMove={(e) => {
                          if (future) return;
                          const coords = getTooltipPosition(e.clientX, e.clientY, renglones.length);
                          setTooltip((current) => updateTooltipPosition(current, coords));
                        }}
                        onMouseLeave={() => {
                          if (!future) setTooltip(null);
                        }}
                      />
                    );
                  })}
                </HeatmapWeekColumn>
              ))}
            </HeatmapGrid>
          </HeatmapBody>
        </HeatmapContent>

        {tooltip && (
          <HeatmapTooltip style={{ left: tooltip.x, top: tooltip.y }}>
            <div><b>{formatDate(tooltip.date)}</b></div>
            <div>{formatWeekday(tooltip.date)}</div>
            {tooltip.renglones.length > 0 ? (
              tooltip.renglones.map((r) => <div key={r}>{r}</div>)
            ) : (
              <div>{formatKm(tooltip.km)} km</div>
            )}
          </HeatmapTooltip>
        )}
      </HeatmapViewport>
    </HeatmapCard>
  );
};

export default ActivityHeatmap;
