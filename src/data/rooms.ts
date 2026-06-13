import { RoomTemplate, TileType, Position, DoorInstance, WindPath, Direction } from '../types/game';

function getDirectionOffset(direction: Direction): Position {
  switch (direction) {
    case 'up': return { x: 0, y: -1 };
    case 'down': return { x: 0, y: 1 };
    case 'left': return { x: -1, y: 0 };
    case 'right': return { x: 1, y: 0 };
  }
}

function getOppositeDirection(direction: Direction): Direction {
  switch (direction) {
    case 'up': return 'down';
    case 'down': return 'up';
    case 'left': return 'right';
    case 'right': return 'left';
  }
}

function generateWindPaths(
  width: number,
  height: number,
  vents: Position[],
  hiddenDoors: Position[],
  traps: Position[],
  walls: Position[],
  entrance: Position,
  exit: Position
): WindPath[] {
  const windPaths: WindPath[] = [];
  const directions: Direction[] = ['up', 'down', 'left', 'right'];

  const allTargets = [...hiddenDoors, ...traps];

  for (const vent of vents) {
    const validDirections = directions.filter(dir => {
      const offset = getDirectionOffset(dir);
      const checkX = vent.x + offset.x;
      const checkY = vent.y + offset.y;
      return checkX > 0 && checkX < width - 1 && checkY > 0 && checkY < height - 1;
    });

    if (validDirections.length === 0) continue;

    const direction = validDirections[Math.floor(Math.random() * validDirections.length)];
    const offset = getDirectionOffset(direction);

    let currentPos = { ...vent };
    const path: Position[] = [{ ...vent }];
    let target: Position | null = null;

    for (let step = 0; step < Math.max(width, height); step++) {
      const nextX = currentPos.x + offset.x;
      const nextY = currentPos.y + offset.y;

      if (nextX <= 0 || nextX >= width - 1 || nextY <= 0 || nextY >= height - 1) break;

      const hitWall = walls.some(w => w.x === nextX && w.y === nextY);
      if (hitWall) break;

      currentPos = { x: nextX, y: nextY };
      path.push({ ...currentPos });

      const hitTarget = allTargets.find(t => t.x === nextX && t.y === nextY);
      if (hitTarget) {
        target = hitTarget;
        break;
      }

      if ((currentPos.x === entrance.x && currentPos.y === entrance.y) ||
          (currentPos.x === exit.x && currentPos.y === exit.y)) {
        break;
      }
    }

    if (path.length > 1) {
      windPaths.push({
        direction,
        strength: 2 + Math.floor(Math.random() * 2),
        source: { ...vent },
        target: target || { ...currentPos },
        path,
      });
    }
  }

  return windPaths;
}

function createEmptyRoom(width: number, height: number): TileType[][] {
  const tiles: TileType[][] = [];
  for (let y = 0; y < height; y++) {
    const row: TileType[] = [];
    for (let x = 0; x < width; x++) {
      if (x === 0 || x === width - 1 || y === 0 || y === height - 1) {
        row.push('wall');
      } else {
        row.push('floor');
      }
    }
    tiles.push(row);
  }
  return tiles;
}

function addEntranceExit(
  tiles: TileType[][],
  entrance: Position,
  exit: Position
): TileType[][] {
  const newTiles = tiles.map((row) => [...row]);
  newTiles[entrance.y][entrance.x] = 'entrance';
  newTiles[exit.y][exit.x] = 'exit';
  return newTiles;
}

export function generateRoomTemplate(depth: number): RoomTemplate {
  const width = 10 + Math.floor(Math.random() * 5);
  const height = 8 + Math.floor(Math.random() * 4);

  const isDamp = Math.random() < 0.3;

  let tiles = createEmptyRoom(width, height);

  const entrance: Position = { x: 1, y: Math.floor(height / 2) };
  const exit: Position = { x: width - 2, y: Math.floor(height / 2) };

  const wallCount = Math.floor(width * height * 0.1) + depth;
  const walls: Position[] = [];
  for (let i = 0; i < wallCount; i++) {
    const x = 2 + Math.floor(Math.random() * (width - 4));
    const y = 1 + Math.floor(Math.random() * (height - 2));
    if (
      !(x === entrance.x && y === entrance.y) &&
      !(x === exit.x && y === exit.y)
    ) {
      tiles[y][x] = 'wall';
      walls.push({ x, y });
    }
  }

  const stoneCount = 2 + Math.floor(Math.random() * 3) + Math.floor(depth / 2);
  for (let i = 0; i < stoneCount; i++) {
    const x = 2 + Math.floor(Math.random() * (width - 4));
    const y = 1 + Math.floor(Math.random() * (height - 2));
    if (
      tiles[y][x] === 'floor' &&
      !(x === entrance.x && y === entrance.y) &&
      !(x === exit.x && y === exit.y)
    ) {
      tiles[y][x] = 'stone';
    }
  }

  const plateCount = 1 + Math.floor(Math.random() * 2);
  const mechanisms = [];
  const doors: DoorInstance[] = [];
  for (let i = 0; i < plateCount; i++) {
    const doorId = `door_${i}`;
    let platePlaced = false;
    for (let attempt = 0; attempt < 50 && !platePlaced; attempt++) {
      const x = 2 + Math.floor(Math.random() * (width - 4));
      const y = 1 + Math.floor(Math.random() * (height - 2));
      if (tiles[y][x] === 'floor') {
        tiles[y][x] = 'pressurePlate';
        mechanisms.push({
          id: `plate_${i}`,
          type: 'pressurePlate' as const,
          position: { x, y },
          linkedDoorId: doorId,
          activated: false,
        });
        platePlaced = true;
      }
    }

    let doorPlaced = false;
    for (let attempt = 0; attempt < 50 && !doorPlaced; attempt++) {
      const doorX = Math.floor(width / 2) + Math.floor(Math.random() * 3) - 1;
      const doorY = 1 + Math.floor(Math.random() * (height - 2));
      if (
        (tiles[doorY]?.[doorX] === 'floor' || tiles[doorY]?.[doorX] === 'wall') &&
        !(doorX === entrance.x && doorY === entrance.y) &&
        !(doorX === exit.x && doorY === exit.y)
      ) {
        tiles[doorY][doorX] = 'door';
        doors.push({ position: { x: doorX, y: doorY }, doorId });
        doorPlaced = true;
      }
    }
  }

  tiles = addEntranceExit(tiles, entrance, exit);

  const trapCount = Math.floor(depth / 2) + Math.floor(Math.random() * 3);
  const traps = [];
  const trapPositions: Position[] = [];
  for (let i = 0; i < trapCount; i++) {
    const x = 2 + Math.floor(Math.random() * (width - 4));
    const y = 1 + Math.floor(Math.random() * (height - 2));
    if (tiles[y][x] === 'floor') {
      traps.push({
        id: `trap_${i}`,
        type: 'spike',
        position: { x, y },
        triggered: false,
        visible: false,
      });
      trapPositions.push({ x, y });
    }
  }

  const ventCount = Math.min(2, 1 + Math.floor(Math.random() * 2));
  const vents: Position[] = [];
  for (let i = 0; i < ventCount; i++) {
    for (let attempt = 0; attempt < 50; attempt++) {
      const x = 1 + Math.floor(Math.random() * (width - 2));
      const y = 1 + Math.floor(Math.random() * (height - 2));
      if (
        tiles[y][x] === 'wall' &&
        !(x === entrance.x && y === entrance.y) &&
        !(x === exit.x && y === exit.y)
      ) {
        tiles[y][x] = 'vent';
        vents.push({ x, y });
        break;
      }
    }
  }

  const hiddenDoorCount = Math.floor(Math.random() * 2);
  const hiddenDoors: Position[] = [];
  for (let i = 0; i < hiddenDoorCount; i++) {
    for (let attempt = 0; attempt < 50; attempt++) {
      const x = 1 + Math.floor(Math.random() * (width - 2));
      const y = 1 + Math.floor(Math.random() * (height - 2));
      if (
        tiles[y][x] === 'wall' &&
        !(x === entrance.x && y === entrance.y) &&
        !(x === exit.x && y === exit.y) &&
        !vents.some(v => v.x === x && v.y === y)
      ) {
        tiles[y][x] = 'hiddenDoor';
        hiddenDoors.push({ x, y });
        break;
      }
    }
  }

  const windPaths = generateWindPaths(
    width,
    height,
    vents,
    hiddenDoors,
    trapPositions,
    walls,
    entrance,
    exit
  );

  const relicCount = 1 + Math.floor(Math.random() * 3);
  const relics = [];
  for (let i = 0; i < relicCount; i++) {
    const x = 2 + Math.floor(Math.random() * (width - 4));
    const y = 1 + Math.floor(Math.random() * (height - 2));
    if (tiles[y][x] === 'floor') {
      tiles[y][x] = 'relic';
      relics.push({
        id: `relic_instance_${i}`,
        relicId: '',
        position: { x, y },
        collected: false,
      });
    }
  }

  const torchCount = 2 + Math.floor(Math.random() * 2);
  const torches: Position[] = [];
  for (let i = 0; i < torchCount; i++) {
    const x = 1 + Math.floor(Math.random() * (width - 2));
    const y = 1 + Math.floor(Math.random() * (height - 2));
    if (tiles[y][x] === 'wall') {
      torches.push({ x, y });
    }
  }

  return {
    id: `room_depth_${depth}_${Date.now()}`,
    name: `第 ${depth} 层遗迹`,
    width,
    height,
    tiles,
    mechanisms,
    doors,
    traps,
    relics,
    torches,
    isDamp,
    windPaths,
    vents,
    hiddenDoors,
  };
}

export const TUTORIAL_ROOM: RoomTemplate = {
  id: 'tutorial_room',
  name: '入口大厅',
  width: 12,
  height: 9,
  tiles: [
    ['wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall'],
    ['wall', 'entrance', 'floor', 'floor', 'floor', 'wall', 'wall', 'floor', 'floor', 'floor', 'exit', 'wall'],
    ['wall', 'floor', 'floor', 'stone', 'floor', 'wall', 'wall', 'floor', 'relic', 'floor', 'floor', 'wall'],
    ['wall', 'floor', 'floor', 'floor', 'floor', 'door', 'door', 'floor', 'floor', 'floor', 'floor', 'wall'],
    ['vent', 'floor', 'floor', 'floor', 'floor', 'wall', 'wall', 'floor', 'floor', 'floor', 'floor', 'hiddenDoor'],
    ['wall', 'floor', 'pressurePlate', 'floor', 'floor', 'wall', 'wall', 'floor', 'pressurePlate', 'floor', 'floor', 'wall'],
    ['wall', 'floor', 'floor', 'floor', 'floor', 'wall', 'wall', 'floor', 'floor', 'floor', 'floor', 'wall'],
    ['wall', 'floor', 'floor', 'floor', 'floor', 'wall', 'wall', 'floor', 'trap', 'floor', 'floor', 'wall'],
    ['wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall'],
  ],
  mechanisms: [
    {
      id: 'plate_1',
      type: 'pressurePlate',
      position: { x: 2, y: 5 },
      linkedDoorId: 'door_1',
      activated: false,
    },
    {
      id: 'plate_2',
      type: 'pressurePlate',
      position: { x: 8, y: 5 },
      linkedDoorId: 'door_2',
      activated: false,
    },
  ],
  doors: [
    {
      position: { x: 5, y: 3 },
      doorId: 'door_1',
    },
    {
      position: { x: 6, y: 3 },
      doorId: 'door_2',
    },
  ],
  traps: [
    {
      id: 'trap_1',
      type: 'spike',
      position: { x: 8, y: 7 },
      triggered: false,
      visible: false,
    },
  ],
  relics: [
    {
      id: 'relic_1',
      relicId: 'bronze_mirror',
      position: { x: 8, y: 2 },
      collected: false,
    },
  ],
  torches: [
    { x: 0, y: 1 },
    { x: 11, y: 1 },
  ],
  isDamp: false,
  windPaths: [
    {
      direction: 'right',
      strength: 3,
      source: { x: 0, y: 4 },
      target: { x: 11, y: 4 },
      path: [
        { x: 0, y: 4 }, { x: 1, y: 4 }, { x: 2, y: 4 }, { x: 3, y: 4 }, { x: 4, y: 4 },
      ],
    },
  ],
  vents: [
    { x: 0, y: 4 },
  ],
  hiddenDoors: [
    { x: 11, y: 4 },
  ],
};
