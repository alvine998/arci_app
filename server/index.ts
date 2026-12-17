import { join } from 'node:path';
import { handleApi } from './api';
import { loadDemoData } from './demo';
import { privacyPolicy, termsOfUse } from '../app/policies';

await loadDemoData();

const root = join(import.meta.dir, '..');
const webEnabled = !Bun.argv.includes('--api-only');
const production = Bun.env.NODE_ENV === 'production';
const assets = new Map<string, { body: Blob; contentType: string }>();
const assetTypes: Record<string, string> = {
  js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  jpg: 'image/jpeg',
  png: 'image/png',
  woff2: 'font/woff2',
};
if (webEnabled) {
  const build = await Bun.build({
    entrypoints: [join(root, 'web/main.tsx')],
    target: 'browser',
    define: {
      'process.env.NODE_ENV': JSON.stringify(
        production ? 'production' : 'development',
      ),
    },
    naming: { asset: '[name]-[hash].[ext]' },
    publicPath: '/assets/',
    loader: { '.jpg': 'file', '.png': 'file', '.woff2': 'file' },
    minify: production,
    plugins: [
      {
        name: 'react-native-web',
        setup(builder) {
          builder.onResolve({ filter: /^react-native$/ }, () => ({
            path: join(root, 'node_modules/react-native-web/dist/index.js'),
          }));
          builder.onResolve({ filter: /^lucide-react-native$/ }, () => ({
            path: join(
              root,
              'node_modules/lucide-react/dist/esm/lucide-react.mjs',
            ),
          }));
          builder.onResolve(
            { filter: /^\.\/(NativeSafeAreaProvider|SafeAreaView)$/ },
            args => {
              if (args.importer.includes('/react-native-safe-area-context/')) {
                return { path: join(args.resolveDir, `${args.path}.web.js`) };
              }
            },
          );
          builder.onResolve(
            { filter: /^\.\/(?:app\/)?platform$/ },
            ({ resolveDir }) => {
              if (resolveDir === root || resolveDir === join(root, 'app')) {
                return { path: join(root, 'app/platform.web.ts') };
              }
            },
          );
        },
      },
    ],
  });
  if (!build.success) {
    throw new AggregateError(build.logs, 'The web app could not be built.');
  }
  for (const asset of build.outputs) {
    assets.set(`/assets/${asset.path.split('/').pop()}`, {
      body: asset,
      contentType:
        assetTypes[asset.path.split('.').pop() ?? ''] ??
        'application/octet-stream',
    });
  }
}

const server = Bun.serve({
  hostname: Bun.env.ARCI_HOST || '0.0.0.0',
  port: Number(Bun.env.PORT ?? 3000),
  maxRequestBodySize: 128 * 1024,
  fetch(request) {
    const { pathname } = new URL(request.url);
    if (
      request.method === 'GET' &&
      (pathname === '/privacy' || pathname === '/terms')
    ) {
      const policy = pathname === '/privacy' ? privacyPolicy : termsOfUse;
      return new Response(
        `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
        <title>${
          policy.title
        } · Arci</title><style>body{font:1rem/1.6 system-ui;color:#000000;background:#ffffff;max-width:42rem;margin:3rem auto;padding:0 1.25rem}</style>
        <main><h1>${policy.title}</h1>${policy.paragraphs
          .map(paragraph => `<p>${paragraph}</p>`)
          .join('')}</main></html>`,
        { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
      );
    }
    if (pathname.startsWith('/api/')) {
      return handleApi(request, pathname);
    }
    if (webEnabled && (request.method === 'GET' || request.method === 'HEAD')) {
      if (pathname === '/') {
        return new Response(Bun.file(join(root, 'web/index.html')));
      }
      if (pathname === '/favicon.png') {
        return new Response(Bun.file(join(root, 'web/favicon.png')));
      }
      const asset = assets.get(pathname);
      if (asset) {
        return new Response(asset.body, {
          headers: { 'Content-Type': asset.contentType },
        });
      }
    }
    return new Response('Halaman tidak ditemukan', { status: 404 });
  },
});

console.log(
  `Arci ${webEnabled ? 'app and API' : 'API'} listening on ${server.url}`,
);
