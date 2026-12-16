import { createElement, memo, type ReactNode } from "react";
import { cropBox, type CustomArt, type Frame, type Shape } from "./custom-art";


function renderShape(shape: Shape, key = 0): ReactNode {
  const props = Object.fromEntries(Object.entries(shape.attrs).map(([name, value]) => [name.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), value]));
  return createElement(shape.tag, { ...props, key }, shape.children.map(renderShape));
}

const VectorPaths = memo(function VectorPaths({ root }: { root: Shape }) {
  return renderShape(root);
});

export function CustomDrawing({ id, art, frame, src, named, y, height, width }: { id: string; width: number; art?: CustomArt; frame: Frame; src: string; named: boolean; y: number; height: number }) {
  const drawing = named && art?.paws || art?.main;
  const { x, y: dy, zoom, angle = 0 } = frame;
  const anchor = named ? height : height / 2;
  const crop = cropBox({ width, height, y }, frame, named);
  const clip = "drawing-clip-" + id;
  return <svg data-drawing-box="" x={50 - width / 2} y={y} width={width} height={height} overflow="visible">
    <defs>
      <clipPath id={clip}>
        {frame.circle
          ? <circle cx={width / 2} cy={crop.y + crop.height / 2} r={crop.height / 2} />
          : <rect x={crop.x} y={crop.y} width={crop.width} height={crop.height} />}
      </clipPath>
      <clipPath id={clip + "-edge"}><circle cx={width / 2} cy={50 - y} r={46} /></clipPath>
    </defs>
    <g clipPath={crop.width > width || crop.height > height ? "url(#" + clip + "-edge)" : undefined}>
      <g clipPath={"url(#" + clip + ")"}>
        <g transform={`translate(${width * x / 100} ${height * dy / 100}) rotate(${angle} ${width / 2} ${height / 2}) translate(${width / 2} ${anchor}) scale(${zoom / 100}) translate(${-width / 2} ${-anchor})`}>
          {drawing ? <svg width={width} height={height} viewBox={drawing.box} preserveAspectRatio={named ? "xMidYMax meet" : "xMidYMid meet"} overflow="hidden"><VectorPaths root={drawing.root} /></svg>
            : <image href={src} width={width} height={height} preserveAspectRatio={named ? "xMidYMax meet" : "xMidYMid meet"} />}
        </g>
      </g>
    </g>
  </svg>;
}
