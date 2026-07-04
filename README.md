# Reboot TypeScript Codegen Import Order Reproduction

This repository is a minimal Reboot project that reproduces nondeterministic
named import ordering in generated TypeScript files.

The source API is a single Reboot type named `BasicDataType`:

- `api/reboot_import_order_repro/v1/basic_data_type.ts`

The reproduction script repeatedly removes generated Reboot files, runs
`rbt generate`, and prints the actual `@bufbuild/protobuf` named import order
and SHA-256 hash from each generated file.

## Reproduce

```sh
node scripts/reproduce-import-order.mjs
```

You can pass the number of runs:

```sh
node scripts/reproduce-import-order.mjs 12
```

The script copies this minimal project to a temporary directory, runs
`npm install` there, and then repeatedly runs `rbt generate`. This keeps the
reproduction focused on generated output. It also avoids a separate
`@reboot-dev/reboot@1.2.1` native install-script issue when a checkout path
contains spaces.

On an affected setup, repeated runs produce different import orders in one or
both files:

- `api/reboot_import_order_repro/v1/basic_data_type_rbt.ts`
- `api/reboot_import_order_repro/v1/basic_data_type_rbt_react.ts`

## Environment Used When Creating This Repro

- Reboot: `1.2.1`
- Node dependencies are pinned in `package.json`.
