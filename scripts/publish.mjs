// Publishes to GitHub Pages. The game goes in play/ on the gh-pages branch, and the
// pairing spike stays at the top. With --spike, the spike's page is updated instead.
// With --dry-run, it only shows what would change.

import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";

const options = process.argv.slice(2);
const unknown = options.filter((option) => option !== "--dry-run" && option !== "--spike");
if (unknown.length > 0) fail(`Unknown option ${unknown[0]}`);
const dryRun = options.includes("--dry-run");
const spike = options.includes("--spike");
const branch = "refs/heads/gh-pages";

function fail(message) {
  console.error(message);
  process.exit(1);
}

const scratch = mkdtempSync(join(tmpdir(), "bastion-publish-"));
const env = { ...process.env, GIT_INDEX_FILE: join(scratch, "index") };
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const gitThere = (...args) => execFileSync("git", args, { encoding: "utf8", env }).trim();

try {
  process.chdir(git("rev-parse", "--show-toplevel"));
  const changes = git("status", "--porcelain");
  if (changes && !dryRun) fail("Commit everything first, so that the published version can be traced to a commit.");
  if (changes) console.log("Not everything is committed. Publishing for real would stop here.\n");

  const source = spike ? "spikes/pairing/public" : "dist";
  if (!spike) execFileSync("npm", ["run", "build"], { stdio: "inherit" });
  git("fetch", "origin", branch);
  const parent = git("rev-parse", "FETCH_HEAD");

  // Build the new tree in a separate index, so that the working folder is not touched.
  gitThere("read-tree", parent);
  const published = gitThere("ls-files").split("\n");
  const isOurs = (path) => path.startsWith("play/") !== spike && path !== ".nojekyll";
  const old = published.filter(isOurs);
  if (old.length > 0) gitThere("update-index", "--force-remove", "--", ...old);
  const files = readdirSync(source, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  for (const entry of files) {
    const file = join(entry.parentPath, entry.name);
    const path = (spike ? "" : "play/") + relative(source, file).split(sep).join("/");
    gitThere("update-index", "--add", "--cacheinfo", `100644,${git("hash-object", "-w", file)},${path}`);
  }
  const tree = gitThere("write-tree");
  if (tree === git("rev-parse", `${parent}^{tree}`)) {
    console.log("\nNothing to publish: this version is already there.");
  } else {
    const commit = git("commit-tree", tree, "-p", parent, "-m", `Publish the ${spike ? "pairing spike" : "game"} from ${git("rev-parse", "--short", "HEAD")}`);
    const changed = git("diff", "--name-status", parent, commit);
    if (changed.split("\n").some((line) => !isOurs(line.split("\t")[1]))) fail(`This would change other files:\n${changed}`);
    console.log(`\n${changed}\n`);
    if (dryRun) console.log("Dry run: nothing was published.");
    else {
      git("push", "origin", `${commit}:${branch}`);
      console.log("Published. GitHub takes a minute or two to show it.");
    }
  }
} finally {
  rmSync(scratch, { recursive: true });
}
