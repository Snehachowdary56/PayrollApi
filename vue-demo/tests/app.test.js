import { beforeAll, describe, expect, it } from 'vitest';
import { createApp, nextTick } from 'vue';
import App from '../src/App.vue';

beforeAll(async () => {
  await import('../src/components/employee-card.js');
  await import('../src/components/pay-stub-card.js');
  await import('../src/components/hours-bar.js');
});

async function mountApp() {
  document.body.innerHTML = '<div id="app"></div>';
  createApp(App).mount('#app');
  await nextTick();
  return document.body;
}

describe('Vue app using the Web Components', () => {
  it('renders one <employee-card> per employee and filters by department', async () => {
    const root = await mountApp();
    expect(root.querySelectorAll('employee-card')).toHaveLength(5);
    const select = root.querySelector('[data-testid=department]');
    select.value = 'Customer Support';
    select.dispatchEvent(new Event('change'));
    await nextTick();
    expect(root.querySelectorAll('employee-card')).toHaveLength(2);
  });

  it('selecting a card passes the pay stub to <pay-stub-card> and draws weekly <hours-bar>s', async () => {
    const root = await mountApp();
    const card = [...root.querySelectorAll('employee-card')].find((c) => c.getAttribute('name') === 'Noah Singh');
    card.shadowRoot.querySelector('button').click();
    await nextTick();
    const stub = root.querySelector('pay-stub-card').stub;
    // week 1: 49 h (9 OT), week 2: 40 h, at $28/h
    expect(stub.overtimeHours).toBe(9);
    expect(stub.grossPay).toBe(2618);
    expect(card.hasAttribute('selected')).toBe(true);
    expect(root.querySelectorAll('hours-bar')).toHaveLength(2);
  });
});
