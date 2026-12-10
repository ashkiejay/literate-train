import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') throw httpError('Invalid activity', 400);
  const { userId, teamId, type, minutes } = input as { userId?: unknown; teamId?: unknown; type?: unknown; minutes?: unknown };
  if (typeof userId !== 'string' || !mongoose.isValidObjectId(userId) ||
      typeof teamId !== 'string' || !mongoose.isValidObjectId(teamId) ||
      typeof type !== 'string' || !type.trim() ||
      typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) {
    throw httpError('Invalid activity input', 400);
  }
  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user || !team) throw httpError('User or team not found', 404);

  const activity = await Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
  return activity.toObject();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') throw httpError('Team name is required', 400);
  const { name, mascot, members = [] } = input as { name?: unknown; mascot?: unknown; members?: unknown };
  if (typeof name !== 'string' || !name.trim()) throw httpError('Team name is required', 400);
  if (typeof mascot !== 'string' || !mascot.trim()) throw httpError('Team mascot is required', 400);
  if (!Array.isArray(members)) throw httpError('Team members must be an array', 400);

  const memberIds = members.filter((member): member is string => typeof member === 'string');
  if (memberIds.some((member) => !mongoose.isValidObjectId(member))) throw httpError('Invalid team member', 400);
  if (memberIds.length && await User.countDocuments({ _id: { $in: memberIds } }) !== memberIds.length) {
    throw httpError('Team member not found', 404);
  }
  return (await Team.create({ name: name.trim(), mascot: mascot.trim(), members: memberIds })).toObject();
}

export async function getLeaderboard() {
  const activities = await Activity.find().select('team points').lean();
  const teamIds = [...new Set(activities.map((activity) => activity.team.toString()))];
  const teams = await Team.find({ _id: { $in: teamIds } }).lean();
  const totals = new Map(teamIds.map((id) => [id, 0]));
  for (const activity of activities) {
    const id = activity.team.toString();
    totals.set(id, (totals.get(id) ?? 0) + activity.points);
  }
  return teams
    .map((team) => ({
      teamName: team.name,
      totalPoints: totals.get(team._id.toString()) ?? 0,
    }))
    .sort((a, b) => b.totalPoints - a.totalPoints)
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: decodeURIComponent(userEmail) }).lean();
  if (!user) throw httpError('User not found', 404);

  const recent = await Activity.find({ user: user._id }).sort({ occurredAt: -1 }).limit(1).lean();
  const recentType = recent[0]?.type?.toLowerCase();
  const focus = recentType && ['run', 'cycle', 'walk', 'swim'].includes(recentType)
    ? 'endurance'
    : user.fitnessGoal;

  const matching = await Workout.find({ focus }).lean();
  const suggestions = matching.length ? matching : await Workout.find().lean();
  return suggestions.map((workout) => ({
    ...workout,
    reason: recentType
      ? `Matches your recent ${recentType} activity and ${focus} goal`
      : `Matches your ${focus} fitness goal`,
  }));
}

export { User };
