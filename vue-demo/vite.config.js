import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// Tell Vue that tags with a dash that we define ourselves are Web Components, not Vue components.
const WEB_COMPONENTS = ['employee-card', 'pay-stub-card', 'hours-bar'];

export default defineConfig({
  base: './',
  plugins: [vue({ template: { compilerOptions: { isCustomElement: (tag) => WEB_COMPONENTS.includes(tag) } } })],
  test: { environment: 'jsdom' },
});
