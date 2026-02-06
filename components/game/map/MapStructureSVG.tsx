import React from 'react';
import type { MapStructure, MapStructureDoor, MapStructureFeature, MapStructureRoom } from '../../../types';

interface MapStructureSVGProps {
  data: MapStructure;
  className?: string;
}

const getRoomPath = (room: MapStructureRoom) => {
  if (room.shape === 'circular') {
    const rx = room.width / 2;
    const ry = room.height / 2;
    const cx = room.x + rx;
    const cy = room.y + ry;
    return `M ${cx} ${cy - ry} a ${rx} ${ry} 0 1 0 0 ${2 * ry} a ${rx} ${ry} 0 1 0 0 -${2 * ry}`;
  }
  return `M ${room.x} ${room.y} h ${room.width} v ${room.height} h -${room.width} z`;
};

const renderDoor = (door: MapStructureDoor, index: number) => {
  const isHorizontal = door.orientation === 'horizontal';
  const width = isHorizontal ? 20 : 7;
  const height = isHorizontal ? 7 : 20;
  const x = door.x - width / 2;
  const y = door.y - height / 2;
  const type = door.type || 'door';
  const isOpen = type === 'open';
  const isSecret = type === 'secret_door';
  const stroke = isOpen ? '#94a3b8' : isSecret ? '#c084fc' : '#f59e0b';
  const fill = isOpen ? 'transparent' : isSecret ? 'rgba(192, 132, 252, 0.25)' : 'rgba(245, 158, 11, 0.5)';
  const dash = isOpen ? '4 3' : undefined;

  return (
    <rect
      key={`door-${index}`}
      x={x}
      y={y}
      width={width}
      height={height}
      fill={fill}
      stroke={stroke}
      strokeWidth={isOpen ? 1.5 : 2}
      strokeDasharray={dash}
      rx={isHorizontal ? 2 : 3}
    />
  );
};

const renderFeature = (feature: MapStructureFeature, index: number) => {
  const type = feature.type || 'feature';
  const color = type.includes('trap')
    ? '#ef4444'
    : type.includes('chest')
      ? '#f59e0b'
      : type.includes('statue')
        ? '#38bdf8'
        : type.includes('fountain')
          ? '#22d3ee'
          : '#a3e635';

  if (type.includes('trap')) {
    return (
      <polygon
        key={`feature-${index}`}
        points={`${feature.x},${feature.y - 6} ${feature.x - 6},${feature.y + 6} ${feature.x + 6},${feature.y + 6}`}
        fill={`${color}55`}
        stroke={color}
        strokeWidth={1.5}
      />
    );
  }
  if (type.includes('chest')) {
    return (
      <rect
        key={`feature-${index}`}
        x={feature.x - 5}
        y={feature.y - 5}
        width={10}
        height={10}
        fill={`${color}55`}
        stroke={color}
        strokeWidth={1.5}
        rx={2}
      />
    );
  }
  if (type.includes('statue')) {
    return (
      <rect
        key={`feature-${index}`}
        x={feature.x - 4}
        y={feature.y - 7}
        width={8}
        height={14}
        fill={`${color}55`}
        stroke={color}
        strokeWidth={1.5}
        rx={3}
      />
    );
  }
  return (
    <circle
      key={`feature-${index}`}
      cx={feature.x}
      cy={feature.y}
      r={5}
      fill={`${color}55`}
      stroke={color}
      strokeWidth={1.5}
    />
  );
};

const getRoomPalette = (room: MapStructureRoom) => {
  const type = (room.type || '').toLowerCase();
  if (type.includes('entrance')) return { fill: 'rgba(30, 41, 59, 0.95)', stroke: '#60a5fa' };
  if (type.includes('corridor')) return { fill: 'rgba(15, 23, 42, 0.95)', stroke: '#38bdf8' };
  if (type.includes('boss')) return { fill: 'rgba(59, 23, 23, 0.95)', stroke: '#f87171' };
  if (type.includes('secret')) return { fill: 'rgba(49, 35, 80, 0.95)', stroke: '#c084fc' };
  if (type.includes('hall')) return { fill: 'rgba(30, 58, 80, 0.92)', stroke: '#38bdf8' };
  return { fill: room.color || 'rgba(15, 23, 42, 0.9)', stroke: 'rgba(59, 130, 246, 0.45)' };
};

const getRoomLabel = (room: MapStructureRoom) => {
  if (room.name && room.name.trim()) return room.name.trim();
  if (room.type && room.type.trim()) return room.type.trim();
  return room.id;
};

export const MapStructureSVG: React.FC<MapStructureSVGProps> = ({ data, className }) => {
  return (
    <svg
      width={data.mapSize.width}
      height={data.mapSize.height}
      viewBox={`0 0 ${data.mapSize.width} ${data.mapSize.height}`}
      className={className || 'block bg-[#050505]'}
    >
      <defs>
        <pattern id="map-structure-grid" width={20} height={20} patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(255, 255, 255, 0.05)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#map-structure-grid)" />

      <g className="map-structure-rooms">
        {data.rooms.map(room => {
          const palette = getRoomPalette(room);
          const label = getRoomLabel(room);
          const labelX = room.x + room.width / 2;
          const labelY = room.y + room.height / 2;
          const labelWidth = Math.max(48, label.length * 7);
          return (
            <g key={room.id}>
              <path
                d={getRoomPath(room)}
                fill={palette.fill}
                stroke={palette.stroke}
                strokeWidth={2}
                className="transition-colors duration-300"
              >
                {room.description && <title>{room.description}</title>}
              </path>
              <rect
                x={labelX - labelWidth / 2}
                y={labelY - 10}
                width={labelWidth}
                height={20}
                rx={6}
                fill="rgba(2, 6, 23, 0.75)"
                stroke="rgba(148, 163, 184, 0.3)"
                strokeWidth={1}
              />
              <text
                x={labelX}
                y={labelY + 1}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={11}
                fill="#e2e8f0"
              >
                {label}
              </text>
            </g>
          );
        })}
      </g>

      <g className="map-structure-doors">
        {data.doors.map(renderDoor)}
      </g>

      <g className="map-structure-features">
        {data.features.map(renderFeature)}
      </g>
    </svg>
  );
};
