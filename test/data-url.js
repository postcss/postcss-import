"use strict"
// external tooling
const { default: test } = require("ava")
const postcss = require("postcss")

// plugin
const atImport = require("..")

// internal tooling
const checkFixture = require("./helpers/check-fixture")

test("should inline data urls", checkFixture, "data-url")

const repeatedImport = '@import "data:text/css,a%7B%7D";'.repeat(2)

test("should skip a duplicate data url without retaining its import", async t => {
  const result = await postcss([atImport()]).process(repeatedImport, {
    from: undefined,
  })
  t.is(result.css, "a{}")
})

test("should inline repeated data urls when skipDuplicates is false", async t => {
  const result = await postcss([atImport({ skipDuplicates: false })]).process(
    repeatedImport,
    { from: undefined },
  )
  t.is(result.css, "a{}\na{}")
})

test("should warn without retaining an empty data url import", async t => {
  const result = await postcss([atImport()]).process(
    '@import "data:text/css,";',
    {
      from: undefined,
    },
  )
  t.is(result.css, "")
  t.is(result.warnings()[0].text, "data:text/css, is empty")
})

test("should error on relative urls from stylesheets in data urls", t => {
  return postcss()
    .use(atImport())
    .process(
      "@import url(data:text/css;base64,QGltcG9ydCB1cmwoZm9vLmNzcyk7CgpwIHsKICBjb2xvcjogYmx1ZTsKfQo=);",
      { from: undefined },
    )
    .catch(error =>
      t.regex(
        error.message,
        /Unable to import '(?:.*?)' from a stylesheet that is embedded in a data url/,
      ),
    )
})
