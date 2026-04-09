/**
 * Simple HTML email templates. Returns plain HTML strings.
 * All user-supplied content is escaped before insertion.
 */

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrap(body) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1a1a2e;max-width:560px;margin:0 auto;padding:24px;">
  <div style="border-bottom:3px solid #4f46e5;padding-bottom:12px;margin-bottom:20px;">
    <strong style="font-size:18px;color:#4f46e5;">ProjectHub</strong>
  </div>
  ${body}
  <div style="margin-top:32px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:12px;color:#9ca3af;">
    You received this email because of your notification settings in ProjectHub.
  </div>
</body></html>`;
}

exports.dueReminder = (userName, projectName, dueDate) => ({
  subject: `Reminder: Project "${esc(projectName)}" is due in 24 hours`,
  html: wrap(`
    <p>Hi ${esc(userName)},</p>
    <p>Your project <strong>${esc(projectName)}</strong> is due on <strong>${esc(dueDate)}</strong>.</p>
    <p>This is a friendly reminder to review its status before the deadline.</p>
  `),
});

exports.newMessage = (recipientName, senderName, preview) => ({
  subject: `New message from ${esc(senderName)}`,
  html: wrap(`
    <p>Hi ${esc(recipientName)},</p>
    <p><strong>${esc(senderName)}</strong> sent you a message:</p>
    <div style="background:#f5f6f8;border-radius:8px;padding:12px 16px;margin:12px 0;color:#374151;font-size:14px;">
      ${esc(preview)}
    </div>
    <p style="font-size:13px;color:#6b7280;">Log in to ProjectHub to reply.</p>
  `),
});

exports.weeklySummary = (userName, stats) => ({
  subject: 'Your weekly ProjectHub summary',
  html: wrap(`
    <p>Hi ${esc(userName)},</p>
    <p>Here's your weekly summary:</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px;margin:12px 0;">
      <tr><td style="padding:6px 0;color:#6b7280;">Projects</td><td style="padding:6px 0;font-weight:600;">${stats.totalProjects} total &mdash; ${stats.activeProjects} active, ${stats.completedProjects} completed, ${stats.onHoldProjects} on hold</td></tr>
      <tr><td style="padding:6px 0;color:#6b7280;">Tasks</td><td style="padding:6px 0;font-weight:600;">${stats.totalTasks} total &mdash; ${stats.tasksTodo} to do, ${stats.tasksInProgress} in progress, ${stats.tasksDone} done</td></tr>
      <tr><td style="padding:6px 0;color:#6b7280;">Completion rate</td><td style="padding:6px 0;font-weight:600;">${stats.completionRate}%</td></tr>
      <tr><td style="padding:6px 0;color:#6b7280;">Unread conversations</td><td style="padding:6px 0;font-weight:600;">${stats.unreadConversations}</td></tr>
    </table>
    <p style="font-size:13px;color:#6b7280;">Keep up the great work!</p>
  `),
});
