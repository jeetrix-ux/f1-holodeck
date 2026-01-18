import { useFrame } from '@react-three/fiber';
import { useRef, useMemo, RefObject } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { useRaceStore } from '@/stores/race-data';

interface CarProps {
    data: any[];
    center: THREE.Vector3;
    scale: number;
    speedRef?: RefObject<HTMLSpanElement | null>;
    rpmRef?: RefObject<HTMLSpanElement | null>;
    gearRef?: RefObject<HTMLSpanElement | null>;
    progressRef: RefObject<number>;
}

export default function Car({ data, center, scale, speedRef, rpmRef, gearRef, progressRef }: CarProps) {
    const meshRef = useRef<THREE.Group>(null);
    const { scene } = useGLTF('/car.glb'); // Load the user's car model

    // Pre-process dates to numbers (ms) for faster lookups
    const processedData = useMemo(() => {
        if (!data || data.length === 0) return [];
        const start = new Date(data[0].date).getTime();
        return data.map(p => ({
            ...p,
            timeOffset: new Date(p.date).getTime() - start
        }));
    }, [data]);

    useFrame(() => {
        if (!meshRef.current || processedData.length < 2 || progressRef.current === null) return;

        const totalDuration = processedData[processedData.length - 1].timeOffset;
        const currentTime = progressRef.current * totalDuration;

        let currentIndex = 0;
        for (let i = 0; i < processedData.length - 1; i++) {
            if (processedData[i].timeOffset <= currentTime && processedData[i + 1].timeOffset > currentTime) {
                currentIndex = i;
                break;
            }
        }

        const p1 = processedData[currentIndex];
        const p2 = processedData[currentIndex + 1];

        if (!p1 || !p2) return;

        const segmentDuration = p2.timeOffset - p1.timeOffset;
        const alpha = segmentDuration > 0 ? Math.max(0, Math.min(1, (currentTime - p1.timeOffset) / segmentDuration)) : 0;

        if (p1.x === undefined || p1.y === undefined || p2.x === undefined || p2.y === undefined) return;

        const x1 = (p1.x - center.x) * scale;
        const z1 = -(p1.y - center.z) * scale; // Flipped to match track
        const x2 = (p2.x - center.x) * scale;
        const z2 = -(p2.y - center.z) * scale; // Flipped to match track

        const currentX = x1 + (x2 - x1) * alpha;
        const currentZ = z1 + (z2 - z1) * alpha;

        // Update Car Position
        meshRef.current.position.set(currentX, 0, currentZ);
        meshRef.current.lookAt(x2, 0, z2);

        // Update HUD with null safety checks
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
            {/* Rotate logic: Raw GLTF might face wrong way. Typically cars face +Z or -Z. 
                GPS math faces target. 
                If car is drifting/sideways, add rotation={[0, Math.PI, 0]} etc here. */}
            {/* Scaled to 1.5 for visibility while maintaining realistic proportions */}
            <primitive object={scene} scale={1.5} rotation={[0, Math.PI, 0]} />

            {/* Headlights for Night Mode effect */}
            <spotLight position={[0, 0.5, 2]} target-position={[0, 0, 10]} angle={0.5} penumbra={1} intensity={5} color="cyan" />
        </group>
    );
}

// Preload to avoid pop-in
useGLTF.preload('/car.glb');
