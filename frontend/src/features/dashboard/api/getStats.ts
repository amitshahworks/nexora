import { api } from "@/services/api";

export const getDashboardStats = async () => {
  const response = await api.get("/dashboard/stats");
  return response.data.data;
};

export const getDashboardTrends = async () => {
  const response = await api.get("/dashboard/trends");
  return response.data.data;
};

export const getTodayFollowups = async () => {
  const response = await api.get("/dashboard/followups/today");
  return response.data.data;
};

export const getRecentActivities = async () => {
  const response = await api.get("/dashboard/activities");
  return response.data.data;
};