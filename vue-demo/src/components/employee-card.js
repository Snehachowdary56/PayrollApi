// <employee-card name="..." department="..." rate="25" selected>
// A reusable, framework-free Web Component (custom element + Shadow DOM).
// Fires a "select" event with { id } when clicked or activated with Enter/Space.
const template = document.createElement('template');
template.innerHTML = `
  <style>
    :host { display: block; }
    button { all: unset; box-sizing: border-box; display: block; width: 100%; cursor: pointer;
             border: 1px solid #d0d7e2; border-radius: 8px; padding: 10px 12px; background: #fff; font: inherit; }
    button:focus-visible { outline: 3px solid #0b57d0; outline-offset: 2px; }
    :host([selected]) button { border-color: #0b57d0; background: #eef4ff; }
    .name { font-weight: 600; }
    .meta { color: #555; font-size: 0.9em; }
  </style>
  <button type="button" part="card"><div class="name"></div><div class="meta"></div></button>`;

export class EmployeeCard extends HTMLElement {
  static observedAttributes = ['name', 'department', 'rate', 'selected'];

  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).appendChild(template.content.cloneNode(true));
    this.shadowRoot.querySelector('button').addEventListener('click', () =>
      this.dispatchEvent(new CustomEvent('select', { detail: { id: this.getAttribute('employee-id') },
                                                    bubbles: true, composed: true })));
  }

  connectedCallback() { this.render(); }
  attributeChangedCallback() { this.render(); }

  render() {
    const rate = Number(this.getAttribute('rate') ?? 0);
    this.shadowRoot.querySelector('.name').textContent = this.getAttribute('name') ?? '';
    this.shadowRoot.querySelector('.meta').textContent =
      `${this.getAttribute('department') ?? ''} · $${rate.toFixed(2)}/h`;
    this.shadowRoot.querySelector('button').setAttribute('aria-pressed', String(this.hasAttribute('selected')));
  }
}

if (!customElements.get('employee-card')) customElements.define('employee-card', EmployeeCard);
