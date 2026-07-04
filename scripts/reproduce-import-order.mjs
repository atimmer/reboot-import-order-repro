import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const runs = Number.parseInt(process.argv[2] ?? "8", 10);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const generatedFiles = [
  "api/reboot_import_order_repro/v1/basic_data_type_rbt.ts",
  "api/reboot_import_order_repro/v1/basic_data_type_rbt_react.ts",
];

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? process.cwd(),
    env: options.env ?? process.env,
    encoding: "utf8",
    stdio: options.stdio ?? "pipe",
  });

  if (result.status !== 0) {
    if (result.stdout) {
      process.stdout.write(result.stdout);
    }
    if (result.stderr) {
      process.stderr.write(result.stderr);
    }
    process.exit(result.status ?? 1);
  }

  return result;
}

function runInTemporaryDirectory() {
  const temporaryRoot = mkdtempSync(join(tmpdir(), "reboot-import-order-repro-"));
  const filesToCopy = [".rbtrc", "package.json", "package-lock.json", "api", "scripts"];

  for (const file of filesToCopy) {
    if (!existsSync(join(root, file))) {
      continue;
    }

    cpSync(join(root, file), join(temporaryRoot, file), {
      recursive: true,
      filter: (source) =>
        !source.includes("node_modules") &&
        !source.includes(".git") &&
        !source.includes(".rbt"),
    });
  }

  console.log(`Using temporary working directory: ${temporaryRoot}`);
  console.log("Installing dependencies...");
  run("npm", ["install"], { cwd: temporaryRoot, stdio: "inherit" });

  console.log("Running repeated generation...");
  run("node", ["scripts/reproduce-import-order.mjs", String(runs)], {
    cwd: temporaryRoot,
    env: { ...process.env, REBOOT_IMPORT_ORDER_REPRO_INNER: "1" },
    stdio: "inherit",
  });
}

if (process.env.REBOOT_IMPORT_ORDER_REPRO_INNER !== "1") {
  runInTemporaryDirectory();
  process.exit(0);
}

function removeGeneratedFiles() {
  const directories = [
    "api/reboot_import_order_repro/v1",
    "api/rbt/v1alpha1",
  ];

  for (const directory of directories) {
    if (!existsSync(directory)) {
      continue;
    }

    for (const entry of readdirSync(directory)) {
      if (
        entry.endsWith("_pb.ts") ||
        entry.endsWith("_rbt.ts") ||
        entry.endsWith("_rbt_react.ts")
      ) {
        rmSync(join(directory, entry));
      }
    }
  }
}

function runGenerate() {
  run(join(process.cwd(), "node_modules/.bin/rbt"), [
    "--state-directory=.",
    "generate",
    "--working-directory=.",
    "api/",
    "--react=api/",
    "--nodejs=api/",
  ], {
    env: {
      ...process.env,
      npm_config_force: "true",
      PATH: `${join(process.cwd(), "node_modules/.bin")}:${process.env.PATH}`,
    },
  });
}

function hash(contents) {
  return createHash("sha256").update(contents).digest("hex");
}

function protobufImportBlock(contents) {
  const match = contents.match(
    /import \{\n([\s\S]*?)\n\} from "@bufbuild\/protobuf";/,
  );

  if (!match) {
    return null;
  }

  return match[1]
    .split("\n")
    .map((line) => line.replace(/[,\s]/g, ""))
    .filter(Boolean);
}

const observed = new Map();

for (let run = 1; run <= runs; run += 1) {
  removeGeneratedFiles();
  runGenerate();

  console.log(`RUN ${run}`);

  for (const file of generatedFiles) {
    const contents = readFileSync(file, "utf8");
    const order = protobufImportBlock(contents);
    const digest = hash(contents);

    console.log(`${file}`);
    console.log(`  @bufbuild/protobuf named import order: ${order?.join(",") ?? "(none)"}`);
    console.log(`  sha256: ${digest}`);

    if (order) {
      const key = `${file}:${order.join(",")}`;
      observed.set(key, (observed.get(key) ?? 0) + 1);
    }
  }
}

console.log("SUMMARY");
for (const [key, count] of observed) {
  console.log(`${count}x ${key}`);
}

if (observed.size <= generatedFiles.length) {
  console.log("No differing import orders were observed in this run.");
  process.exitCode = 1;
} else {
  console.log("Differing import orders were observed.");
}
