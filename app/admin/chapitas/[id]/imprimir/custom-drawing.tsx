import { createElement, memo, type ReactNode } from "react";
import { opaquePaint, type drawingBounds, cropBox, pawCenter, type CustomArt, type Frame, type PawPair, type Shape } from "./custom-art";


function renderShape(shape: Shape, key = 0, opaque = false): ReactNode {
  const props = Object.fromEntries(Object.entries(shape.attrs).map(([name, value]) => [name.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), opaque ? opaquePaint(name, value) : value]));
  return createElement(shape.tag, { ...props, key }, shape.children.map((child, index) => renderShape(child, index, opaque)));
}

const VectorPaths = memo(function VectorPaths({ root, solidId }: { root: Shape; solidId?: string }) {
  if (!solidId) return renderShape(root);
  // Superponer el mismo vector reduce las líneas de fondo entre trazados contiguos.
  // No se duplican los datos guardados ni se aplican filtros de mapa de bits.
  return <>
    <g id={solidId}>{renderShape(root, 0, true)}</g>
    <use href={"#" + solidId} />
    <use href={"#" + solidId} />
  </>;
});

export function CustomDrawing({ titleRadius, id, art, faceOnly, frame, src, named, bounds, chest, imageY = 0 }: {
  titleRadius?: number; faceOnly?: boolean; id: string; art?: CustomArt; frame: Frame;
  chest?: { color: string; edge: number };
  imageY?: number; src: string; named: boolean; bounds: ReturnType<typeof drawingBounds>;
}) {
  const { width, height, y } = bounds;
  const drawing = named && !faceOnly && art?.paws || art?.main;
  const { x, y: dy, zoom, angle = 0 } = frame;
  const anchor = named ? height : height / 2;
  const crop = cropBox(bounds, frame, named);
  const transform = `translate(${width * x / 100} ${height * dy / 100}) rotate(${angle} ${width / 2} ${height / 2}) translate(${width / 2} ${anchor}) scale(${zoom / 100}) translate(${-width / 2} ${-anchor})`;
  const clip = "drawing-clip-" + id;
  return <svg data-drawing-box="" x={50 - width / 2} y={y} width={width} height={height} overflow="visible">
    <defs>
      {chest && <clipPath id={clip + "-chest"}>
        <rect width={width} height={chest.edge - y - 0.4} />
      </clipPath>}
      <clipPath id={clip}>
        {frame.circle
          ? <circle cx={width / 2} cy={crop.y + crop.height / 2} r={crop.height / 2} />
          : <rect x={crop.x} y={crop.y} width={crop.width} height={crop.height} />}
      </clipPath>
      {titleRadius && <clipPath id={clip + "-title"}>
        <circle cx={width / 2} cy={50 - y} r={titleRadius - 1.25} />
        <rect x={width / 2 - 50} y={39 - y} width="100" height="61" />
      </clipPath>}
      <clipPath id={clip + "-edge"}><circle cx={width / 2} cy={50 - y} r={46} /></clipPath>
    </defs>
    <g clipPath={bounds.safeEdge || crop.width > width || crop.height > height ? "url(#" + clip + "-edge)" : undefined}>
      <g clipPath={titleRadius ? "url(#" + clip + "-title)" : undefined}>
        <g clipPath={"url(#" + clip + ")"}>
          {chest && <g clipPath={"url(#" + clip + "-chest)"}>
            <g transform={transform}>
              <path data-catalog-chest="" transform={`translate(${width / 2} ${height}) scale(${height / 52})`}
                d="M-14 0 Q-14 -14 0 -16 Q14 -14 14 0Z" fill={chest.color} stroke="#211d1c" strokeWidth=".65" />
            </g>
          </g>}
          <g transform={transform}>
            {drawing ? <svg width={width} height={height} viewBox={drawing.box} preserveAspectRatio={named ? "xMidYMax meet" : "xMidYMid meet"} overflow="hidden"><VectorPaths root={drawing.root} solidId={art?.fixTransparency ? clip + "-solid" : undefined} /></svg>
              : <image href={src} y={imageY} width={width} height={height} preserveAspectRatio={named ? "xMidYMax meet" : "xMidYMid meet"} />}
          </g>
        </g>
      </g>
    </g>
  </svg>;
}

// La base de los dedos queda anclada al borde de la placa al cambiar la escala.
const coats = {
  short: "M-4.9 -2.6C-5 -5.2 -3 -7.6 .2 -7.6C3.2 -7.6 5 -5.6 5 -2.8C5 -.6 3.2 .1 1.75 -.8Q.15 .65 -1.58 -.75C-3.6 .22 -4.95 -.93 -4.9 -2.6Z",
  long: "M-5 -3.5L-5.8 -3Q-5.8 -4.75 -4.35 -5.9L-5.1 -6Q-3.65 -7.7 -1.55 -7.45L-2.1 -8.25Q.6 -8.35 2.05 -7.23L2 -7.98Q4.1 -7.2 4.5 -5.66L5.2 -6Q5.95 -4.85 5.33 -3L4.92 -3.4C5.35 -.95 3.45 .2 1.73 -.8Q.1 .65 -1.62 -.75Q-5.16 .38 -5 -3.5Z",
  curly: "M-5 -3.35C-6.5 -4.2 -5.65 -6 -4.48 -6.13Q-4.62 -8 -2.3 -7.47C-1.9 -9 .35 -9 .87 -7.8Q3.23 -8.88 3.9 -6.7Q6.16 -6.42 5.25 -4.57Q6.5 -3.56 4.95 -2.36C5.03 -.42 3.21 .23 1.7 -.77Q0 .71 -1.61 -.74C-3.53 .35 -5.34 -.96 -5 -3.35Z",
};

export function PawShape({ pair, fine = true }: { pair: PawPair; fine?: boolean }) {
  if (pair.svg) return <svg x="-5.5" y="-8" width="11" height="8" viewBox={pair.svg.box} preserveAspectRatio="xMidYMax meet" overflow="hidden">
    <VectorPaths root={pair.svg.root} />
  </svg>;
  const ink = fine ? "#322623" : "#291d1a";
  return <g strokeLinejoin="round" strokeLinecap="round">
    <path fill={pair.color} d={coats[pair.coat]} />
    <path fill="#461c0c" opacity=".16" d="M-4.7 -3.7Q-3.9 -1.3 -1.72 -1.83Q.3 -.7 1.8 -1.83Q3.7 -1.2 4.92 -3.42Q5.11 -.04 1.74 -.8Q0 .55 -1.6 -.78Q-5 .38 -4.7 -3.7Z" />
    <path fill="none" stroke={ink} strokeWidth={fine ? .52 : .58} d={coats[pair.coat]} />
    <path fill="none" stroke={ink} strokeWidth={fine ? .43 : .48} d="M-1.6 -.76Q-2 -1.55 -1.53 -2.8M1.74 -.79Q2.02 -1.73 1.59 -2.84" />
    {pair.coat === "long" && <path fill="none" stroke={ink} strokeOpacity=".42" strokeWidth=".32" d="M-3.8 -4.3L-2.36 -5.52L-2.5 -4.8M.18 -4.6L.86 -5.75L1.65 -4.89M3.1 -5.03L3.93 -3.96" />}
    {pair.coat === "curly" && <path fill="none" stroke={ink} strokeOpacity=".48" strokeWidth=".35" d="M-3.7 -4.74Q-3.04 -6.41 -1.71 -5.43M.2 -5.5Q1.35 -6.94 2.37 -5.2Q3.5 -5.62 3.7 -4.57" />}
    <path fill="none" stroke="#fff" strokeWidth=".6" strokeOpacity=".45" d="M-3.5 -3.05Q-3.35 -3.65 -2.86 -3.85M-.6 -3.46Q-.2 -3.9 .3 -3.73" />
  </g>;
}

export function Paws({ pair, top, offset, fine }: { fine: boolean; pair: PawPair; top: number; offset: number }) {
  const scale = pair.size / 100;
  return <g data-paw-pair="" transform={`translate(${pawCenter(pair, offset)} ${top + 2.7 - pair.height / 10})`}>
    {[-1, 1].map(side => <g key={side} transform={`translate(${side * pair.spacing / 2} 0) scale(${-side * scale} ${scale})`}><PawShape fine={fine} pair={pair} /></g>)}
  </g>;
}
