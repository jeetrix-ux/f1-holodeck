import { useRef } from 'react';
import * as THREE from 'three';
import { useRaceStore } from '@/stores/race-data';

interface BrakingMarkersProps {
    trackCenter: THREE.Vector3;
    scale: number;
}

export default function BrakingMarkers({ trackCenter, scale }: BrakingMarkersProps) {
    const { brakingZones } = useRaceStore();

    if (!brakingZones || brakingZones.length === 0) return null;

    // Filter points that have coordinates
    const validPoints = brakingZones.filter(p => p.x !== undefined && p.y !== undefined);

    if (validPoints.length === 0) return null;

    // Create a single geometry for all markers (instanced mesh would be better for perf, but simple spheres for now)
    return (
        <group>
            {validPoints.map((p, idx) => (
                <mesh
                    key={idx}
                    position={[
                        (p.x! - trackCenter.x) * scale,
                        0.5, // Slightly lifted above track
                        (p.y! - trackCenter.z) * scale
                    ]}
                >
                    <sphereGeometry args={[0.5, 8, 8]} />
                    <meshBasicMaterial color="#ff0000" />
                </mesh>
            ))}
        </group>
    );
}
