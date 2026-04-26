import { useFrame } from '@react-three/fiber';
import { useRef, useMemo, type MutableRefObject, type RefObject } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { TelemetryPoint } from '@/stores/race-data';

interface CarProps {
    data: TelemetryPoint[];
    center: THREE.Vector3;
    scale: number;
    speedRef?: RefObject<HTMLSpanElement | null>;
    rpmRef?: RefObject<HTMLSpanElement | null>;
    gearRef?: RefObject<HTMLSpanElement | null>;
    progressRef: MutableRefObject<number>;
}

type TimedTelemetryPoint = TelemetryPoint & { timeOffset: number };

function findTelemetryIndex(data: TimedTelemetryPoint[], currentTime: number): number {
    let low = 0;
    let high = data.length - 2;

    while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        if (data[mid].timeOffset <= currentTime && data[mid + 1].timeOffset > currentTime) {
            return mid;
        }
        if (data[mid].timeOffset > currentTime) {
            high = mid - 1;
        } else {
            low = mid + 1;
        }
    }

    return Math.max(0, Math.min(data.length - 2, low));
}

export default function Car({ data, center, scale, speedRef, rpmRef, gearRef, progressRef }: CarProps) {
    const meshRef = useRef<THREE.Group>(null);
    const { scene } = useGLTF('/car.glb');

    const processedData = useMemo<TimedTelemetryPoint[]>(() => {
        if (!data || data.length === 0) return [];
        const start = new Date(data[0].date).getTime();
        return data.map(point => ({
            ...point,
            timeOffset: new Date(point.date).getTime() - start
        }));
    }, [data]);

    useFrame(() => {
        if (!meshRef.current || processedData.length < 2) return;

        const totalDuration = processedData[processedData.length - 1].timeOffset;
        const currentTime = progressRef.current * totalDuration;
        const currentIndex = findTelemetryIndex(processedData, currentTime);

        const p1 = processedData[currentIndex];
        const p2 = processedData[currentIndex + 1];
        if (!p1 || !p2 || p1.x === undefined || p1.y === undefined || p2.x === undefined || p2.y === undefined) {
            return;
        }

        const segmentDuration = p2.timeOffset - p1.timeOffset;
        const alpha = segmentDuration > 0 ? Math.max(0, Math.min(1, (currentTime - p1.timeOffset) / segmentDuration)) : 0;

        const x1 = (p1.x - center.x) * scale;
        const z1 = -(p1.y - center.z) * scale;
        const x2 = (p2.x - center.x) * scale;
        const z2 = -(p2.y - center.z) * scale;

        const currentX = x1 + (x2 - x1) * alpha;
        const currentZ = z1 + (z2 - z1) * alpha;

        meshRef.current.position.set(currentX, 0, currentZ);
        meshRef.current.lookAt(x2, 0, z2);

        if (speedRef?.current && p1.speed !== undefined && p2.speed !== undefined) {
            const speed = p1.speed + (p2.speed - p1.speed) * alpha;
            speedRef.current.innerText = speed.toFixed(0);
        }
        if (rpmRef?.current && p1.rpm !== undefined && p2.rpm !== undefined) {
            const rpm = p1.rpm + (p2.rpm - p1.rpm) * alpha;
            rpmRef.current.innerText = rpm.toFixed(0);
        }
        if (gearRef?.current && p1.n_gear !== undefined) {
            gearRef.current.innerText = p1.n_gear.toString();
        }
    });

    return (
        <group ref={meshRef}>
            <primitive object={scene} scale={1.5} />
            <spotLight position={[0, 0.5, 2]} angle={0.5} penumbra={1} intensity={5} color="cyan" />
        </group>
    );
}
