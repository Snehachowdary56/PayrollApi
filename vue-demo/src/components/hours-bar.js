// <hours-bar week="2026-01-05" hours="45" threshold="40"> draws one week's hours, with overtime shown separately.
export class HoursBar extends HTMLElement {
  static observedAttributes = ['week', 'hours', 'threshold'];

  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).innerHTML = `
      <style>
        :host { display: grid; grid-template-columns: 130px 1fr 100px; white-space: nowrap; gap: 8px; align-items: center; font-size: 0.9em; }
        .track { height: 14px; background: #eef1f6; border-radius: 7px; overflow: hidden; display: flex; }
        .reg { background: #0b57d0; } .ot { background: #c2410c; }
      </style>
      <span class="week"></span><div class="track" role="img"><div class="reg"></div><div class="ot"></div></div>
      <span class="label"></span>`;
  }

  connectedCallback() { this.render(); }
  attributeChangedCallback() { this.render(); }

  render() {
    const hours = Number(this.getAttribute('hours') ?? 0);
    const threshold = Number(this.getAttribute('threshold') ?? 40);
    const max = 60;
    const reg = Math.min(hours, threshold);
    const ot = Math.max(0, hours - threshold);
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    $('.week').textContent = `Week of ${this.getAttribute('week') ?? ''}`;
    $('.reg').style.width = `${(reg / max) * 100}%`;
    $('.ot').style.width = `${(ot / max) * 100}%`;
    $('.label').textContent = ot > 0 ? `${hours} h (${ot} OT)` : `${hours} h`;
    $('.track').setAttribute('aria-label', `${hours} hours, ${ot} overtime`);
  }
}

if (!customElements.get('hours-bar')) customElements.define('hours-bar', HoursBar);
