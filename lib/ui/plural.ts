/** "1 exercise", "3 exercises". */
export const plural = (n: number, one: string, many: string = `${one}s`): string =>
  `${n.toLocaleString()} ${n === 1 ? one : many}`;
