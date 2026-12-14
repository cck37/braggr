import { join } from "node:path";

/** Reads test/fixtures/<game>/<name>.txt */
export const fixture = (game: string, name: string) =>
  Bun.file(join(import.meta.dir, "fixtures", game, `${name}.txt`)).text();
