import { beforeAll, describe, expect, it, vi } from 'vitest';
import { mount } from './mount.js';

beforeAll(async () => {
  await import('../src/components/employee-card.js');
  await import('../src/components/pay-stub-card.js');
  await import('../src/components/hours-bar.js');
});

describe('<employee-card>', () => {
  it('renders from attributes inside its shadow DOM and updates when they change', () => {
    const el = mount('<employee-card employee-id="7" name="Ava Martin" department="Engineering" rate="31.5"></employee-card>');
    expect(el.shadowRoot.querySelector('.name').textContent).toBe('Ava Martin');
    expect(el.shadowRoot.querySelector('.meta').textContent).toBe('Engineering · $31.50/h');
    el.setAttribute('rate', '33');
    expect(el.shadowRoot.querySelector('.meta').textContent).toContain('$33.00/h');
  });

  it('fires a select event that crosses the shadow boundary', () => {
    const el = mount('<employee-card employee-id="7" name="A"></employee-card>');
    const spy = vi.fn();
    document.body.addEventListener('select', spy, { once: true });
    el.shadowRoot.querySelector('button').click();
    expect(spy).toHaveBeenCalledOnce();
    expect(spy.mock.calls[0][0].detail).toEqual({ id: '7' });
  });

  it('reflects selection for screen readers', () => {
    const el = mount('<employee-card employee-id="1" name="A" selected></employee-card>');
    expect(el.shadowRoot.querySelector('button').getAttribute('aria-pressed')).toBe('true');
    el.removeAttribute('selected');
    expect(el.shadowRoot.querySelector('button').getAttribute('aria-pressed')).toBe('false');
  });
});

describe('<pay-stub-card>', () => {
  it('shows a placeholder, then the stub set through its property', () => {
    const el = mount('<pay-stub-card></pay-stub-card>');
    expect(el.shadowRoot.textContent).toContain('Select an employee');
    el.stub = { periodStart: '2026-01-05', periodEnd: '2026-01-18', regularHours: 80, overtimeHours: 2,
                regularPay: 2000, overtimePay: 75, grossPay: 2075, taxDeduction: 415, netPay: 1660 };
    expect(el.shadowRoot.querySelector('[data-net]').textContent).toBe('$1,660.00');
    expect(el.shadowRoot.querySelectorAll('tr')).toHaveLength(8);
  });
});

describe('<hours-bar>', () => {
  it('splits regular and overtime hours', () => {
    const el = mount('<hours-bar week="2026-01-05" hours="45" threshold="40"></hours-bar>');
    expect(el.shadowRoot.querySelector('.label').textContent).toBe('45 h (5 OT)');
    expect(el.shadowRoot.querySelector('.track').getAttribute('aria-label')).toBe('45 hours, 5 overtime');
    el.setAttribute('hours', '30');
    expect(el.shadowRoot.querySelector('.label').textContent).toBe('30 h');
  });
});
