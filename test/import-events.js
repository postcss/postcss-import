"use strict"
// builtin tooling
const { readFileSync } = require("fs")
const { resolve } = require("path")

// external tooling
const { default: test } = require("ava")
const postcss = require("postcss")

// plugin
const atImport = require("..")

test("should track missing files before the first match on the search path", async t => {
  const from = resolve("test/fixtures/input.css")
  const result = await postcss([
    atImport({
      path: ["test/overrides", "test/fixtures/imports", "test/later"],
    }),
  ]).process('@import "bar.css";', { from })

  t.deepEqual(result.messages, [
    {
      type: "missing-dependency",
      plugin: "postcss-import",
      file: resolve("test/fixtures/bar.css"),
      parent: from,
    },
    {
      type: "missing-dependency",
      plugin: "postcss-import",
      file: resolve("test/overrides/bar.css"),
      parent: from,
    },
    {
      type: "dependency",
      plugin: "postcss-import",
      file: resolve("test/fixtures/imports/bar.css"),
      parent: from,
    },
  ])
})

test("should skip existing directories when resolving an implicit extension", async t => {
  const result = await postcss([
    atImport({ path: "test/fixtures/imports" }),
  ]).process('@import "bar";', { from: "test/fixtures/input.css" })

  // imports/bar exists alongside imports/bar.css.
  t.deepEqual(
    result.messages
      .filter(m => m.type === "missing-dependency")
      .map(m => m.file),
    [resolve("test/fixtures/bar"), resolve("test/fixtures/bar.css")],
  )
})

test("should respect module directories that precede the search path", async t => {
  const result = await postcss([
    atImport({
      path: ["test/overrides", "test/fixtures/imports"],
      addModulesDirectories: ["imports"],
    }),
  ]).process('@import "bar.css";', { from: "test/fixtures/input.css" })

  t.deepEqual(
    result.messages
      .filter(m => m.type === "missing-dependency")
      .map(m => m.file),
    [resolve("test/fixtures/bar.css")],
  )
})

test("should not infer search paths for a custom absolute resolution", async t => {
  const file = resolve("test/fixtures/imports/bar.css")
  const result = await postcss([
    atImport({
      path: ["test/overrides", "test/fixtures/imports"],
      resolve: () => file,
    }),
  ]).process('@import "bar.css";', { from: "test/fixtures/input.css" })

  t.deepEqual(
    result.messages.map(message => message.type),
    ["dependency"],
  )
})

test("should add dependency message for each import", t => {
  return postcss()
    .use(atImport({ path: "test/fixtures/imports" }))
    .process(readFileSync("test/fixtures/media-import.css"), {
      from: "test/fixtures/media-import.css",
    })
    .then(result => {
      const deps = result.messages.filter(
        message => message.type === "dependency",
      )
      const expected = [
        {
          type: "dependency",
          plugin: "postcss-import",
          file: resolve("test/fixtures/imports/media-import-level-2.css"),
          parent: resolve("test/fixtures/media-import.css"),
        },
        {
          type: "dependency",
          plugin: "postcss-import",
          file: resolve("test/fixtures/imports/media-import-level-3.css"),
          parent: resolve("test/fixtures/imports/media-import-level-2.css"),
        },
      ]
      t.deepEqual(deps, expected)
    })
})
