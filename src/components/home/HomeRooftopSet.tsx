import { useEffect, useMemo } from "react";
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

function makePaverTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) return null;

  const tileSize = 128;
  let seed = 37;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let row = 0; row < 4; row += 1) {
    const offset = row % 2 === 0 ? 0 : tileSize / 2;
    for (let column = -1; column < 4; column += 1) {
      const stone = 100 + Math.floor(random() * 28);
      context.fillStyle = "#363334";
      context.fillRect(
        column * tileSize + offset,
        row * tileSize,
        tileSize,
        tileSize,
      );
      context.fillStyle = `rgb(${stone + 7}, ${stone}, ${stone - 5})`;
      context.fillRect(
        column * tileSize + offset + 2,
        row * tileSize + 2,
        tileSize - 4,
        tileSize - 4,
      );
    }
  }
  for (let grain = 0; grain < 19000; grain += 1) {
    context.fillStyle = random() > 0.52 ? "#e2d3b622" : "#221e2030";
    context.fillRect(
      random() * 512,
      random() * 512,
      0.4 + random() * 2.5,
      1 + random(),
    );
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(7, 5);
  texture.anisotropy = 4;
  return texture;
}

function Surface({
  size,
  position,
  color,
  metalness = 0,
  emissive,
}: {
  size: [number, number, number];
  position: [number, number, number];
  color: string;
  metalness?: number;
  emissive?: string;
}) {
  return (
    <mesh position={position} castShadow={!emissive} receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        metalness={metalness}
        roughness={metalness ? 0.43 : 0.86}
        emissive={emissive}
        emissiveIntensity={emissive ? 1.15 : 0}
      />
    </mesh>
  );
}

function Planter({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.25, 0]} receiveShadow>
        <cylinderGeometry args={[0.4, 0.33, 0.5, 20]} />
        <meshStandardMaterial color="#514942" roughness={0.92} />
      </mesh>
      {Array.from({ length: 13 }, (_, i) => {
        const angle = (i * Math.PI * 2) / 13;
        const radius = i % 2 === 0 ? 0.18 : 0.24;
        return (
          <group key={i} rotation={[0, angle, 0]}>
            <mesh
              position={[radius, 0.65 + (i % 3) * 0.09, 0]}
              rotation={[0, 0, -0.48 - (i % 3) * 0.2]}
              scale={[0.085, 0.28, 0.026]}
            >
              <sphereGeometry args={[1, 8, 5]} />
              <meshStandardMaterial
                color={i % 2 === 0 ? "#4c573e" : "#303f34"}
                roughness={0.73}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export function HomeRooftopSet() {
  const paving = useMemo(makePaverTexture, []);
  useEffect(() => () => paving?.dispose(), [paving]);

  return (
    <>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 2.4]}
        receiveShadow
      >
        <planeGeometry args={[21, 15]} />
        <meshStandardMaterial
          color={paving ? "#ffffff" : "#746a64"}
          map={paving}
          roughness={0.92}
        />
      </mesh>
      <group position={[-4, 0, -3.6]}>
        <Surface
          size={[2.55, 3.25, 0.45]}
          position={[0, 1.625, 0]}
          color="#67615d"
        />
        <Surface
          size={[2.8, 0.18, 1.05]}
          position={[0, 2.88, 0.38]}
          color="#534d4b"
        />
        <Surface
          size={[1.56, 1.88, 0.06]}
          position={[0.29, 1.48, 0.24]}
          color="#282d34"
          metalness={0.35}
        />
        <Surface
          size={[1.41, 1.73, 0.06]}
          position={[0.29, 1.48, 0.28]}
          color="#3b3431"
          emissive="#34241a"
        />
        <Surface
          size={[0.035, 1.79, 0.075]}
          position={[0.29, 1.48, 0.33]}
          color="#25282c"
        />
        <Surface
          size={[0.12, 0.29, 0.12]}
          position={[1.15, 2.13, 0.26]}
          color="#edc28f"
          emissive="#ca813e"
        />
      </group>
      <Surface
        size={[20, 0.55, 0.3]}
        position={[0, 0.275, -4.7]}
        color="#6c625a"
      />
      <Surface
        size={[20, 0.07, 0.4]}
        position={[0, 0.56, -4.7]}
        color="#91857a"
      />
      {[0.81, 1.08, 1.34].map((height) => (
        <Surface
          key={height}
          size={[20, 0.045, 0.065]}
          position={[0, height, -4.7]}
          color="#6c7377"
          metalness={0.5}
        />
      ))}
      {[-9, -6, -3, 0, 3, 6, 9].map((x) => (
        <Surface
          key={x}
          size={[0.062, 0.82, 0.072]}
          position={[x, 0.94, -4.7]}
          color="#646b70"
          metalness={0.5}
        />
      ))}
      {[-5.8, -2.7, 2.7, 5.8].map((x) => (
        <Surface
          key={x}
          size={[0.36, 0.09, 0.065]}
          position={[x, 0.34, -4.52]}
          color="#ffdca1"
          emissive="#ffad52"
        />
      ))}
      <group position={[-2.85, 0, -2.8]} rotation={[0, Math.PI * 0.12, 0]}>
        {[-0.7, 0.7].map((x) => (
          <Surface
            key={x}
            size={[0.11, 0.44, 0.43]}
            position={[x, 0.22, 0]}
            color="#33373b"
            metalness={0.38}
          />
        ))}
        {[-0.18, -0.06, 0.06, 0.18].map((z) => (
          <Surface
            key={z}
            size={[1.85, 0.065, 0.11]}
            position={[0, 0.46, z]}
            color="#78553c"
          />
        ))}
        {[0.69, 0.81, 0.93].map((y) => (
          <Surface
            key={y}
            size={[1.85, 0.11, 0.055]}
            position={[0, y, -0.23]}
            color="#78553c"
          />
        ))}
      </group>
      <Planter position={[-5.05, 0, -3.1]} />
      <Planter position={[2.75, 0, -3.4]} />
      <Planter position={[3.58, 0, -3.75]} />
    </>
  );
}
