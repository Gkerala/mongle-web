import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// base './' so the build works from any sub-path (GitHub Pages, a zip, itch.io...)
export default defineConfig({ base: './', plugins: [preact()] });
