import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    rolldownOptions: { input: ['index.html', 'game.html', 'town.html', 'store.html', 'wardrobe.html', 'components.html'] }
  }
})
