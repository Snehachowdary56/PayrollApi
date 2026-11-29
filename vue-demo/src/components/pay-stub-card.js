// <pay-stub-card> shows a pay stub. Set the .stub property to an object from calculatePayStub().
const money = (x) => x.toLocaleString('en-CA', { style: 'currency', currency: 'CAD' });

export class PayStubCard extends HTMLElement {
  #stub = null;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `
      <style>
        :host { display: block; border: 1px solid #d0d7e2; border-radius: 8px; padding: 12px 16px; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 4px 0; } td:last-child { text-align: right; font-variant-numeric: tabular-nums; }
        tr.total td { border-top: 1px solid #d0d7e2; font-weight: 700; }
        .empty { color: #666; }
      </style>
      <div class="body"><p class="empty">Select an employee to see their pay stub.</p></div>`;
  }

  set stub(value) { this.#stub = value; this.render(); }
  get stub() { return this.#stub; }

  render() {
    const s = this.#stub;
    const body = this.shadowRoot.querySelector('.body');
    if (!s) { body.innerHTML = '<p class="empty">Select an employee to see their pay stub.</p>'; return; }
    const rows = [
      ['Period', `${s.periodStart} to ${s.periodEnd}`],
      ['Regular hours', s.regularHours.toFixed(2)],
      ['Overtime hours', s.overtimeHours.toFixed(2)],
      ['Regular pay', money(s.regularPay)],
      ['Overtime pay', money(s.overtimePay)],
      ['Gross pay', money(s.grossPay)],
      ['Tax', '−' + money(s.taxDeduction)],
    ];
    body.innerHTML = `<table aria-label="Pay stub">${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}
      <tr class="total"><td>Net pay</td><td data-net>${money(s.netPay)}</td></tr></table>`;
  }
}

if (!customElements.get('pay-stub-card')) customElements.define('pay-stub-card', PayStubCard);
