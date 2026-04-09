/**
 * Premium HTML email templates for ProjectHub.
 * All user-supplied content is escaped before insertion.
 * Uses table-based layout for maximum email client compatibility.
 */

const APP_URL = process.env.CLIENT_ORIGIN || 'http://localhost:3000';

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Shared email shell — premium branded wrapper.
 * @param {string} body - Inner HTML content (already escaped where needed)
 * @param {object} [opts]
 * @param {string} [opts.preheader] - Hidden preheader text for inbox preview
 */
function wrap(body, opts = {}) {
  const preheader = opts.preheader || '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>ProjectHub</title>
  <!--[if mso]>
  <style>table,td{font-family:Arial,Helvetica,sans-serif!important;}</style>
  <![endif]-->
</head>
<body style="margin:0;padding:0;background-color:#f0f0f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;-webkit-font-smoothing:antialiased;color:#1a1a2e;">
  ${preheader ? `<div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:#f0f0f5;">${esc(preheader)}</div>` : ''}

  <!-- Outer wrapper -->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0f0f5;">
    <tr>
      <td align="center" style="padding:32px 16px 40px;">

        <!-- Email card -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,0.06);">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#1e1b4b 0%,#312e81 100%);padding:24px 32px;">
              <!--[if mso]><table role="presentation" width="100%"><tr><td style="background-color:#1e1b4b;padding:24px 32px;"><![endif]-->
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="width:32px;height:32px;background-color:#4f46e5;border-radius:7px;text-align:center;vertical-align:middle;line-height:32px;">
                    <span style="color:#ffffff;font-size:16px;font-weight:800;">P</span>
                  </td>
                  <td style="padding-left:12px;vertical-align:middle;">
                    <span style="color:#ffffff;font-size:18px;font-weight:700;letter-spacing:-0.2px;line-height:32px;vertical-align:middle;">ProjectHub</span>
                  </td>
                </tr>
              </table>
              <!--[if mso]></td></tr></table><![endif]-->
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:32px 32px 8px;">
              ${body}
            </td>
          </tr>

          <!-- CTA -->
          <tr>
            <td style="padding:16px 32px 32px;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td align="center">
                    <a href="${APP_URL}" target="_blank" style="display:inline-block;background-color:#4f46e5;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;padding:12px 32px;border-radius:8px;mso-padding-alt:0;">
                      <!--[if mso]><i style="letter-spacing:32px;mso-font-width:-100%;mso-text-raise:24pt;">&nbsp;</i><![endif]-->
                      <span style="mso-text-raise:12pt;">Open ProjectHub</span>
                      <!--[if mso]><i style="letter-spacing:32px;mso-font-width:-100%;">&nbsp;</i><![endif]-->
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:0 32px;">
              <div style="border-top:1px solid #f0f0f3;"></div>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px 22px;">
              <p style="margin:0 0 6px;font-size:11px;color:#b0b0be;line-height:1.5;text-align:center;">
                Built for focused teamwork.
              </p>
              <p style="margin:0;font-size:11px;color:#b0b0be;line-height:1.5;text-align:center;">
                <a href="${APP_URL}/settings" target="_blank" style="color:#818cf8;text-decoration:none;">Manage preferences</a>
              </p>
            </td>
          </tr>

        </table>
        <!-- /Email card -->

      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ── New message notification ────────────────────────────────────────────────

exports.newMessage = (recipientName, senderName, preview, context) => {
  const ctx = context || {};
  let contextLine = '';
  if (ctx.isGroup && ctx.groupName) {
    // Deduplicate: if group name matches project name, show only once
    const showProject = ctx.projectName && ctx.projectName !== ctx.groupName;
    contextLine = `<p style="margin:0 0 16px;font-size:13px;color:#6b7280;">In <strong style="color:#374151;">${esc(ctx.groupName)}</strong>${showProject ? ` &middot; ${esc(ctx.projectName)}` : ''}</p>`;
  }

  return {
    subject: `New message from ${esc(senderName)}`,
    html: wrap(`
      <p style="margin:0 0 6px;font-size:22px;font-weight:700;color:#1a1a2e;">New message</p>
      <p style="margin:0 0 20px;font-size:14px;color:#6b7280;"><strong style="color:#374151;">${esc(senderName)}</strong> sent you a message.</p>
      ${contextLine}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="background-color:#f8f7ff;border-radius:10px;padding:20px;">
            <table role="presentation" cellpadding="0" cellspacing="0">
              <tr>
                <td style="width:40px;height:40px;background-color:#4f46e5;border-radius:50%;text-align:center;vertical-align:middle;line-height:40px;">
                  <span style="color:#ffffff;font-size:16px;font-weight:700;">${esc(senderName[0] || '?')}</span>
                </td>
                <td style="padding-left:14px;vertical-align:middle;">
                  <p style="margin:0;font-size:14px;font-weight:600;color:#1a1a2e;">${esc(senderName)}</p>
                </td>
              </tr>
            </table>
            <p style="margin:12px 0 0;font-size:14px;color:#374151;line-height:1.55;">${esc(preview)}</p>
          </td>
        </tr>
      </table>
    `, { preheader: `${senderName}: ${preview.slice(0, 80)}` }),
  };
};

// ── Due date reminder ───────────────────────────────────────────────────────

exports.dueReminder = (userName, projectName, dueDate) => {
  const formatted = formatDate(dueDate);

  return {
    subject: `Reminder: "${esc(projectName)}" is due soon`,
    html: wrap(`
      <p style="margin:0 0 6px;font-size:22px;font-weight:700;color:#1a1a2e;">Due date approaching</p>
      <p style="margin:0 0 24px;font-size:14px;color:#6b7280;">Hi ${esc(userName)}, this is a friendly heads-up about an upcoming deadline.</p>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#fffbeb;border-radius:10px;border:1px solid #fde68a;">
        <tr>
          <td style="padding:20px 24px;">
            <p style="margin:0 0 4px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:#92400e;">Project</p>
            <p style="margin:0 0 16px;font-size:17px;font-weight:700;color:#1a1a2e;">${esc(projectName)}</p>
            <p style="margin:0 0 4px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:#92400e;">Due date</p>
            <p style="margin:0;font-size:17px;font-weight:700;color:#1a1a2e;">${esc(formatted)}</p>
          </td>
        </tr>
      </table>

      <p style="margin:20px 0 0;font-size:14px;color:#6b7280;line-height:1.5;">Take a moment to review the project status and make sure everything is on track before the deadline.</p>
    `, { preheader: `"${projectName}" is due on ${formatted}` }),
  };
};

// ── Weekly summary ──────────────────────────────────────────────────────────

exports.weeklySummary = (userName, stats) => {
  return {
    subject: 'Your weekly ProjectHub summary',
    html: wrap(`
      <p style="margin:0 0 6px;font-size:22px;font-weight:700;color:#1a1a2e;">Weekly Summary</p>
      <p style="margin:0 0 24px;font-size:14px;color:#6b7280;">Hi ${esc(userName)}, here's how your week looks on ProjectHub.</p>

      <!-- Metric cards row -->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="padding-right:6px;width:50%;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0fdf4;border-radius:10px;">
              <tr><td style="padding:16px 18px;">
                <p style="margin:0;font-size:28px;font-weight:800;color:#16a34a;">${stats.completionRate}%</p>
                <p style="margin:4px 0 0;font-size:12px;font-weight:600;color:#6b7280;text-transform:uppercase;letter-spacing:0.04em;">Completion</p>
              </td></tr>
            </table>
          </td>
          <td style="padding-left:6px;width:50%;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#eff6ff;border-radius:10px;">
              <tr><td style="padding:16px 18px;">
                <p style="margin:0;font-size:28px;font-weight:800;color:#2563eb;">${stats.unreadConversations}</p>
                <p style="margin:4px 0 0;font-size:12px;font-weight:600;color:#6b7280;text-transform:uppercase;letter-spacing:0.04em;">Unread</p>
              </td></tr>
            </table>
          </td>
        </tr>
      </table>

      <!-- Projects section -->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;">
        <tr>
          <td style="padding-bottom:8px;">
            <p style="margin:0;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#6b7280;">Projects</p>
          </td>
        </tr>
        <tr>
          <td>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f9fafb;border-radius:10px;">
              <tr>
                <td style="padding:14px 18px;border-bottom:1px solid #e5e7eb;">
                  <span style="font-size:14px;color:#6b7280;">Total</span>
                  <span style="float:right;font-size:14px;font-weight:700;color:#1a1a2e;">${stats.totalProjects}</span>
                </td>
              </tr>
              <tr>
                <td style="padding:14px 18px;border-bottom:1px solid #e5e7eb;">
                  <span style="font-size:14px;color:#6b7280;">Active</span>
                  <span style="float:right;font-size:14px;font-weight:600;color:#16a34a;">${stats.activeProjects}</span>
                </td>
              </tr>
              <tr>
                <td style="padding:14px 18px;border-bottom:1px solid #e5e7eb;">
                  <span style="font-size:14px;color:#6b7280;">Completed</span>
                  <span style="float:right;font-size:14px;font-weight:600;color:#2563eb;">${stats.completedProjects}</span>
                </td>
              </tr>
              <tr>
                <td style="padding:14px 18px;">
                  <span style="font-size:14px;color:#6b7280;">On Hold</span>
                  <span style="float:right;font-size:14px;font-weight:600;color:#d97706;">${stats.onHoldProjects}</span>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <!-- Tasks section -->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px;">
        <tr>
          <td style="padding-bottom:8px;">
            <p style="margin:0;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#6b7280;">Tasks</p>
          </td>
        </tr>
        <tr>
          <td>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f9fafb;border-radius:10px;">
              <tr>
                <td style="padding:14px 18px;border-bottom:1px solid #e5e7eb;">
                  <span style="font-size:14px;color:#6b7280;">Total</span>
                  <span style="float:right;font-size:14px;font-weight:700;color:#1a1a2e;">${stats.totalTasks}</span>
                </td>
              </tr>
              <tr>
                <td style="padding:14px 18px;border-bottom:1px solid #e5e7eb;">
                  <span style="font-size:14px;color:#6b7280;">To Do</span>
                  <span style="float:right;font-size:14px;font-weight:600;color:#6b7280;">${stats.tasksTodo}</span>
                </td>
              </tr>
              <tr>
                <td style="padding:14px 18px;border-bottom:1px solid #e5e7eb;">
                  <span style="font-size:14px;color:#6b7280;">In Progress</span>
                  <span style="float:right;font-size:14px;font-weight:600;color:#2563eb;">${stats.tasksInProgress}</span>
                </td>
              </tr>
              <tr>
                <td style="padding:14px 18px;">
                  <span style="font-size:14px;color:#6b7280;">Done</span>
                  <span style="float:right;font-size:14px;font-weight:600;color:#16a34a;">${stats.tasksDone}</span>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <p style="margin:24px 0 0;font-size:14px;color:#6b7280;line-height:1.5;text-align:center;">Keep up the great work this week.</p>
    `, { preheader: `${stats.completionRate}% done \u00b7 ${stats.totalTasks} tasks \u00b7 ${stats.totalProjects} projects` }),
  };
};

// ── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(dateStr) {
  try {
    const d = new Date(dateStr + 'T00:00:00');
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  } catch {
    return dateStr;
  }
}
