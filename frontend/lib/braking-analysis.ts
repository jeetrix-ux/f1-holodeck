import type { TelemetryPoint } from '@/stores/race-data';

export interface BrakingZoneSummary {
  id: number;
  points: TelemetryPoint[];
  pointDates: string[];
  startIndex: number;
  endIndex: number;
  speedBefore: number | null;
  speedAfter: number | null;
  speedDrop: number | null;
  maxBrakeIntensity: number | null;
  averageBrakeIntensity: number | null;
  highestSpeed: number | null;
  durationSeconds: number | null;
  lapProgress: number | null;
  relativeTimeSeconds: number | null;
  timestamp: string | null;
}

const INDEX_GAP_THRESHOLD = 8;
const TIME_GAP_THRESHOLD_MS = 3500;
const CONTEXT_POINTS = 5;

function toTime(date: string) {
  const time = new Date(date).getTime();
  return Number.isFinite(time) ? time : null;
}

function average(values: number[]) {
  if (values.length === 0) {
    return null;
  }

  return values.reduce((total, value) => total + value, 0) / values.length;
}

function maxOrNull(values: number[]) {
  return values.length > 0 ? Math.max(...values) : null;
}

function minOrNull(values: number[]) {
  return values.length > 0 ? Math.min(...values) : null;
}

export function buildBrakingZoneSummaries(
  telemetry: TelemetryPoint[],
  brakingPoints: TelemetryPoint[]
): BrakingZoneSummary[] {
  if (telemetry.length === 0 || brakingPoints.length === 0) {
    return [];
  }

  const telemetryIndexByDate = new Map(telemetry.map((point, index) => [point.date, index]));
  const lapStartTime = toTime(telemetry[0].date);

  const indexedBrakingPoints = brakingPoints
    .map((point) => {
      const matchedIndex = telemetryIndexByDate.get(point.date);
      if (matchedIndex !== undefined) {
        return { point, index: matchedIndex, time: toTime(point.date) };
      }

      const pointTime = toTime(point.date);
      if (pointTime === null) {
        return null;
      }

      let nearestIndex = 0;
      let nearestDelta = Number.POSITIVE_INFINITY;
      telemetry.forEach((telemetryPoint, index) => {
        const telemetryTime = toTime(telemetryPoint.date);
        if (telemetryTime === null) {
          return;
        }
        const delta = Math.abs(telemetryTime - pointTime);
        if (delta < nearestDelta) {
          nearestDelta = delta;
          nearestIndex = index;
        }
      });

      return { point, index: nearestIndex, time: pointTime };
    })
    .filter((item): item is { point: TelemetryPoint; index: number; time: number | null } => item !== null)
    .sort((a, b) => a.index - b.index);

  const grouped: Array<Array<{ point: TelemetryPoint; index: number; time: number | null }>> = [];

  indexedBrakingPoints.forEach((item) => {
    const currentGroup = grouped[grouped.length - 1];
    const previousItem = currentGroup?.[currentGroup.length - 1];
    const indexGap = previousItem ? item.index - previousItem.index : 0;
    const timeGap =
      previousItem?.time !== null && previousItem?.time !== undefined && item.time !== null
        ? item.time - previousItem.time
        : 0;
    const shouldStartNewGroup =
      !currentGroup || indexGap > INDEX_GAP_THRESHOLD || timeGap > TIME_GAP_THRESHOLD_MS;

    if (shouldStartNewGroup) {
      grouped.push([item]);
    } else {
      currentGroup.push(item);
    }
  });

  return grouped.map((group, groupIndex) => {
    const startIndex = group[0].index;
    const endIndex = group[group.length - 1].index;
    const contextStart = Math.max(0, startIndex - CONTEXT_POINTS);
    const contextEnd = Math.min(telemetry.length - 1, endIndex + CONTEXT_POINTS);
    const beforeWindow = telemetry.slice(contextStart, startIndex + 1).map((point) => point.speed);
    const afterWindow = telemetry.slice(startIndex, contextEnd + 1).map((point) => point.speed);
    const brakeValues = group.map((item) => item.point.brake).filter((value) => Number.isFinite(value));
    const zoneSpeeds = group.map((item) => item.point.speed).filter((value) => Number.isFinite(value));
    const speedBefore = maxOrNull(beforeWindow);
    const speedAfter = minOrNull(afterWindow);
    const speedDrop = speedBefore !== null && speedAfter !== null ? Math.max(0, speedBefore - speedAfter) : null;
    const startTime = toTime(telemetry[startIndex]?.date ?? group[0].point.date);
    const endTime = toTime(telemetry[endIndex]?.date ?? group[group.length - 1].point.date);

    return {
      id: groupIndex + 1,
      points: group.map((item) => item.point),
      pointDates: group.map((item) => item.point.date),
      startIndex,
      endIndex,
      speedBefore,
      speedAfter,
      speedDrop,
      maxBrakeIntensity: maxOrNull(brakeValues),
      averageBrakeIntensity: average(brakeValues),
      highestSpeed: maxOrNull([...(speedBefore !== null ? [speedBefore] : []), ...zoneSpeeds]),
      durationSeconds: startTime !== null && endTime !== null ? Math.max(0, (endTime - startTime) / 1000) : null,
      lapProgress: telemetry.length > 1 ? startIndex / (telemetry.length - 1) : null,
      relativeTimeSeconds: lapStartTime !== null && startTime !== null ? Math.max(0, (startTime - lapStartTime) / 1000) : null,
      timestamp: telemetry[startIndex]?.date ?? group[0].point.date ?? null,
    };
  });
}
