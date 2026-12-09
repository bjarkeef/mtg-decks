import { defineConfig } from 'vite'

export default defineConfig({
  // Relative base so the site works on any GitHub Pages path, forks included.
  base: './',
  define: {
    // "owner/repo" when built by GitHub Actions; powers the "Edit deck" links.
    __REPO__: JSON.stringify(process.env.GITHUB_REPOSITORY ?? ''),
    __BRANCH__: JSON.stringify(process.env.GITHUB_REF_NAME ?? 'main'),
  },
})
