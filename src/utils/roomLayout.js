/* roomLayout.js: 방 배치(map)로 옆 방과 통하는 문 방향을 찾고, 작품·문을 room-gallery 벽 순서에 맞게 배치하는 함수 */
/* [LLM 사용] 방 위치로 문 방향을 찾고 벽 순서에 맞게 배치하는 계산 */

/* 미니맵 방향: n(위) e(오른쪽) s(아래) w(왼쪽) - 3D 방에서도 처음 보는 정면이 n, 오른쪽 벽이 e */
const ONE_ROOM_DIRS = ["n", "e", "s", "w"];

/* 두 구간 [a1, a2), [b1, b2) 가 겹치는지 */
const overlaps = (a1, a2, b1, b2) => a1 < b2 && b1 < a2;

/* b 방이 a 방의 어느 쪽에 붙어 있는지 (안 붙어 있으면 null) */
const sideOf = (a, b) => {
  if (b.x === a.x + a.w && overlaps(a.y, a.y + a.h, b.y, b.y + b.h)) return "e";
  if (b.x + b.w === a.x && overlaps(a.y, a.y + a.h, b.y, b.y + b.h)) return "w";
  if (b.y === a.y + a.h && overlaps(a.x, a.x + a.w, b.x, b.x + b.w)) return "s";
  if (b.y + b.h === a.y && overlaps(a.x, a.x + a.w, b.x, b.x + b.w)) return "n";
  return null;
};

/* 이 방과 벽을 맞대고 있는 방 → [{ dir: "e", room }, ...] (한 방향에 문은 하나, 먼저 찾은 방) */
export const getDoors = (rooms, room) => {
  const neighbors = rooms
    .filter((other) => other.id !== room.id)
    .map((other) => ({ dir: sideOf(room.map, other.map), room: other }))
    .filter(({ dir }) => dir);
  const dirs = neighbors.map(({ dir }) => dir);
  return neighbors.filter(({ dir }, i) => dirs.indexOf(dir) === i);
};

/*
 * 벽 count개를 넣었을 때 각 벽의 방향 (room-gallery 의 벽 순서와 같음)
 * - 4개 이하: 방 1칸 → n, e, s, w 순
 * - 5개 이상: 칸을 오른쪽(동쪽)으로 이어 붙인 복도 → 앞쪽 긴 벽들(n) → 끝 벽(e) → 뒤쪽 긴 벽들(s) → 시작 벽(w)
 */
export const getWallDirections = (count) => {
  const rooms = Math.ceil((count - 2) / 2) || 1;

  /* i번째(1부터) 벽의 방향 */
  const dirOf = (i) => {
    if (rooms === 1) return ONE_ROOM_DIRS[i - 1];
    if (i <= rooms) return "n";
    if (i === rooms + 1) return "e";
    if (i < rooms * 2 + 2) return "s";
    return "w";
  };

  return [...Array(count)].map((_, i) => dirOf(i + 1));
};

/* 벽 count개에 문·작품을 놓아 봄 - 문 방향 벽이 없거나 작품 자리가 모자라면 null */
const placeWalls = (count, doors, artworks) => {
  const dirs = getWallDirections(count);

  /* 문: 각 문 방향의 첫 번째 벽 번호 (없으면 -1) */
  const doorIndexes = doors.map(({ dir }) => dirs.indexOf(dir));
  if (doorIndexes.includes(-1)) return null;

  /* 문이 아닌 벽 번호들 → 작품이 순서대로 차지함 */
  const freeIndexes = dirs.map((_, i) => i).filter((i) => !doorIndexes.includes(i));
  if (freeIndexes.length < artworks.length) return null;

  /* 벽마다 문 / 작품 / 빈 벽 객체를 새로 만들어 돌려줌 */
  return dirs.map((dir, i) => {
    const d = doorIndexes.indexOf(i);
    if (d >= 0) return { type: "door", dir, door: doors[d].room };
    const a = freeIndexes.indexOf(i);
    if (a < artworks.length) return { type: "artwork", dir, artwork: artworks[a] };
    return { type: "empty", dir };
  });
};

/*
 * 벽 목록 만들기 → [{ type: "artwork" | "door" | "empty", dir, artwork?, door? }, ...] (room-gallery에 넣는 순서)
 * - 문은 옆 방 방향과 같은 방향의 벽에 문만 따로 둠 (작품 벽과 공유하지 않음)
 * - 그 방향 벽이 생길 때까지 벽 수를 늘리고, 남는 벽은 빈 벽
 */
export const buildWalls = (rooms, room) => {
  const doors = getDoors(rooms, room);
  const { artworks } = room;
  const base = artworks.length + doors.length;

  /* 벽 수를 base개부터 8개 늘려 보며 처음으로 배치되는 것 */
  const walls = [...Array(8)]
    .map((_, n) => placeWalls(base + n, doors, artworks))
    .find((w) => w);

  /* 어디에도 못 놓았으면 작품만 배치 */
  return (
    walls ||
    artworks.map((artwork, i) => ({
      type: "artwork",
      dir: getWallDirections(artworks.length)[i],
      artwork,
    }))
  );
};
