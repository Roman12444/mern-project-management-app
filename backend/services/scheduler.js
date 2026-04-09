/**
 * Scheduled email jobs using node-cron.
 *
 * - Due-date reminders: runs every hour, checks for projects due within 24h
 * - Weekly summary: runs every Monday at 8:00 AM
 *
 * Both jobs are no-ops if SMTP is not configured.
 */
const cron       = require('node-cron');
const mongoose   = require('mongoose');
const User       = require('../models/User');
const Project    = require('../models/Project');
const Task       = require('../models/Task');
const Conversation = require('../models/Conversation');
const Message    = require('../models/Message');
const { sendMail, isConfigured } = require('./mailer');
const templates  = require('./emailTemplates');

function getISOWeek(d) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

// ── Due-date reminder (every hour at :05) ───────────────────────────────────
async function checkDueReminders() {
  try {
    const now = new Date();
    const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    // Find projects with a real date string (YYYY-MM-DD) that haven't had a reminder sent
    const projects = await Project.find({
      dueReminderSent: { $ne: true },
      due: { $ne: '—', $ne: '' },
    }).lean();

    for (const project of projects) {
      // Parse the due date — stored as string like "2026-04-10"
      const dueDate = new Date(project.due + 'T23:59:59');
      if (isNaN(dueDate.getTime())) continue; // skip unparseable dates

      // Is the due date between now and 24h from now?
      if (dueDate > now && dueDate <= in24h) {
        const owner = await User.findById(project.owner).select('name email notificationPrefs').lean();
        if (!owner) continue;
        if (owner.notificationPrefs?.dueReminderEmails === false) continue;

        const { subject, html } = templates.dueReminder(owner.name, project.name, project.due);
        await sendMail({ to: owner.email, subject, html });

        // Mark as sent so we don't duplicate
        await Project.findByIdAndUpdate(project._id, { dueReminderSent: true });
        console.log(`[CRON] Due reminder sent for project "${project.name}" to ${owner.email}`);
      }
    }
  } catch (err) {
    console.error('[CRON] Due reminder error:', err.message);
  }
}

// ── Weekly summary (Monday 8:00 AM) ─────────────────────────────────────────
async function sendWeeklySummaries() {
  try {
    const currentWeek = getISOWeek(new Date());
    const users = await User.find({
      'notificationPrefs.weeklySummaryEmails': { $ne: false },
      lastWeeklySummary: { $ne: currentWeek },
    }).select('name email lastWeeklySummary').lean();

    for (const user of users) {
      const uid = user._id;
      const oid = new mongoose.Types.ObjectId(uid);

      const [totalProjects, totalTasks, projectsByStatus, tasksByStatus, convIdsWithUnread, userConvDocs] = await Promise.all([
        Project.countDocuments({ owner: uid }),
        Task.countDocuments({ owner: uid }),
        Project.aggregate([{ $match: { owner: oid } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
        Task.aggregate([{ $match: { owner: oid } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
        Message.distinct('conversation', { sender: { $ne: oid }, readBy: { $ne: oid } }),
        Conversation.find({ participants: oid }).select('_id'),
      ]);

      const pStatus = { active: 0, completed: 0, 'on-hold': 0 };
      projectsByStatus.forEach(({ _id, count }) => { if (_id in pStatus) pStatus[_id] = count; });

      const tStatus = { todo: 0, 'in-progress': 0, done: 0 };
      tasksByStatus.forEach(({ _id, count }) => { if (_id in tStatus) tStatus[_id] = count; });

      const unreadConversations = await Conversation.countDocuments({
        _id: { $in: convIdsWithUnread },
        participants: oid,
      });

      const stats = {
        totalProjects,
        activeProjects: pStatus.active,
        completedProjects: pStatus.completed,
        onHoldProjects: pStatus['on-hold'],
        totalTasks,
        tasksTodo: tStatus.todo,
        tasksInProgress: tStatus['in-progress'],
        tasksDone: tStatus.done,
        completionRate: totalTasks > 0 ? Math.round((tStatus.done / totalTasks) * 100) : 0,
        unreadConversations,
      };

      const { subject, html } = templates.weeklySummary(user.name, stats);
      await sendMail({ to: user.email, subject, html });
      await User.findByIdAndUpdate(uid, { lastWeeklySummary: currentWeek });
      console.log(`[CRON] Weekly summary sent to ${user.email}`);
    }
  } catch (err) {
    console.error('[CRON] Weekly summary error:', err.message);
  }
}

function startScheduler() {
  if (!isConfigured) {
    console.log('[CRON] Scheduler disabled — SMTP not configured.');
    return;
  }

  // Due-date reminders: every hour at minute 5
  cron.schedule('5 * * * *', checkDueReminders);
  console.log('[CRON] Due-date reminder check scheduled (hourly).');

  // Weekly summary: Monday at 8:00 AM
  cron.schedule('0 8 * * 1', sendWeeklySummaries);
  console.log('[CRON] Weekly summary scheduled (Monday 8:00 AM).');
}

module.exports = { startScheduler, checkDueReminders, sendWeeklySummaries };
