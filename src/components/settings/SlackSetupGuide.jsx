import Modal from '../common/Modal'

export const SLACK_ERRORS = {
  invalid_auth: 'Invalid token. Copy the User OAuth Token (xoxp-…).',
  not_allowed_token_type: 'Wrong token type. Use the User OAuth Token (xoxp-…), not the bot token.',
  missing_scope: 'The token lacks the todos:read user scope. Add it and reinstall the app.',
  feature_not_enabled: 'Slack to-dos are not available in this workspace.',
}

const MANIFEST = `display_information:
  name: OTDO
oauth_config:
  scopes:
    user:
      - todos:read`

export default function SlackSetupGuideModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Slack setup guide" size="lg">
      <ol className="list-decimal pl-5 space-y-3 text-body-sm text-text-muted">
        <li>
          Open{' '}
          <button type="button" className="text-accent hover:underline" onClick={() => window.api.shell.openExternal('https://api.slack.com/apps')}>
            api.slack.com/apps
          </button>
          {' '}→ <strong>Create New App</strong> → <strong>From a manifest</strong>, pick your workspace and paste:
          <pre className="mt-2 p-3 bg-primary rounded-lg text-xs select-text">{MANIFEST}</pre>
        </li>
        <li><strong>Install to Workspace</strong> and allow it (some workspaces need an admin&apos;s approval).</li>
        <li>Open <strong>OAuth &amp; Permissions</strong> and copy the <strong>User OAuth Token</strong> (<code>xoxp-…</code>).</li>
        <li>Paste it in OTDO Settings → Slack and click <strong>Connect Slack</strong>.</li>
        <li>In Slack, use <strong>Save for later</strong> on a message. It appears in today&apos;s note within a minute.</li>
      </ol>
      <p className="mt-4 text-body-sm text-text-faint">
        The token stays on your computer and can only read your own to-dos. OTDO never changes anything in Slack.
      </p>
    </Modal>
  )
}
