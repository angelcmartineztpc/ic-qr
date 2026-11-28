import "server-only";

import { getEnv } from "../env";
import { getStorage } from "../storage";
import { ProjectLibrary } from "./library";

let library: ProjectLibrary | undefined;

export function getProjectLibrary(): ProjectLibrary {
  library ??= new ProjectLibrary(getStorage(), getEnv().STORAGE_KEY_PREFIX);
  return library;
}
