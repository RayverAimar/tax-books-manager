/** Name of the file at the end of a path, with either separator (Windows paths use backslashes). */
export function fileNameOf(filePath: string): string {
  return filePath.split(/[\\/]/).pop() || filePath;
}
