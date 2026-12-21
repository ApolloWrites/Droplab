'use client';

import { useRef, useState, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Stage, Float, PerspectiveCamera, Gltf, useGLTF } from '@react-three/drei';
import * as THREE from 'three';

// Define our Pose type
export type CharacterPose = 'idle' | 'heroic' | 'stealth' | 'victory' | 'flying';

const MODEL_URL = "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/RobotExpressive/glTF-Binary/RobotExpressive.glb";

// A real high-quality 3D character using glTF
function HeroCharacter({ pose }: { pose: CharacterPose }) {
  const group = useRef<THREE.Group>(null!);

  // Pose-based transformations for the glTF model
  const poseSettings = useMemo(() => {
    switch (pose) {
      case 'heroic':
        return { 
          rotation: [0, 0, 0], 
          position: [0, -1, 0], 
          scale: 0.8,
          animation: "Idle" // RobotExpressive has built-in animations
        };
      case 'stealth':
        return { 
          rotation: [0.3, 0, 0], 
          position: [0, -1.2, 0.5], 
          scale: 0.7,
          animation: "Walking"
        };
      case 'victory':
        return { 
          rotation: [-0.2, 0, 0], 
          position: [0, -0.5, 0], 
          scale: 0.9,
          animation: "Jump"
        };
      case 'flying':
        return { 
          rotation: [1.2, 0, 0], 
          position: [0, 0, 1], 
          scale: 0.8,
          animation: "Idle"
        };
      default: // idle
        return { 
          rotation: [0, 0, 0], 
          position: [0, -1, 0], 
          scale: 0.8,
          animation: "Idle"
        };
    }
  }, [pose]);

  return (
    <group ref={group} rotation={poseSettings.rotation as any} position={poseSettings.position as any}>
      <Float speed={pose === 'flying' ? 5 : 2} rotationIntensity={0.2} floatIntensity={0.5}>
        <Gltf 
          src={MODEL_URL} 
          scale={poseSettings.scale} 
          castShadow 
          receiveShadow
        />
      </Float>
    </group>
  );
}

export default function CharacterViewer({ pose = 'idle' }: { pose?: CharacterPose }) {
  return (
    <div className="w-full h-[500px] bg-slate-900 rounded-[2rem] overflow-hidden shadow-2xl relative border-4 border-slate-800 text-white">
      <div className="absolute top-6 left-6 z-10 flex flex-col gap-2">
        <span className="bg-blue-500/20 text-blue-400 px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest border border-blue-500/30 backdrop-blur-md w-fit">
          3D Preview Mode
        </span>
        <span className="bg-indigo-500/20 text-indigo-300 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border border-indigo-500/30 backdrop-blur-md w-fit">
          Pose: {pose}
        </span>
      </div>
      
      <div className="absolute bottom-6 left-6 z-10 space-y-2">
        <p className="text-slate-400 text-xs font-bold uppercase tracking-tighter">Controls</p>
        <div className="flex gap-2">
          <div className="bg-white/5 backdrop-blur-sm p-2 rounded-lg border border-white/10 text-[10px] font-medium">
            🖱️ Rotate
          </div>
          <div className="bg-white/5 backdrop-blur-sm p-2 rounded-lg border border-white/10 text-[10px] font-medium">
            🖱️ Pan
          </div>
          <div className="bg-white/5 backdrop-blur-sm p-2 rounded-lg border border-white/10 text-[10px] font-medium">
            🖱️ Zoom
          </div>
        </div>
      </div>

      <Canvas shadows dpr={[1, 2]}>
        <PerspectiveCamera makeDefault position={[0, 0.5, 6]} fov={40} />
        <Stage intensity={0.5} environment="city" adjustCamera={false}>
          <HeroCharacter pose={pose} />
        </Stage>
        <OrbitControls makeDefault minPolarAngle={0} maxPolarAngle={Math.PI / 1.75} />
      </Canvas>
    </div>
  );
}
