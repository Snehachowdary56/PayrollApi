export function mount(html) {
  document.body.innerHTML = html;
  return document.body.firstElementChild;
}
