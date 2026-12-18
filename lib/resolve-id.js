"use strict"

// builtin tooling
const { realpath } = require("fs/promises")
const path = require("path")

// external tooling
const resolve = require("resolve")

const moduleDirectories = ["web_modules", "node_modules"]

function resolveModule(id, opts) {
  return new Promise((res, rej) => {
    resolve(id, opts, (err, path) => (err ? rej(err) : res(path)))
  })
}

module.exports = async function resolveId(id, base, options, node, missing) {
  const paths = options.path

  const resolveOpts = {
    basedir: base,
    moduleDirectory: moduleDirectories.concat(options.addModulesDirectories),
    paths,
    extensions: [".css"],
    packageFilter: function processPackage(pkg) {
      if (pkg.style) pkg.main = pkg.style
      else if (!pkg.main || !/\.css$/.test(pkg.main)) pkg.main = "index.css"
      return pkg
    },
    preserveSymlinks: false,
  }

  let search
  const file = await resolveModule(`./${id}`, resolveOpts)
    .catch(() => {
      if (missing && paths.length && !path.isAbsolute(id)) {
        const configured = new Set(paths.map(dir => path.join(dir, id)))
        search = [path.resolve(base, id), ...configured]
        // A configured path can also occur earlier as a module directory.
        resolveOpts.packageIterator = (request, start, getCandidates) => {
          const candidates = getCandidates()
          search = [path.resolve(start, request)]
          for (const name of candidates) {
            if (configured.has(name)) search.push(name)
          }
          return candidates
        }
      }
      return resolveModule(id, resolveOpts)
    })
    .catch(() => {
      if (paths.indexOf(base) === -1) paths.unshift(base)

      throw node.error(
        `Failed to find '${id}'
  in [
    ${paths.join(",\n    ")}
  ]`,
      )
    })

  if (search) missing.push(...(await earlierImports(id, search, file)))
  return file
}

// Only report missing files that precede a direct match, not package entries.
async function earlierImports(id, search, file) {
  const missing = []
  for (const name of new Set(search)) {
    const files = id.endsWith(".css") ? [name] : [name, `${name}.css`]
    for (const candidate of files) {
      if (candidate === file) return missing
      try {
        // resolve follows symlinks. An existing directory is not missing.
        if ((await realpath(candidate)) === file) return missing
      } catch (err) {
        if (err.code === "ENOENT" || err.code === "ENOTDIR")
          missing.push(candidate)
      }
    }
  }
  return []
}
