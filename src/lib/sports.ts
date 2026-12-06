/**
 * Qué cuenta como correr, en un solo lugar.
 *
 * Este Set estaba copiado literalmente en 16 archivos de `src/lib`. Que
 * estuvieran todos de acuerdo era suerte, no diseño: agregar un tipo de carrera
 * nuevo obligaba a acordarse de 16 lugares, y olvidarse de uno no rompe nada
 * visible — sólo deja una actividad afuera de un cálculo y adentro de otro.
 *
 * El vocabulario es el de Strava, y eso es a propósito: es el que el dominio ya
 * hablaba. Los adapters de otros proveedores traducen HACIA acá
 * (`src/services/providers/*`), no al revés. Ver `src/types/activity.ts`.
 */

export const RUNNING_SPORTS: ReadonlySet<string> = new Set([
  'Run',
  'TrailRun',
  'VirtualRun',
]);

/** Lo mínimo que hace falta para clasificar. Sirve para `Activity` y para payloads crudos. */
interface Deportiva {
  type: string;
  sport_type?: string;
}

/**
 * `sport_type` es el campo específico y `type` el genérico; Strava manda los
 * dos y el segundo es el respaldo para actividades viejas donde `sport_type`
 * llega vacío.
 */
export function deporte(a: Deportiva): string {
  return a.sport_type || a.type;
}

export function isRunning(a: Deportiva): boolean {
  return RUNNING_SPORTS.has(deporte(a));
}

export function isTrailRun(a: Deportiva): boolean {
  return deporte(a) === 'TrailRun';
}

/**
 * Para qué categoría cuenta una actividad en lo que se publica (ficha y mapa de
 * calor). Es más gruesa que el `sport_type`: a un tercero le alcanza con saber
 * que fue fútbol o natación, no la variante exacta que eligió el reloj.
 *
 * Un `sport_type` que no está en la tabla cae en `otra`, igual que un proveedor
 * que no manda deporte. Las de `otra` sin distancia (por ejemplo, un
 * "Workout" que en realidad fue un partido) se reconocen por eso: `0` km.
 */
export type Categoria = 'running' | 'futbol' | 'natacion' | 'ciclismo' | 'caminata' | 'gimnasio' | 'otra';

const POR_SPORT_TYPE: Readonly<Record<string, Categoria>> = {
  Soccer: 'futbol',
  Swim: 'natacion',
  Ride: 'ciclismo',
  VirtualRide: 'ciclismo',
  MountainBikeRide: 'ciclismo',
  GravelRide: 'ciclismo',
  EBikeRide: 'ciclismo',
  EMountainBikeRide: 'ciclismo',
  Walk: 'caminata',
  Hike: 'caminata',
  WeightTraining: 'gimnasio',
  Crossfit: 'gimnasio',
  HighIntensityIntervalTraining: 'gimnasio',
};

export function categoria(a: Deportiva): Categoria {
  if (isRunning(a)) return 'running';
  return POR_SPORT_TYPE[deporte(a)] ?? 'otra';
}

export const ETIQUETA_CATEGORIA: Readonly<Record<Categoria, string>> = {
  running: 'Running',
  futbol: 'Fútbol',
  natacion: 'Natación',
  ciclismo: 'Ciclismo',
  caminata: 'Caminata',
  gimnasio: 'Gimnasio',
  otra: 'Otra actividad',
};
