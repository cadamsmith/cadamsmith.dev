---
title: 'Move your MVC 5 bundles to ASP.NET Core without changing a single URL'
description: 'DragonBundles serves the same bundle URLs on System.Web and ASP.NET Core, and replaces WebGrease with NUglify.'
date: 2026-12-01
updated: 2026-12-05
tags: ['dotnet', 'aspnet', 'migration', 'dragonbundles']
---

If you maintain an ASP.NET MVC 5 app, its CSS and JavaScript probably go through `System.Web.Optimization`:

```csharp
bundles.Add(new ScriptBundle("~/bundles/jquery")
    .Include("~/Scripts/jquery-{version}.js"));
bundles.Add(new StyleBundle("~/Content/css")
    .Include("~/Content/bootstrap.css", "~/Content/site.css"));
```

```razor
@Styles.Render("~/Content/css")
@Scripts.Render("~/bundles/jquery")
```

That package has two problems today.

**It doesn't exist on ASP.NET Core.** Moving the app means replacing every bundle, usually with a build step or a different runtime bundler, and the bundle URLs (`/bundles/jquery`, `/Content/css`) change on the way. Anything that requested them, from cached pages to other sites to monitoring, breaks.

**It still minifies with WebGrease.** WebGrease is long abandoned and fails on modern syntax. In [a side-by-side run](https://github.com/cadamsmith/dragon-bundles/blob/main/bench/MinifyComparison/README.md) it rejected a stylesheet using custom properties, `clamp()` and `:is()`, and threw on a script using arrow functions, `?.` and `??`. NUglify minified both.

## same registration, same URL, both frameworks

[DragonBundles](https://github.com/cadamsmith/dragon-bundles) is a bundler for both. A bundle named by a path is served at exactly that path, on .NET Framework and on ASP.NET Core:

Classic ASP.NET:

```csharp title="App_Start/BundleConfig.cs"
bundles.AddScriptBundle(
    "~/bundles/jquery", "~/Scripts/jquery-{version}.js");
```

```razor title="Views/Shared/_Layout.cshtml"
@Html.ScriptBundle("~/bundles/jquery")
```

ASP.NET Core:

```csharp title="Program.cs"
app.UseBundling(b => b.AddScriptBundle(
    "~/bundles/jquery", "~/Scripts/jquery-{version}.js"));
```

```razor title="Views/Shared/_Layout.cshtml"
<script-bundle name="~/bundles/jquery" />
```

Both serve `/bundles/jquery?v=…`, minified with NUglify, with a Subresource Integrity hash on the tag and a source map at `/bundles/jquery.map`. So you can switch the legacy app to DragonBundles first, deploy, and check that nothing changed. Then you move to ASP.NET Core with the same file lists and the same URLs. Since 0.6.0, `{version}` tokens resolve on ASP.NET Core exactly as System.Web resolves them ([ADR 0009](https://github.com/cadamsmith/dragon-bundles/blob/main/docs/decisions/0009-version-tokens-match-system-web.md)), so a `BundleConfig` pattern like `jquery-{version}.js` copies over unchanged and matches the same files. If you also want identical markup, two options drop the extra attributes so the tags are exactly what `Styles.Render` and `Scripts.Render` emitted.

## three System.Web behaviours that bite during a migration

Building this meant testing against the real System.Web pipeline: the actual `System.Web.Optimization` handler, with views compiled at runtime. Three behaviours came out of that, each now pinned by a test, and each one changes what a browser receives:

1. **System.Web reorders your files.** With optimizations on, `BundleCollection.FileSetOrderList` moves files such as `jquery*`, `modernizr*`, `reset.css` and `normalize.css` to the front, whatever order you listed them in. ASP.NET Core bundlers use the listed order, so a script that depends on order can break only after the move. DragonBundles has an opt-in `PreserveFileOrder` so the legacy app serves the listed order first. ([test](https://github.com/cadamsmith/dragon-bundles/blob/main/tests/DragonBundles.Tests/SystemWeb/LiveHost/LiveSiteTests.cs))
2. **It serves `x.min.js` when you listed `x.js`.** In release mode, a listed file with a `.min` sibling is served from the sibling (`FileExtensionReplacementList`). Know which file you were actually shipping before you copy the list: to serve the same bytes on both frameworks, write the `.min` into the pattern (`jquery-{version}.min.js`).
3. **`CssRewriteUrlTransform` ignores virtual directories.** Under an IIS application at `/myapp`, it rewrites `url(../img/logo.svg)` to `/Content/img/logo.svg`, missing the `/myapp` and so returning a 404. DragonBundles writes CSS urls relative to the bundle instead, on both frameworks, so they work under any virtual directory or `PathBase`.

## when to use something else

DragonBundles is for an app that runs on System.Web today and is moving, or may move, to ASP.NET Core. Other tools fit other cases:

- **A new ASP.NET Core app:** [WebOptimizer](https://github.com/ligershark/WebOptimizer) and [Smidge](https://github.com/Shazwazza/Smidge) are established runtime bundlers for ASP.NET Core, and Smidge released 5.1.0 in November 2026. [Bundling](https://github.com/adams85/bundling) (`Karambolo.AspNetCore.Bundling`) was built as a .NET Core replacement for System.Web.Optimization, with a similar API, and released 3.10.3 in November 2026. All three run on ASP.NET Core only, so none of them can serve the legacy app while it is still on System.Web.
- **Bundling at build time:** [BundlerMinifier](https://github.com/madskristensen/BundlerMinifier) writes bundled files during the build and also works in .NET Framework projects. Its last NuGet release was 3.2.449, in June 2020.
- **A frontend with a node toolchain:** Vite or esbuild do far more than any of these (modules, TypeScript, tree shaking). They write static files at build time (Vite adds a content hash to file names by default), so keeping the old extensionless bundle URLs such as `/bundles/jquery` takes extra routing.

If your app has no System.Web history, any of those is a fine choice.

## how it's checked

Every commit runs the MVC 5 sample in IIS (integrated pipeline, at a site root and under a virtual directory) and the ASP.NET Core sample on Kestrel (at a root and under a `PathBase`). Headless Chromium then checks each one:

- SRI is accepted;
- the CSS applies and the scripts run;
- source maps resolve the way devtools resolves them;
- both apps serve every bundle at the same path.

The [migration walkthrough](https://github.com/cadamsmith/dragon-bundles/blob/main/docs/migration-walkthrough.md) is built on those two samples.

## try it

```
dotnet add package DragonBundles
```

- [README](https://github.com/cadamsmith/dragon-bundles#readme)
- [Migration walkthrough](https://github.com/cadamsmith/dragon-bundles/blob/main/docs/migration-walkthrough.md)
- [0.6.0 release notes](https://github.com/cadamsmith/dragon-bundles/releases/tag/v0.6.0)

Issues and questions are welcome on [GitHub](https://github.com/cadamsmith/dragon-bundles/issues).
