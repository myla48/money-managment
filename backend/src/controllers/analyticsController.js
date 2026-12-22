import { getAnalyticsOverview } from '../services/analyticsService.js';

export async function getOverview(req, res, next) {
  try {
    const overview = await getAnalyticsOverview(req.user.id, req.query.month);
    res.status(200).json(overview);
  } catch (error) {
    next(error);
  }
}
