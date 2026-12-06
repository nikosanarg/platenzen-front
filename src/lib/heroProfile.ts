import { Activity } from '@/types/activity';
import { DayStats, ProcessedStats } from '@/types/stats';
import { BranchId, TreeSnapshot, computeBranchTree, ramaDominante, tituloDeRama } from '@/lib/branchTree';
import { CoreRecord, computeCoreRecord } from '@/lib/coreRecord';
import { sortActivities } from '@/lib/activityHistory';
import { Categoria, ETIQUETA_CATEGORIA, categoria, isRunning, isTrailRun } from '@/lib/sports';
import {
  Liga,
  RankingEntry,
  ResumenVentana,
  actividadesEnVentana,
  enVentana,
  ligaPorRacha,
  resumenRunning,
} from '@/lib/ranking';
import { computeLongestWeeklyStreak, computeWeeklyStreak } from '@/utils/streaks';
import { generateSmartInsights } from '@/utils/insights';
import { metersToKm } from '@/utils/units';
import { mpsToSecPerKm } from '@/utils/pace';

/**
 * La ficha pública de un corredor: lo que ve un tercero, ya calculado.
 *
 * Es datos planos a propósito — sin `Activity`, sin trazas GPS, sin fechas
 * con hora —, porque es la forma que va a guardar y servir la API del ranking
 * (`docs/club.md`): el front la arma con las mismas
 * transformaciones que usa para las vistas privadas y publica esto, no el
 * historial crudo de Strava.
 */
export interface HeroProfile {
  /** `null` cuando no se conoce: la ficha propia, armada con los datos locales. */
  nombre: string | null;
  titulo: string;
  ramaId: BranchId;
  rama: string;
  liga: Liga;
  tree: TreeSnapshot;
  mejorMarca: CoreRecord | null;
  totales: {
    distanciaKm: number;
    actividades: number;
    rachaSemanas: number;
    rachaMasLargaSemanas: number;
  };
  ultimos90: ResumenVentana;
  destacadas: Record<DestacadaKey, HeroActividad[]>;
  /** Los días con actividad dentro de la ventana, para el mapa de calor trimestral. */
  dias90: DiaPublico[];
  frases: string[];
}

/**
 * Un día del mapa de calor de la ficha, con lo que se hizo desglosado por
 * deporte. Sólo el día, sin hora: con la hora, el detalle diario dejaría
 * deducir la rutina de alguien. Las fichas publicadas antes de que existiera
 * el desglose no traen `deportes`.
 */
export interface DiaPublico extends DayStats {
  deportes?: Partial<Record<Categoria, DeporteDelDia>>;
}

export interface DeporteDelDia {
  actividades: number;
  distanciaKm: number;
  /** En movimiento. Con `distanciaKm` da el ritmo del día en running. */
  segundos: number;
}

/** Sin id de proveedor a propósito: el id de Strava de una salida no es algo que un tercero necesite. */
export interface HeroActividad {
  /** `YYYY-MM-DD`, día local. */
  fecha: string;
  nombre: string;
  distanciaKm: number;
  /** Sólo running: el ritmo de una bici no se lee en min/km. */
  ritmoSegKm: number | null;
  /** Falta en las fichas publicadas antes de que existiera. */
  deporte?: Categoria;
}

export type DestacadaKey = 'recientes' | 'largas' | 'rapidas';

export const DESTACADAS: readonly { id: DestacadaKey; label: string }[] = [
  { id: 'recientes', label: 'Más recientes' },
  { id: 'largas', label: 'Más largas' },
  { id: 'rapidas', label: 'Más rápidas' },
];

const TOP_DESTACADAS = 3;

/**
 * El nombre de una salida es texto libre que el corredor escribió en Strava, y
 * puede decir dónde vive o con quién corre. La ficha que se publica no lo
 * lleva: en su lugar va una etiqueta derivada del deporte.
 */
function etiquetaPublica(a: Activity): string {
  if (isTrailRun(a)) return 'Trail';
  if (isRunning(a)) return 'Carrera';
  return ETIQUETA_CATEGORIA[categoria(a)];
}

function aHeroActividad(a: Activity, publicable: boolean): HeroActividad {
  return {
    fecha: a.start_date_local.slice(0, 10),
    nombre: publicable ? etiquetaPublica(a) : a.name,
    distanciaKm: metersToKm(a.distance),
    ritmoSegKm: isRunning(a) && a.average_speed > 0 ? mpsToSecPerKm(a.average_speed) : null,
    deporte: categoria(a),
  };
}

const redondear = (n: number, decimales: number) => Math.round(n * 10 ** decimales) / 10 ** decimales;

/**
 * Los días de la ventana, como `stats.daily`, más el desglose por deporte de
 * cada uno. El total del día no se toca: sale de `stats.daily`, el mismo número
 * que ve el dueño en su mapa de calor.
 */
function diasPublicos(activities: Activity[], daily: DayStats[], now: Date): DiaPublico[] {
  const porDia = new Map<string, Partial<Record<Categoria, DeporteDelDia>>>();
  for (const a of actividadesEnVentana(activities, now)) {
    const dia = a.start_date_local.slice(0, 10);
    const deportes = porDia.get(dia) ?? {};
    const cat = categoria(a);
    const previo = deportes[cat] ?? { actividades: 0, distanciaKm: 0, segundos: 0 };
    deportes[cat] = {
      actividades: previo.actividades + 1,
      distanciaKm: previo.distanciaKm + metersToKm(a.distance || 0),
      segundos: previo.segundos + (a.moving_time || 0),
    };
    porDia.set(dia, deportes);
  }
  return daily
    .filter(d => enVentana(d.date, now))
    .map(d => {
      const deportes = porDia.get(d.date);
      if (!deportes) return d;
      for (const v of Object.values(deportes)) {
        v.distanciaKm = redondear(v.distanciaKm, 2);
        v.segundos = Math.round(v.segundos);
      }
      return { ...d, deportes };
    });
}

/**
 * Las tres listas cortas de la ficha, con los mismos órdenes que el historial
 * privado (`sortActivities`). "Más rápidas" mira sólo running: ordenado por
 * velocidad sobre todos los deportes, el podio de un corredor serían sus
 * salidas en bici.
 */
function destacadas(activities: Activity[], publicable: boolean): Record<DestacadaKey, HeroActividad[]> {
  const top = (lista: Activity[]) => lista.slice(0, TOP_DESTACADAS).map(a => aHeroActividad(a, publicable));
  const conRitmo = activities.filter(a => isRunning(a) && a.average_speed > 0);
  return {
    recientes: top(sortActivities(activities, 'fecha')),
    largas: top(sortActivities(activities, 'distancia')),
    rapidas: top(sortActivities(conRitmo, 'ritmo')),
  };
}

/**
 * `publicable` arma la versión que sale del dispositivo (ver `etiquetaPublica`).
 * La vista previa propia (`/hero`) usa la otra: ahí el que mira es el dueño.
 */
export function buildHeroProfile(
  activities: Activity[],
  stats: ProcessedStats,
  now: Date = new Date(),
  nombre: string | null = null,
  publicable = false
): HeroProfile {
  const tree = computeBranchTree(activities, now);
  const dominante = ramaDominante(tree);
  const rachaSemanas = computeWeeklyStreak(stats.daily, now);

  return {
    nombre,
    titulo: tituloDeRama(dominante),
    ramaId: dominante.id,
    rama: dominante.name,
    liga: ligaPorRacha(rachaSemanas),
    tree,
    mejorMarca: computeCoreRecord(activities),
    totales: {
      distanciaKm: stats.totalDistance,
      actividades: stats.totalActivities,
      rachaSemanas,
      rachaMasLargaSemanas: computeLongestWeeklyStreak(stats.daily),
    },
    ultimos90: resumenRunning(actividadesEnVentana(activities, now)),
    destacadas: destacadas(activities, publicable),
    dias90: diasPublicos(activities, stats.daily, now),
    frases: generateSmartInsights(activities, stats, 'tercero').map(i => i.text),
  };
}

/** La fila de ranking de una ficha: los mismos números, sin recalcular nada. */
export function rankingEntryDe(id: string, profile: HeroProfile): RankingEntry {
  return {
    id,
    nombre: profile.nombre,
    rachaSemanas: profile.totales.rachaSemanas,
    liga: profile.liga,
    ...profile.ultimos90,
  };
}
