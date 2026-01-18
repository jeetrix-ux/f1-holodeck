import { Line } from '@react-three/drei';
import * as THREE from 'three';
interface TrackProps {
    points: THREE.Vector3[];
}

export default function Track({ points }: TrackProps) {
    if (!points || points.length === 0) return null;

    return (
        <group>
            {/* Visual Racing Line */}
            <Line
                points={points}
                color="#00ffff"
                lineWidth={3}
                dashed={false}
            />

            {/* Track Border Effect (duplicated line slightly offset/thicker) */}
            <Line
                points={points}
                color="#222"
                lineWidth={8}
                position={[0, -0.5, 0]}
            />
        </group>
    );
}

