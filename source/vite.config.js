import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
// Весь код собирается в один index.html — сайт открывается и с GitHub Pages, и двойным кликом с диска
export default defineConfig({ plugins: [react(), viteSingleFile()], base: './' });
