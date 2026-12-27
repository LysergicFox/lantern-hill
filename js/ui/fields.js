import { h } from '../lib/dom.js';
import { render, state } from '../router.js';

/* A labeled drop-down that remembers its choice in state[key]. options: [value, text] */
export function selectField(label, key, options, fallback) {
  const chosen = String(state[key] ?? fallback);
  const onchange = e => {
    state[key] = e.target.value;
    render(key);
  };
  return h(
    'label',
    {},
    label,
    h(
      'select',
      { 'data-k': key, onchange },
      options.map(([value, text]) => h('option', { value, selected: chosen === String(value) }, text)),
    ),
  );
}
