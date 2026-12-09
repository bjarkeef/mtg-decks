import { defineConfig } from 'vite'

// "owner/repo" when built by GitHub Actions. Powers the "Edit deck" links and link previews.
const repo = process.env.GITHUB_REPOSITORY ?? ''
const branch = process.env.GITHUB_REF_NAME ?? 'main'

export default defineConfig({
  // Relative base so the site works on any GitHub Pages path, forks included.
  base: './',
  define: {
    __REPO__: JSON.stringify(repo),
    __BRANCH__: JSON.stringify(branch),
  },
  plugins: [{
    name: 'social-preview',
    transformIndexHtml(html) {
      if (!repo) return html
      const [owner, name] = repo.split('/')
      const img = `https://raw.githubusercontent.com/${repo}/${branch}/docs/social-preview.png`
      const url = `https://${owner.toLowerCase()}.github.io/${name}/`
      return html.replace('</head>', `  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${img}">
  <meta property="og:image:width" content="1280">
  <meta property="og:image:height" content="640">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${img}">
</head>`)
    },
  }],
})
