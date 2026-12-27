import { execFile as callback } from "node:child_process";
import {
  closeSync, fstatSync, lstatSync, mkdirSync, mkdtempSync, openSync, realpathSync,
  rmdirSync, unlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir, devNull } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { LIMITS } from "./constants.mjs";

const execFile = promisify(callback);

function verifyIdentity(path, expected) {
  const current = lstatSync(path);
  if (current.dev !== expected.dev || current.ino !== expected.ino || current.isSymbolicLink()) {
    throw new Error(`Temporary patch path changed; preserved ${path}`);
  }
}

// Only generated names and text that passed redaction may enter this directory.
async function isolatedDiff(pairs, { execute = execFile, temporaryRoot = tmpdir() } = {}) {
  const single = pairs.length === 1;
  const directory = mkdtempSync(join(realpathSync.native(temporaryRoot), "hope-diff-patch-"));
  const directories = new Map([[directory, lstatSync(directory)]]);
  const files = new Map();
  try {
    for (const side of ["before", "after"]) {
      const target = join(directory, side);
      if (!single) {
        mkdirSync(target, 0o700);
        directories.set(target, lstatSync(target));
      }
      for (const [index, pair] of pairs.entries()) {
        const path = single ? target : join(target, fileName(index));
        const handle = openSync(path, "wx", 0o600);
        try {
          files.set(path, fstatSync(handle));
          writeFileSync(handle, pair[side]);
        } finally {
          closeSync(handle);
        }
      }
    }
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.toUpperCase().startsWith("GIT_")));
    env.GIT_CONFIG_NOSYSTEM = "1";
    env.GIT_CONFIG_GLOBAL = devNull;
    env.GIT_ATTR_NOSYSTEM = "1";
    env.GIT_CEILING_DIRECTORIES = dirname(directory);
    try {
      const { stdout } = await execute("git", [
        "-c", `core.attributesFile=${devNull}`, "-c", "diff.algorithm=myers",
        "diff", "--no-index", "--no-ext-diff", "--no-textconv", "--no-color", "--text", "--unified=3",
        "--", "before", "after",
      ], {
        cwd: directory, env, encoding: "utf8", shell: false, timeout: 10_000,
        maxBuffer: 4 * (single ? LIMITS.safeBodyBytes : LIMITS.safeBodyTotalBytes),
      });
      return stdout;
    } catch (error) {
      if (error.code !== 1 || typeof error.stdout !== "string") throw new Error("Cannot reconstruct this patch");
      return error.stdout;
    }
  } finally {
    // Check ancestors before touching children. Never recursively remove a directory.
    try {
      for (const [path, expected] of directories) verifyIdentity(path, expected);
      for (const [path, expected] of files) {
        verifyIdentity(path, expected);
        unlinkSync(path);
      }
      for (const path of [...directories.keys()].reverse()) rmdirSync(path);
    } catch (cause) {
      const error = new Error(`Could not safely clean reconstructed patch files; preserved ${directory}`, { cause });
      error.code = "HOPE_PATCH_CLEANUP_FAILED";
      error.preservedPath = directory;
      throw error;
    }
  }
}

/** Reconstruct only missing/truncated patches, without cloning or running repository code. */
export async function diffText(before, after, options) {
  const output = await isolatedDiff([{ before, after }], options);
  const start = output.indexOf("@@ ");
  return start === -1 ? "" : output.slice(start).replace(/\n$/u, "");
}

const fileName = (index) => String(index).padStart(String(LIMITS.changedFiles).length, "0");

/** Diff an ordered, byte-bounded group of unequal text pairs in one isolated Git invocation. */
async function directoryPatches(pairs, options) {
  const output = await isolatedDiff(pairs, options);
  // Git prefixes every hunk row. Only a literal LF can introduce another file,
  // even if the source contains Unicode line separators and forged diff headers.
  const marker = "diff --git ";
  if (!output.startsWith(marker) || !output.endsWith("\n")) throw new Error("Incomplete directory diff");
  const sections = output.slice(marker.length, -1).split(`\n${marker}`);
  if (sections.length !== pairs.length) throw new Error("Incomplete directory diff");
  return sections.map((section, index) => {
    const name = fileName(index);
    const start = section.indexOf("\n@@ ");
    if (start < 0 || !section.startsWith(`a/before/${name} b/after/${name}\n`)) throw new Error("Unexpected directory diff entry");
    return section.slice(start + 1);
  });
}

// If the directory diff fails, isolate the failure to the affected files.
export async function diffTextPairs(pairs, options) {
  if (pairs.length > 1) {
    try {
      return await directoryPatches(pairs, options);
    } catch (error) {
      if (error.code === "HOPE_PATCH_CLEANUP_FAILED") throw error;
    }
  }
  const patches = [];
  for (const { before, after } of pairs) {
    try {
      patches.push(await diffText(before, after, options));
    } catch (error) {
      if (error.code === "HOPE_PATCH_CLEANUP_FAILED") throw error;
      patches.push(undefined);
    }
  }
  return patches;
}
