// Keep identity actions separate from the Favorite Elemental preference.
export function mountAccountMenu(name, { onSignOut, onSwitchAccount }) {
  const menu = document.createElement('details');
  menu.className = 'account-name-menu';
  const summary = document.createElement('summary');
  summary.className = 'profile-name';
  summary.textContent = `${name.textContent} ▾`;
  summary.setAttribute('aria-label', `${name.textContent}: account options`);
  const actions = document.createElement('div');
  actions.className = 'account-name-actions';
  actions.innerHTML = '<button type="button" data-signout>Sign out</button><button type="button" data-switch-account>Switch accounts</button><p role="status"></p>';
  menu.append(summary, actions);
  name.replaceWith(menu);
  let pending = false;
  for (const [selector, action] of [['[data-signout]', onSignOut], ['[data-switch-account]', onSwitchAccount]]) {
    actions.querySelector(selector).onclick = async () => {
      if (pending) return;
      pending = true;
      actions.querySelectorAll('button').forEach(b => b.disabled = true);
      const status = actions.querySelector('[role=status]');
      status.textContent = 'Signing out…';
      try { await action(); }
      catch (error) { status.textContent = error.message || 'Unable to sign out. Please try again.'; }
      finally {
        pending = false;
        actions.querySelectorAll('button').forEach(b => b.disabled = false);
      }
    };
  }
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      menu.open = false;
      summary.focus();
      event.stopPropagation();
    }
  });
  menu.addEventListener('focusout', event => {
    if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
  });
}
