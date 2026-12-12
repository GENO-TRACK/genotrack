// check-site.cjs
// Run from the project folder:  node check-site.cjs
//
// What it checks (no browser needed):
//   1. Every t("key") used in src/ exists in BOTH the en and ar blocks of translations.js
//   2. Every key in en has an ar twin, and every key in ar has an en twin
//   3. Every menu link in DashboardLayout.jsx (NAV_BY_ROLE) has a matching <Route> in App.jsx
//   4. Every <Route> page component in App.jsx is imported, and every import file exists
//   5. Every import "./x" / "../x" in src/ points at a file that exists
//   6. Role walls: every /admin /hospital /lab /police route is wrapped by the right guard
//
// It only READS files. It never changes anything.

const fs = require("fs");
const path = require("path");

const SRC = path.join(process.cwd(), "src");
const problems = [];
const notes = [];

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function rel(p) {
  return path.relative(process.cwd(), p).replace(/\\/g, "/");
}

function read(p) {
  return fs.readFileSync(p, "utf8");
}

if (!fs.existsSync(SRC)) {
  console.log("Cannot find the src folder. Run this from the project root.");
  process.exit(1);
}

const allFiles = walk(SRC);
const codeFiles = allFiles.filter((f) => /\.(jsx?|tsx?)$/i.test(f));

// ---------------------------------------------------------------
// 1 + 2. Translation keys
// ---------------------------------------------------------------
const trPath = path.join(SRC, "i18n", "translations.js");
if (!fs.existsSync(trPath)) {
  problems.push("translations.js not found at src/i18n/translations.js");
} else {
  const tr = read(trPath);

  // Split the file into the en block and the ar block.
  const enStart = tr.search(/\ben\s*:\s*\{/);
  const arStart = tr.search(/\bar\s*:\s*\{/);
  if (enStart < 0 || arStart < 0) {
    problems.push("Could not find the en: { and ar: { blocks in translations.js");
  } else {
    const enText = tr.slice(enStart, arStart);
    const arText = tr.slice(arStart);

    // A key is a quoted string at the start of a line followed by a colon.
    const keyRe = /^\s*"([^"\\]+)"\s*:/gm;
    function keysOf(text) {
      const set = new Set();
      let m;
      while ((m = keyRe.exec(text))) set.add(m[1]);
      return set;
    }
    const enKeys = keysOf(enText);
    const arKeys = keysOf(arText);

    // 2. en <-> ar twins
    const missingAr = [...enKeys].filter((k) => !arKeys.has(k));
    const missingEn = [...arKeys].filter((k) => !enKeys.has(k));
    if (missingAr.length) {
      problems.push(
        `${missingAr.length} key(s) exist in English but NOT in Arabic:\n    ` +
          missingAr.join("\n    ")
      );
    }
    if (missingEn.length) {
      problems.push(
        `${missingEn.length} key(s) exist in Arabic but NOT in English:\n    ` +
          missingEn.join("\n    ")
      );
    }

    // 1. keys used in code
    const used = new Map(); // key -> first file
    const dynamicPrefixes = new Map(); // prefix -> first file
    const tCall = /\bt\(\s*(["'`])((?:\\.|(?!\1).)*?)\1/g;
    for (const f of codeFiles) {
      if (f === trPath) continue;
      const code = read(f);
      let m;
      while ((m = tCall.exec(code))) {
        const key = m[2];
        if (m[1] === "`" && key.includes("${")) {
          const prefix = key.split("${")[0];
          if (prefix) {
            if (!dynamicPrefixes.has(prefix)) dynamicPrefixes.set(prefix, rel(f));
          }
          continue;
        }
        if (!used.has(key)) used.set(key, rel(f));
      }
    }

    const unknown = [];
    for (const [key, file] of used) {
      const inEn = enKeys.has(key);
      const inAr = arKeys.has(key);
      if (!inEn || !inAr) {
        unknown.push(
          `${key}   (${file}) missing in: ${[!inEn && "en", !inAr && "ar"]
            .filter(Boolean)
            .join(" + ")}`
        );
      }
    }
    if (unknown.length) {
      problems.push(
        `${unknown.length} key(s) used in code but missing from translations.js:\n    ` +
          unknown.join("\n    ")
      );
    }

    // Dynamic keys like t(`pol.status.${x}`): list the prefix and how many keys exist.
    for (const [prefix, file] of dynamicPrefixes) {
      const n = [...enKeys].filter((k) => k.startsWith(prefix)).length;
      if (n === 0) {
        problems.push(
          `Dynamic key t(\`${prefix}\${...}\`) in ${file} matches no key in translations.js`
        );
      } else {
        notes.push(
          `Dynamic key ${prefix}* (${file}): ${n} English keys exist. Check by eye that every value the code can produce is among them.`
        );
      }
    }

    notes.push(
      `Translation keys: ${enKeys.size} English, ${arKeys.size} Arabic, ${used.size} used by static t("...") calls.`
    );
  }
}

// ---------------------------------------------------------------
// 3 + 4 + 6. Routes, menus, guards
// ---------------------------------------------------------------
const appPath = path.join(SRC, "App.jsx");
const layoutPath = path.join(SRC, "components", "dashboard", "DashboardLayout.jsx");

if (fs.existsSync(appPath) && fs.existsSync(layoutPath)) {
  const app = read(appPath);
  const layout = read(layoutPath);

  // Routes: <Route path="..." element={ <Guard> <Page /> </Guard> } />
  const routeRe =
    /<Route\s+path="([^"]+)"\s+element=\{\s*<(\w+)[^>]*>\s*<(\w+)[^>]*\/>\s*<\/\2>\s*\}\s*\/>/g;
  const routes = [];
  let m;
  while ((m = routeRe.exec(app))) {
    routes.push({ path: m[1], guard: m[2], page: m[3] });
  }
  const routePaths = routes.map((r) => r.path);

  // Menu links in NAV_BY_ROLE
  const navStart = layout.indexOf("NAV_BY_ROLE");
  const navEnd = layout.indexOf("};", navStart);
  const navText = layout.slice(navStart, navEnd);
  const toRe = /to:\s*"([^"]+)"/g;
  const menuLinks = [];
  while ((m = toRe.exec(navText))) menuLinks.push(m[1]);

  // Match a link against route patterns (":id" matches any segment).
  function routeMatches(pattern, link) {
    const a = pattern.split("/");
    const b = link.split("/");
    if (a.length !== b.length) return false;
    return a.every((seg, i) => seg.startsWith(":") || seg === b[i]);
  }

  for (const link of menuLinks) {
    if (!routePaths.some((p) => routeMatches(p, link))) {
      problems.push(`Menu link ${link} has no matching <Route> in App.jsx`);
    }
  }

  // Other navigation targets in layout: settings / notifications / intake maps
  const mapRe = /(SETTINGS_BY_ROLE|NOTIFICATIONS_BY_ROLE|INTAKE_BY_ROLE)\s*=\s*\{([\s\S]*?)\};/g;
  while ((m = mapRe.exec(layout))) {
    const inner = m[2];
    const pathRe = /"(\/[^"]+)"/g;
    let p;
    while ((p = pathRe.exec(inner))) {
      if (!routePaths.some((r) => routeMatches(r, p[1]))) {
        problems.push(`${m[1]} points at ${p[1]}, which has no <Route> in App.jsx`);
      }
    }
  }

  // Role walls: path prefix must use the matching guard.
  const guardFor = {
    "/admin/": "Admin",
    "/hospital/": "Hospital|Geneticist|HospitalAdmin",
    "/lab/": "Lab",
    "/police/": "Police",
  };
  for (const r of routes) {
    for (const prefix of Object.keys(guardFor)) {
      if (r.path.startsWith(prefix)) {
        const ok = new RegExp(`^(${guardFor[prefix]})$`).test(r.guard);
        if (!ok) {
          problems.push(
            `Route ${r.path} is wrapped by <${r.guard}>, expected one of: ${guardFor[prefix]}`
          );
        }
      }
    }
  }

  // Police pages should not use admin pages (the PoliceComparisonPage reminder).
  for (const r of routes) {
    if (r.path.startsWith("/police/") && r.page === "ComparisonPage") {
      problems.push(
        `Route ${r.path} still renders the admin ComparisonPage. Use PoliceComparisonPage (import it and swap the element).`
      );
    }
    if (r.path.startsWith("/lab/") && /^(Admin|Hospital|Police)/.test(r.page) && !/^Lab/.test(r.page)) {
      notes.push(`Route ${r.path} uses ${r.page}: confirm this is intended.`);
    }
  }

  // Pages used in routes must be imported.
  for (const r of routes) {
    const imported = new RegExp(`import\\s+${r.page}\\b`).test(app);
    if (!imported) problems.push(`App.jsx uses <${r.page} /> for ${r.path} but never imports it`);
  }

  // Imported page files in App.jsx that are never used in a route.
  const importRe = /import\s+(\w+)\s+from\s+"(\.\/pages\/[^"]+)"/g;
  while ((m = importRe.exec(app))) {
    const name = m[1];
    if (["Login", "Signup", "Otp", "LegalPage"].includes(name)) continue;
    const usedInRoute = routes.some((r) => r.page === name);
    if (!usedInRoute) {
      problems.push(`App.jsx imports ${name} (${m[2]}) but no <Route> renders it`);
    }
  }

  // Role redirect targets (session.js ROLE_ROUTES) must exist as routes.
  const sessionPath = path.join(SRC, "auth", "session.js");
  if (fs.existsSync(sessionPath)) {
    const session = read(sessionPath);
    const rrStart = session.indexOf("ROLE_ROUTES");
    if (rrStart >= 0) {
      const rrEnd = session.indexOf("};", rrStart);
      const block = session.slice(rrStart, rrEnd);
      const pRe = /"(\/[^"]+)"/g;
      let p;
      while ((p = pRe.exec(block))) {
        if (!routePaths.some((r) => routeMatches(r, p[1]))) {
          problems.push(`ROLE_ROUTES in session.js points at ${p[1]}, which has no <Route>`);
        }
      }
    }
  }

  notes.push(
    `Routes: ${routes.length} guarded page routes, ${menuLinks.length} menu links checked.`
  );
} else {
  problems.push("App.jsx or DashboardLayout.jsx not found where expected.");
}

// ---------------------------------------------------------------
// 5. Relative imports point at real files
// ---------------------------------------------------------------
const exts = ["", ".js", ".jsx", ".ts", ".tsx", ".css", ".json", ".JSX", ".JS"];
function resolves(fromFile, spec) {
  const base = path.resolve(path.dirname(fromFile), spec);
  for (const e of exts) {
    if (fs.existsSync(base + e) && fs.statSync(base + e).isFile()) return true;
  }
  for (const idx of ["index.js", "index.jsx"]) {
    if (fs.existsSync(path.join(base, idx))) return true;
  }
  return false;
}

// Exact-case check: Windows ignores case, a Linux host (Vercel) does not.
function caseExact(fromFile, spec) {
  const base = path.resolve(path.dirname(fromFile), spec);
  const dir = path.dirname(base);
  if (!fs.existsSync(dir)) return true;
  const names = fs.readdirSync(dir);
  const last = path.basename(base);
  if (names.includes(last)) return true;
  return names.some((n) => exts.some((e) => n === last + e));
}

const importSpecRe = /(?:import\s+(?:[^'"]*?from\s+)?|import\(\s*)["'](\.{1,2}\/[^"']+)["']/g;
for (const f of codeFiles) {
  const code = read(f);
  let m;
  while ((m = importSpecRe.exec(code))) {
    const spec = m[1];
    if (!resolves(f, spec)) {
      problems.push(`${rel(f)} imports "${spec}" but that file does not exist`);
    } else if (!caseExact(f, spec)) {
      problems.push(
        `${rel(f)} imports "${spec}" with different letter case than the real file (works on Windows, FAILS on a Linux host such as Vercel)`
      );
    }
  }
}

// File extension case: PermissionsPage.JSX style names
for (const f of allFiles) {
  if (/\.(JSX|JS|CSS)$/.test(f)) {
    notes.push(
      `File ${rel(f)} has an upper-case extension. It works locally; consider renaming it to lower case before hosting.`
    );
  }
}

// ---------------------------------------------------------------
// Report
// ---------------------------------------------------------------
console.log("");
console.log("=== GenoTrack site check ===");
console.log("");
if (problems.length === 0) {
  console.log("ALL CLEAR: no problems found.");
} else {
  console.log(`${problems.length} PROBLEM(S):`);
  problems.forEach((p, i) => console.log(`\n${i + 1}. ${p}`));
}
if (notes.length) {
  console.log("\n--- Notes ---");
  notes.forEach((n) => console.log("- " + n));
}
console.log("");
process.exit(problems.length ? 1 : 0);
