const mongoose = require('mongoose');

/**
 * Shared permission helpers for project/task access.
 * Used across routes to avoid repeating raw $or filters.
 */

/** MongoDB filter that matches projects the user owns OR is a member of. */
function projectAccessFilter(userId) {
  return { $or: [{ owner: userId }, { members: userId }] };
}

/** Same filter but for aggregation $match stages (needs ObjectId). */
function projectAccessMatchStage(userId) {
  const oid = new mongoose.Types.ObjectId(userId);
  return { $or: [{ owner: oid }, { members: oid }] };
}

/** Returns true if the user is the project owner or a member. */
function canAccessProject(project, userId) {
  const uid = userId.toString();
  return (
    project.owner.toString() === uid ||
    (project.members || []).some(m => m.toString() === uid)
  );
}

/** Returns true only if the user is the project owner. */
function isProjectOwner(project, userId) {
  return project.owner.toString() === userId.toString();
}

module.exports = {
  projectAccessFilter,
  projectAccessMatchStage,
  canAccessProject,
  isProjectOwner,
};
