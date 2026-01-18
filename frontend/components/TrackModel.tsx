import { useGLTF } from '@react-three/drei';

interface TrackModelProps {
  scale: number;
}

export default function TrackModel({ scale }: TrackModelProps) {
  const { scene } = useGLTF('/track.glb');
  // GLB models are typically in meters. GPS data is scaled by 0.01.
  // To make the track visible and match GPS coordinates, we need to scale it up significantly.
  // The GPS scale (0.01) is for coordinate transformation, not model size.
  const modelScale = 100; // Scale up the model 100x to make it visible
  return <primitive object={scene} scale={[modelScale, modelScale, modelScale]} position={[0, -1, 0]} />;
}

// Preload to avoid pop-in
useGLTF.preload('/track.glb');
