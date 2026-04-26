import * as THREE from 'three';
import { useRaceStore } from '@/stores/race-data';
import type { BrakingZoneSummary } from '@/lib/braking-analysis';

interface BrakingMarkersProps {
    trackCenter: THREE.Vector3;
    scale: number;
    selectedZone: BrakingZoneSummary | null;
}

export default function BrakingMarkers({ trackCenter, scale, selectedZone }: BrakingMarkersProps) {
    const { brakingZones } = useRaceStore();

    if (!brakingZones || brakingZones.length === 0) return null;

    // Filter points that have coordinates
    const validPoints = brakingZones.filter(p => p.x !== undefined && p.y !== undefined);

    if (validPoints.length === 0) return null;
    const selectedDates = new Set(selectedZone?.pointDates ?? []);

    // Create a single geometry for all markers (instanced mesh would be better for perf, but simple spheres for now)
    return (
        <group>
            {validPoints.map((p, idx) => {
                const isSelected = selectedDates.has(p.date);
                const position: [number, number, number] = [
                    (p.x! - trackCenter.x) * scale,
                    isSelected ? 0.85 : 0.5,
                    -(p.y! - trackCenter.z) * scale
                ];

                return (
                    <group
                        key={`${p.date}-${idx}`}
                        position={position}
                    >
                        <mesh>
                            <sphereGeometry args={[isSelected ? 0.82 : 0.5, 12, 12]} />
                            <meshBasicMaterial color={isSelected ? "#ffd166" : "#ff2d35"} />
                        </mesh>
                        {isSelected && (
                            <>
                                <mesh rotation={[Math.PI / 2, 0, 0]}>
                                    <torusGeometry args={[1.15, 0.07, 8, 24]} />
                                    <meshBasicMaterial color="#fff3a3" transparent opacity={0.9} />
                                </mesh>
                                <mesh position={[0, 1.8, 0]}>
                                    <cylinderGeometry args={[0.08, 0.08, 3.2, 8]} />
                                    <meshBasicMaterial color="#fff3a3" transparent opacity={0.85} />
                                </mesh>
                            </>
                        )}
                    </group>
                );
            })}
        </group>
    );
}
